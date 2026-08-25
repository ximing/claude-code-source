import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'compaction',
  title: 'compaction 上下文压缩',
  tagline: '上下文要满了，怎么办？五种机制按时机层层拦截',
  summary:
    '五层压缩策略：阈值触发 → 摘要压缩 → 微压缩 → 卸载，外加一组门控互斥的实验策略',
  articleRef: { index: 9, file: '09-context-compaction.md' },
  hero: {
    kind: 'heroFlow',
    gauge: {
      max: 200000,
      unit: 'token',
      reserve: 20000,
      inset: { from: 150000, to: 200000 },
      caption: '200K 硬顶，压缩不可避免',
      hover:
        '200K 窗口注定被长任务填满（[1m] 模型 1M）。每次压缩都在省 token 与缓存失效之间取舍——压缩时机要与缓存生命周期对齐。（context.ts:9）',
      zones: [
        {
          from: 162000,
          to: 171000,
          label: '实验 90–95%',
          tone: 'experiment',
          hover:
            'contextCollapse 提交线 90%、阻塞线 95%（按有效窗口 180K 计），autoCompact 触发线约 93% 卡在中间——两者互斥，collapse 开启时抑制 autoCompact，防止抢跑炸掉它正要保存的细粒度上下文。（autoCompact.ts:201-223）',
        },
      ],
      marks: [
        {
          at: 180000,
          label: 'API 180K',
          hover:
            '服务端 context management（ant-only，绝对刻度）：input 达 180K 按 clear_tool_uses_20250919 清到 40K；thinking 空闲 >1h 只留最近 1 turn。零客户端成本。（apiMicrocompact.ts:16-32, 82-87）',
        },
        {
          at: -20000,
          label: '警告 −20K',
          hover:
            '有效窗口−20,000 时 UI 亮黄色警告。与触发线间约 7K 缓冲带，用户还有几个回合主动 /compact。有效窗口=窗口−摘要预留（封顶 20K，按线上 p99.99 摘要输出 17,387 反推）。（autoCompact.ts:29, 62-65）',
        },
        {
          at: -13000,
          label: '自动 −13K',
          hover:
            '触发线=有效窗口−13,000。越线先试 sessionMemoryCompact，失败回退摘要压缩；连续 3 次失败熔断——2026-03-10 当天 1,279 个会话连失败 50+ 次，全局日浪费约 25 万次 API 调用。（autoCompact.ts:70, 260-265）',
        },
        {
          at: -3000,
          label: '阻塞 −3K',
          hover:
            'autoCompact 关闭时的最后余量：剩 3K 即阻塞，只能手动 /compact。（autoCompact.ts:62-65）',
        },
      ],
    },
    lanes: [
      { id: 'write', title: '写入时刻' },
      { id: 'pre', title: '请求前' },
      { id: 'judge', title: '阈值判定' },
      { id: 'exec', title: '压缩执行' },
      { id: 'manual', title: '手动·兜底', muted: true },
    ],
    nodes: [
      {
        id: 'offload',
        kind: 'mechanism',
        lane: 'write',
        label: '结果落盘',
        badge: '2KB预览',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '整条结果' }],
          after: [
            { kind: 'stub', size: 2, label: '2KB' },
            { kind: 'drop', size: 8 },
          ],
        },
        hover: {
          what: '单条结果超阈值，或消息内聚合预算超限时整条落盘，只留 2KB 预览+路径。',
          why: '写入那一刻就拦截，粒度最细、损失最早可知。',
          tradeoff: '省 token ⇄ 模型要用时得重新 Read 回读',
          numbers: [
            'maxResultSizeChars:Infinity 的 Read 不持久化——写盘再读回等于循环',
            '空结果替换为 (completed with no output)（inc-4586：尾部空结果会让模型匹配停止符）',
            '聚合预算门控：tengu_hawthorn_steeple',
          ],
          source: 'toolResultStorage.ts:272-334, 769-909',
        },
      },
      {
        id: 'idle-gate',
        kind: 'decision',
        lane: 'pre',
        label: '闲置>60min?',
        hover: {
          what: '距上条 assistant 消息超 60 分钟（tengu_slate_heron）？',
          why: '提示缓存 TTL 1 小时。超 60min 缓存已冷、前缀反正全量重写，此时清理零额外缓存代价——清得越多重写越少。',
        },
        anchor: 'micro',
      },
      {
        id: 'mc-time',
        kind: 'mechanism',
        lane: 'pre',
        label: '微压缩',
        badge: '留5条',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 8 }],
          after: [
            { kind: 'keep', size: 5, label: '留5' },
            { kind: 'drop', size: 3 },
          ],
        },
        hover: {
          what: '白名单 8 工具的旧结果替换为占位标记，保留最近 5 条。',
          numbers: [
            '白名单：FileRead/Shell/Grep/Glob/WebSearch/WebFetch/FileEdit/FileWrite',
            '占位标记：[Old tool result content cleared]',
            '下限钳制 1 条：slice(-0) 会保留全部，清空会让模型失去工作上下文',
          ],
          source: 'microCompact.ts:253, 446-529',
        },
      },
      {
        id: 'mc-cached',
        kind: 'mechanism',
        lane: 'pre',
        label: '缓存微压缩',
        badge: 'ant-only',
        loss: 1,
        hover: {
          what: '不改本地消息：注册工具结果、按计数阈值选出待删工具，生成 cache_edits 交 API 层做缓存编辑删除。',
          why: '只对主线程启用——防止 forked agent 把自己的工具结果注册进全局状态。',
          source: 'microCompact.ts:305-399',
        },
      },
      {
        id: 'api-clear',
        kind: 'mechanism',
        lane: 'pre',
        label: '服务端清理',
        badge: '180K→40K',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 9, label: '180K' }],
          after: [
            { kind: 'keep', size: 2, label: '40K' },
            { kind: 'drop', size: 7 },
          ],
        },
        hover: {
          what: '服务端原生 context management：180K input 触发，清工具调用/结果到 40K。',
          tradeoff: '零客户端成本 ⇄ ant-only，外部用户不生效',
          numbers: ['thinking 空闲 >1h 只留最近 1 turn'],
          source: 'apiMicrocompact.ts:16-32, 82-87',
        },
      },
      {
        id: 'threshold',
        kind: 'decision',
        lane: 'judge',
        label: '≥窗口−13K?',
        hover: {
          what: '有效窗口=模型窗口−摘要预留（封顶 20K）。越线先查递归守卫。',
          numbers: [
            '守卫：querySource 为 session_memory/compact/marble_origami 直接 false',
            '压缩本身是 fork agent，内部再触发会死锁',
            '熔断：连续 3 次压缩失败放弃本回合（当天 1,279 会话连失败 50+ 次的教训）',
          ],
          source: 'autoCompact.ts:160-183, 260-265',
        },
        anchor: 'threshold',
      },
      {
        id: 'sm-gate',
        kind: 'decision',
        lane: 'exec',
        label: '记忆可用?',
        hover: {
          what: '双标志门控的实验路径，autoCompact 触发时优先尝试。',
          why: '会话记忆本就在持续抽取要点，直接当摘要，省掉一次摘要 API 调用。',
          numbers: ['门控标志：tengu_session_memory + tengu_sm_compact'],
        },
      },
      {
        id: 'sm-compact',
        kind: 'mechanism',
        lane: 'exec',
        label: '记忆压缩',
        badge: '10K–40K',
        loss: 2,
        bars: {
          before: [{ kind: 'keep', size: 10 }],
          after: [
            { kind: 'summary', size: 3, label: '记忆' },
            { kind: 'keep', size: 4, label: '近期' },
          ],
        },
        hover: {
          what: '已有 session memory 当摘要 + 保留近期原文；保留后仍超阈值返回 null，回退传统摘要。',
          tradeoff: '省一次摘要 API 调用 ⇄ 摘要质量依赖记忆抽取质量',
          numbers: ['保留窗口：≥10K token、≥5 条含文本消息、上限 40K'],
          source: 'sessionMemoryCompact.ts:57-61, 324-397',
        },
      },
      {
        id: 'compact',
        kind: 'mechanism',
        lane: 'exec',
        label: '摘要压缩',
        badge: '9节摘要',
        loss: 3,
        bars: {
          before: [{ kind: 'keep', size: 10 }],
          after: [
            { kind: 'summary', size: 4, label: '摘要' },
            { kind: 'keep', size: 2, label: '边界' },
            { kind: 'stub', size: 2, label: '附件' },
          ],
        },
        hover: {
          what: '调模型生成 9 节固定结构摘要，重建消息：边界→摘要→保留→附件。',
          tradeoff: '信息损失最大 ⇄ 但它是兜底，什么都能压',
          why: '摘要请求走 fork 共享主线程缓存；禁止设 maxOutputTokens。',
          numbers: [
            '剥 <analysis> 草稿',
            '附件预算：≤5 文件/总 50K/单文件 5K/技能 25K',
            '图片文档块换 [image] 标记',
            'cache-key 逐字对齐，false 路径命中率仅 2%',
            'maxOutputTokens 会钳制 thinking budget 导致缓存失配',
          ],
          source: 'compact.ts:387, 1136, 1188-1200',
        },
        anchor: 'compact-main',
      },
      {
        id: 'ptl-retry',
        kind: 'decision',
        lane: 'exec',
        label: 'PTL 重试',
        badge: '×3',
        hover: {
          what: '待摘要内容自身超窗时，按 API-round 分组从头丢最旧消息组，最多 3 次。',
          why: 'CC-1180：宁可有损丢最老上下文，也不让用户卡死。',
          numbers: ['truncateHeadForPTLRetry：解析出缺口按缺口丢，否则丢 20%'],
          source: 'compact.ts:227-291, 450-491',
        },
      },
      {
        id: 'continue',
        kind: 'terminal',
        lane: 'judge',
        label: '继续循环',
        hover: {
          what: '低于阈值或压缩完成，本回合用（压缩后的）消息继续。',
        },
      },
      {
        id: 'manual',
        kind: 'mechanism',
        lane: 'manual',
        label: '手动/compact',
        badge: '双向',
        loss: 2,
        bars: {
          before: [
            { kind: 'keep', size: 5, label: '前缀' },
            { kind: 'keep', size: 5 },
          ],
          after: [
            { kind: 'keep', size: 5, label: '前缀' },
            { kind: 'summary', size: 4, label: '摘要' },
          ],
        },
        hover: {
          what: '用户在阻塞线前手动触发，走同一 compactConversation。',
          tradeoff:
            '方向换缓存：from 摘要选中点后、保留前缀缓存；up_to 反向，前缀缓存失效且须先剥旧压缩边界',
          numbers: ['partialCompact 以选中消息为轴做方向性压缩'],
          source: 'compact.ts:765-800；prompt.ts:206-267',
        },
      },
      {
        id: 'experimental',
        kind: 'mechanism',
        lane: 'manual',
        label: '实验层',
        badge: '互斥',
        loss: 0,
        hover: {
          what: 'reactiveCompact：放弃阈值判定，等 API prompt-too-long 兜底。',
          why: '互斥而非叠加：触发线 ~93% 卡在 collapse 90%/95% 之间，会抢跑炸掉细粒度上下文。',
          numbers: [
            'snipCompact：消息级裁剪，需 snipTokensFreed 补偿估算',
            '存活 assistant 的 usage 仍反映裁剪前上下文',
            'contextCollapse：90%/95% 双线，抑制 autoCompact',
            '外部构建被死码消除，契约留在注释',
          ],
          source: 'autoCompact.ts:189-225',
        },
        anchor: 'experimental',
      },
    ],
    edges: [
      { from: 'offload', to: 'idle-gate', label: '每次请求', tone: 'main' },
      { from: 'idle-gate', to: 'mc-time', label: '是·缓存冷', tone: 'main', hover: '专挑缓存已失效的时刻动手，清理零缓存代价' },
      { from: 'idle-gate', to: 'mc-cached', label: '否·缓存热', tone: 'main', hover: '缓存还热，改用不动前缀的 cache_edits 删除' },
      { from: 'mc-cached', to: 'api-clear', label: 'ant-only', tone: 'main', hover: '客户端注册、服务端执行，两条互补' },
      { from: 'mc-time', to: 'threshold', label: '到判定', tone: 'main' },
      { from: 'api-clear', to: 'threshold', label: '到判定', tone: 'main', hover: '微压缩省得动就不进摘要' },
      { from: 'threshold', to: 'sm-gate', label: '超阈值', tone: 'main' },
      { from: 'threshold', to: 'continue', label: '继续', tone: 'main' },
      { from: 'sm-gate', to: 'sm-compact', label: '可用', tone: 'main', hover: '省一次摘要调用 ⇄ 依赖记忆质量' },
      { from: 'sm-gate', to: 'compact', label: '回退', tone: 'fallback', hover: '记忆不可用或保留后仍超阈值（返回 null）→ 传统摘要' },
      { from: 'sm-compact', to: 'compact', label: '仍超', tone: 'fallback' },
      { from: 'compact', to: 'ptl-retry', label: '生成摘要', tone: 'main', hover: 'fork 共享主线程缓存：cache-key 参数逐字对齐' },
      { from: 'ptl-retry', to: 'compact', label: '丢20%重试', tone: 'fallback', hover: '从头丢最旧消息组最多 3 次；3 次连败触发熔断' },
      { from: 'compact', to: 'continue', label: '重建消息', tone: 'main' },
      { from: 'experimental', to: 'threshold', label: '抑制', tone: 'muted', hover: 'collapse/reactive 开启时 shouldAutoCompact 直接 false——抢跑会毁掉细粒度上下文' },
      { from: 'manual', to: 'compact', label: '同一函数', tone: 'muted' },
    ],
  },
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
