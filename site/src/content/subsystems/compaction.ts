import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'compaction',
  title: 'compaction 上下文压缩',
  summary:
    '五层压缩策略：阈值触发 → 摘要压缩 → 微压缩 → 卸载，外加一组门控互斥的实验策略',
  articleRef: { index: 9, file: '09-context-compaction.md' },
  why: {
    problem:
      '上下文窗口是硬约束——200K token 注定会被长任务填满，而压缩必有损。不同的损失容忍度需要不同粒度：全文摘要信息损失最大但一步到位，微压缩只清工具结果、卸载把大结果换到磁盘、实验性折叠做投影，各有适用位置。同时还要防"压缩触发压缩"的递归：压缩本身是 fork 出来的 agent，若它内部再触发压缩就会死锁。',
    tradeoffs: [
      {
        choice: '多层策略并存',
        gaveUp: '单一压缩算法',
        reason:
          '按场景选粒度——写入时刻卸载、请求前微压缩、阈值到摘要压缩、溢出时实验策略兜底；代价是层间的触发顺序与互斥关系要靠守卫维持（collapse 排在 autocompact 前、session_memory/compact fork 直接豁免），这些不变量散落在各层的判定代码里。',
      },
      {
        choice: '摘要预留 20k 工程常量',
        gaveUp: '动态估算摘要长度',
        reason:
          '用线上 p99.99 的摘要输出 17,387 tokens 反推一次到位，MAX_OUTPUT_TOKENS_FOR_SUMMARY 封顶 20,000，简单且可预测；代价是常量需随模型演进复核——摘要分布变了，预留就得重新反推。',
      },
      {
        choice: 'fork 查询递归守卫',
        gaveUp: '统一触发判定',
        reason:
          'session_memory 与 compact 这两个 forked agent 在 shouldAutoCompact 里直接返回 false 防死锁，marble_origami（ctx-agent）也被豁免——它触发压缩会让 resetContextCollapse 销毁主线程的已提交日志；代价是豁免清单是隐性耦合：模块级状态跨 fork 共享，新增 fork 类型时得记得评估要不要进清单。',
      },
    ],
  },
  what: {
    kind: 'layered',
    layers: [
      {
        title: '阈值与触发',
        nodes: [
          {
            title: 'getEffectiveContextWindowSize',
            note: '有效窗口 = 模型窗口 − 摘要预留（封顶 20k，p99.99 摘要 17,387 tokens 反推）',
            anchor: 'threshold',
          },
          {
            title: '四层 buffer 常量',
            note: 'AUTOCOMPACT_BUFFER 13k / WARNING 20k / MANUAL 3k；session_memory 与 compact fork 递归守卫',
            anchor: 'threshold',
          },
        ],
      },
      {
        title: '摘要压缩 compact.ts',
        nodes: [
          {
            title: 'buildPostCompactMessages',
            note: '摘要消息重建后逐条 yield，本迭代即用压缩后消息继续',
            anchor: 'compact-main',
          },
        ],
      },
      {
        title: '微压缩',
        nodes: [
          {
            title: 'microCompact / apiMicrocompact',
            note: '细粒度、不动全文：白名单工具结果清洗 / 服务端 context management',
            anchor: 'micro',
          },
        ],
      },
      {
        title: '卸载与其他',
        nodes: [
          {
            title: 'toolResultStorage 工具结果卸载',
            note: '大结果落盘换预算，上下文只留 2KB 预览与路径',
          },
          {
            title: 'sessionMemoryCompact',
            note: '会话记忆压缩：拿持续抽取的会话记忆当摘要，省一次摘要 API 调用',
            anchor: 'compact-main',
          },
        ],
      },
      {
        title: '实验策略（实验 · 门控 · 互斥）',
        nodes: [
          {
            title: 'reactiveCompact',
            note: '413/媒体错误后反应式压缩；开启时抑制主动阈值压缩',
          },
          {
            title: 'snip',
            note: '历史裁剪；snipTokensFreed 补偿估算器看不到的省量',
          },
          {
            title: 'contextCollapse',
            note: '实验 · 门控 · 互斥：折叠投影；与前四层互斥/抑制，非递进叠加',
            anchor: 'experimental',
          },
        ],
      },
    ],
  },
  how: [
    {
      id: 'threshold',
      title: '触发阈值：工程常量从哪来',
      explanation:
        '整套压缩体系的触发判定集中在 autoCompact.ts。有效窗口 = 模型上下文窗口 − 摘要输出预留，预留量封顶 20,000 token，注释写明依据是"p99.99 的压缩摘要输出为 17,387 tokens"——这是用线上分位数反推出来的工程常量，不是理论值。窗口本身还可被 CLAUDE_CODE_AUTO_COMPACT_WINDOW 环境变量压低。有效窗口之上再叠四层 buffer：AUTOCOMPACT_BUFFER_TOKENS 13,000（自动压缩触发线）、WARNING/ERROR_THRESHOLD_BUFFER_TOKENS 20,000（UI 警告与错误线）、MANUAL_COMPACT_BUFFER_TOKENS 3,000（自动压缩关闭时的阻塞线）。警告线与触发线之间约 7K token 的缓冲带，让用户看到黄色警告后还有几个回合主动干预。',
      code: {
        file: 'src/services/compact/autoCompact.ts',
        lines: [28, 65],
        snippet: `// Reserve this many tokens for output during compaction
// Based on p99.99 of compact summary output being 17,387 tokens.
const MAX_OUTPUT_TOKENS_FOR_SUMMARY = 20_000

// Returns the context window size minus the max output tokens for the model
export function getEffectiveContextWindowSize(model: string): number {
  const reservedTokensForSummary = Math.min(
    getMaxOutputTokensForModel(model),
    MAX_OUTPUT_TOKENS_FOR_SUMMARY,
  )
  let contextWindow = getContextWindowForModel(model, getSdkBetas())

  const autoCompactWindow = process.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW
  if (autoCompactWindow) {
    const parsed = parseInt(autoCompactWindow, 10)
    if (!isNaN(parsed) && parsed > 0) {
      contextWindow = Math.min(contextWindow, parsed)
    }
  }

  return contextWindow - reservedTokensForSummary
}

export type AutoCompactTrackingState = {
  compacted: boolean
  turnCounter: number
  // Unique ID per turn
  turnId: string
  // Consecutive autocompact failures. Reset on success.
  // Used as a circuit breaker to stop retrying when the context is
  // irrecoverably over the limit (e.g., prompt_too_long).
  consecutiveFailures?: number
}

export const AUTOCOMPACT_BUFFER_TOKENS = 13_000
export const WARNING_THRESHOLD_BUFFER_TOKENS = 20_000
export const ERROR_THRESHOLD_BUFFER_TOKENS = 20_000
export const MANUAL_COMPACT_BUFFER_TOKENS = 3_000`,
      },
    },
    {
      id: 'compact-main',
      title: '压缩后消息重建',
      explanation:
        '摘要压缩的产物由 buildPostCompactMessages 按固定顺序重建（boundaryMarker → summaryMessages → messagesToKeep → attachments → hookResults），压缩后的消息本迭代即被采用、逐条 yield 继续主循环。而触发判定的入口 shouldAutoCompact 开头就是一组递归守卫：querySource 是 session_memory 或 compact 时直接返回 false——这两个都是 forked agent，允许它们内部再触发 autoCompact 会死锁；marble_origami（context-collapse 的 ctx-agent）同样被豁免，因为它一旦触发压缩，runPostCompactCleanup 会调 resetContextCollapse() 销毁主线程的已提交日志（模块级状态跨 fork 共享）。snipTokensFreed 参数则为 snip 存在：snip 删消息后，存活 assistant 消息的 usage 仍反映裁剪前的上下文，估算器看不到省下的量，需要把 snip 已算的粗差值减去。',
      code: {
        file: 'src/services/compact/autoCompact.ts',
        lines: [160, 183],
        snippet: `export async function shouldAutoCompact(
  messages: Message[],
  model: string,
  querySource?: QuerySource,
  // Snip removes messages but the surviving assistant's usage still reflects
  // pre-snip context, so tokenCountWithEstimation can't see the savings.
  // Subtract the rough-delta that snip already computed.
  snipTokensFreed = 0,
): Promise<boolean> {
  // Recursion guards. session_memory and compact are forked agents that
  // would deadlock.
  if (querySource === 'session_memory' || querySource === 'compact') {
    return false
  }
  // marble_origami is the ctx-agent — if ITS context blows up and
  // autocompact fires, runPostCompactCleanup calls resetContextCollapse()
  // which destroys the MAIN thread's committed log (module-level state
  // shared across forks). Inside feature() so the string DCEs from
  // external builds (it's in excluded-strings.txt).
  if (feature('CONTEXT_COLLAPSE')) {
    if (querySource === 'marble_origami') {
      return false
    }
  }`,
      },
    },
    {
      id: 'micro',
      title: '微压缩与整形链位置',
      explanation:
        '每次调用模型前，消息数组按固定顺序经过整形链：microcompact → context-collapse 投影 → autocompact。microcompact 只处理白名单工具（FileRead、Shell、Grep、Glob、WebSearch、WebFetch、FileEdit、FileWrite）的产出，细粒度清洗、不动全文；cached microcompact 则不改本地消息，而是生成 cache_edits 交给 API 层做缓存编辑。顺序有讲究：collapse 排在 autocompact 之前——若折叠后 token 已低于阈值，autocompact 空转，从而保留颗粒度更细的上下文而不是换成一份摘要。collapse 的产出是 REPL 全量历史上的读时投影，摘要消息存在 collapse store 而非消息数组里，这正是折叠能跨轮持久的原因。',
      code: {
        file: 'src/query.ts',
        lines: [412, 447],
        snippet: `    // Apply microcompact before autocompact
    queryCheckpoint('query_microcompact_start')
    const microcompactResult = await deps.microcompact(
      messagesForQuery,
      toolUseContext,
      querySource,
    )
    messagesForQuery = microcompactResult.messages
    // For cached microcompact (cache editing), defer boundary message until after
    // the API response so we can use actual cache_deleted_input_tokens.
    // Gated behind feature() so the string is eliminated from external builds.
    const pendingCacheEdits = feature('CACHED_MICROCOMPACT')
      ? microcompactResult.compactionInfo?.pendingCacheEdits
      : undefined
    queryCheckpoint('query_microcompact_end')

    // Project the collapsed context view and maybe commit more collapses.
    // Runs BEFORE autocompact so that if collapse gets us under the
    // autocompact threshold, autocompact is a no-op and we keep granular
    // context instead of a single summary.
    //
    // Nothing is yielded — the collapsed view is a read-time projection
    // over the REPL's full history. Summary messages live in the collapse
    // store, not the REPL array. This is what makes collapses persist
    // across turns: projectView() replays the commit log on every entry.
    // Within a turn, the view flows forward via state.messages at the
    // continue site (query.ts:1192), and the next projectView() no-ops
    // because the archived messages are already gone from its input.
    if (feature('CONTEXT_COLLAPSE') && contextCollapse) {
      const collapseResult = await contextCollapse.applyCollapsesIfNeeded(
        messagesForQuery,
        toolUseContext,
        querySource,
      )
      messagesForQuery = collapseResult.messages
    }`,
      },
    },
    {
      id: 'experimental',
      title: '实验层的互斥关系',
      explanation:
        '实验策略彼此独立门控，且与前四层是互斥/抑制关系而非递进叠加：reactiveCompact 开启时 shouldAutoCompact 直接返回 false，放弃主动阈值压缩、等 API 返回 prompt-too-long 后兜底；contextCollapse 启用时同样抑制 autoCompact，因为 autoCompact 触发线（约有效窗口的 93%）正好卡在 collapse 的 90% 提交线与 95% 阻塞线之间，会和 collapse 抢跑、炸掉它正要保存的细粒度上下文。防重入靠 transition 字段：413 恢复时先排空 staged collapse（便宜、保留颗粒度），但仅当上一轮 transition.reason 不是 collapse_drain_retry——若已经排空过重试仍然 413，就 fall through 到 reactive compact，不会对同一批 collapse 重复排空。实验门控与缓存张力贯穿始终：feature() 包裹让实现字符串在外部构建中被死码消除，而每条路径都在"省 token"与"缓存失效"之间取舍。',
      code: {
        file: 'src/query.ts',
        lines: [1085, 1118],
        snippet: `      if (isWithheld413) {
        // First: drain all staged context-collapses. Gated on the PREVIOUS
        // transition not being collapse_drain_retry — if we already drained
        // and the retry still 413'd, fall through to reactive compact.
        if (
          feature('CONTEXT_COLLAPSE') &&
          contextCollapse &&
          state.transition?.reason !== 'collapse_drain_retry'
        ) {
          const drained = contextCollapse.recoverFromOverflow(
            messagesForQuery,
            querySource,
          )
          if (drained.committed > 0) {
            const next: State = {
              messages: drained.messages,
              toolUseContext,
              autoCompactTracking: tracking,
              maxOutputTokensRecoveryCount,
              hasAttemptedReactiveCompact,
              maxOutputTokensOverride: undefined,
              pendingToolUseSummary: undefined,
              stopHookActive: undefined,
              turnCount,
              transition: {
                reason: 'collapse_drain_retry',
                committed: drained.committed,
              },
            }
            state = next
            continue
          }
        }
      }`,
      },
    },
  ],
}

export default subsystem
