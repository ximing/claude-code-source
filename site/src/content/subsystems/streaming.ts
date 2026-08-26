import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'streaming',
  title: '流式与 API 客户端',
  tagline: '模型还没说完，工具怎么已开跑？块完整即执行',
  summary:
    'withRetry 包住裸 SSE 流，块完整即组装 yield；StreamingToolExecutor 边生成边并发执行、Bash 失败级联 abort；错误分可重试/可降级/可恢复三路',
  articleRef: { index: 3, file: '03-streaming-and-api-client.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'send', title: '发请求' },
      { id: 'stream', title: '流式接收' },
      { id: 'exec', title: '工具执行' },
      { id: 'guard', title: '守护清理' },
      { id: 'retry', title: '重试错误', muted: true },
    ],
    nodes: [
      {
        id: 'raw-stream',
        kind: 'mechanism',
        lane: 'send',
        label: '裸SSE流',
        badge: '绕开SDK',
        hover: {
          what: '绕开 SDK 的 BetaMessageStream 封装，直接用原始 Stream，自己拼接 tool input。',
          why: 'SDK 封装每个 delta 都 partialParse，输入长时 O(n²)；自己拼接、块尾解析一次。',
          numbers: [
            '客户端 maxRetries:0：SDK 自动重试禁用，全交外层 withRetry',
            '.withResponse() 同时拿 request_id 与原始 Response（清理时要用）',
          ],
          source: 'claude.ts:1781, 1818-1832',
        },
        anchor: 'raw-stream',
      },
      {
        id: 'block-yield',
        kind: 'mechanism',
        lane: 'stream',
        label: '块完即yield',
        hover: {
          what: 'content_block_stop 到达即把该块组装成 AssistantMessage 立即 yield。',
          why: '这是"边生成边执行"的供给端：下游一收到含 tool_use 的消息就喂给执行器。',
          numbers: ['原始事件同时作为 stream_event 透传给 UI'],
          source: 'claude.ts:2192-2210',
        },
        anchor: 'usage',
      },
      {
        id: 'usage-mut',
        kind: 'mechanism',
        lane: 'stream',
        label: '原地改usage',
        hover: {
          what: 'message_delta 在块 yield 后才到：usage/stop_reason 必须原地改属性，不能替换对象。',
          why: '写队列持有 message 引用、100ms 后才序列化；替换对象队列里永远是 output_tokens:0。',
          numbers: [
            'usage 取新值不累加：API 上报的是累计总量',
            'input 字段防 0 覆盖：非 null 且 >0 才更新',
          ],
          source: 'claude.ts:2236-2248, 2931-2945',
        },
        anchor: 'usage',
      },
      {
        id: 'stream-check',
        kind: 'decision',
        lane: 'stream',
        label: '流完整？',
        hover: {
          what: '流结束但没产出 assistant 消息？覆盖两种代理故障：200 但 body 非 SSE、块未收完流就断。',
          why: '防误报判据：无完成块且无 stop_reason 才算不完整——结构化输出第二轮 end_turn+零块是合法的。',
          source: 'claude.ts:2337-2364',
        },
        anchor: 'resilience',
      },
      {
        id: 'add-tool',
        kind: 'mechanism',
        lane: 'exec',
        label: '边生成边执行',
        hover: {
          what: '主循环每收到含 tool_use 的 assistant 消息立刻 addTool，再非阻塞取回已完成结果。',
          why: '模型还在生成第三个工具调用的 JSON 时，第一个工具可能已经在跑。',
          source: 'query.ts:841-851',
        },
        anchor: 'executor',
      },
      {
        id: 'concurrency',
        kind: 'decision',
        lane: 'exec',
        label: '并发安全？',
        hover: {
          what: '并发安全工具（Read）可彼此并行；非并发安全（Edit、Bash 写操作）必须独占执行。',
          numbers: ['isConcurrencySafe 按解析后输入判定；判定函数抛异常时保守视为不安全'],
          source: 'StreamingToolExecutor.ts:104-113, 129-135',
        },
        anchor: 'executor',
      },
      {
        id: 'sibling-abort',
        kind: 'mechanism',
        lane: 'exec',
        label: 'Bash错杀兄弟',
        badge: '级联',
        loss: 1,
        hover: {
          what: 'Bash 出错时 abort 中间层 siblingAbortController，兄弟工具的子进程立即死亡。',
          why: 'Bash 常有依赖链（mkdir 失败后续无意义）；Read 等独立不株连；父 controller 不动。',
          numbers: [
            '三级 AbortController：主 → sibling → 每个工具',
            '被取消工具收到合成 tool_result：sibling_error / user_interrupted / streaming_fallback',
            '反向冒泡：权限弹窗拒绝上溯主 controller 结束回合（#21056 修复）',
          ],
          source: 'StreamingToolExecutor.ts:45-61, 153-205, 304-364',
        },
        anchor: 'executor',
      },
      {
        id: 'ordered-yield',
        kind: 'mechanism',
        lane: 'exec',
        label: '按序回吐',
        hover: {
          what: '按接收顺序遍历：遇"执行中且非并发安全"直接 break，后面已完成的并发工具也要等。',
          numbers: [
            'progress 消息走 pendingProgress 独立通道，不等完成立即 yield',
            '流结束后 getRemainingResults 用 Promise.race 等到全部 yielded',
          ],
          source: 'StreamingToolExecutor.ts:419-438, 453-490',
        },
        anchor: 'executor',
      },
      {
        id: 'watchdog',
        kind: 'mechanism',
        lane: 'guard',
        label: '流看门狗',
        badge: '90s',
        hover: {
          what: '90 秒（可配）没有新 chunk 就用 setTimeout 主动 abort 流。',
          why: 'SDK 超时只覆盖初始 fetch 不管流式 body，静默断连会让会话无限挂起；被动 stall 检测只能事后统计。',
          numbers: [
            'CLAUDE_ENABLE_STREAM_WATCHDOG 开启；CLAUDE_STREAM_IDLE_TIMEOUT_MS 可配',
            '被杀的流不当正常完成，抛错走非流式 fallback',
          ],
          source: 'claude.ts:1868-1879, 2310-2335',
        },
        anchor: 'resilience',
      },
      {
        id: 'cleanup',
        kind: 'mechanism',
        lane: 'guard',
        label: '资源释放',
        badge: 'finally',
        hover: {
          what: 'Response 持有 V8 堆外的 TLS/socket 缓冲，不显式 cancel 会泄漏（GH #32920）。',
          why: '消费者 break 或 abort 时生成器经 .return() 终止，只有 finally 保证运行。',
          numbers: ['cleanupStream：controller 未 abort 则 abort，异常一律吞掉'],
          source: 'claude.ts:1515-1526, 2808-2815',
        },
        anchor: 'resilience',
      },
      {
        id: 'nonstream',
        kind: 'mechanism',
        lane: 'guard',
        label: '非流式兜底',
        badge: '≤64K',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '完整参数' }],
          after: [
            { kind: 'keep', size: 6, label: '≤64K' },
            { kind: 'drop', size: 4 },
          ],
        },
        hover: {
          what: 'executeNonStreamingRequest 统一执行：参数裁剪到 64K token 内，施加独立单次超时。',
          tradeoff: '流式失败能兜底 ⇄ 参数被裁剪、复用同一 withRetry 循环',
          numbers: [
            'MAX_NON_STREAMING_TOKENS = 64,000',
            '远程 120s（压在 CCR 容器约 5 分钟 idle-kill 下），本地默认 300s',
            '成本记账放 finally：消费者在 yield 处 .return() 时仍执行',
          ],
          source: 'claude.ts:795-818, 2817-2830',
        },
        anchor: 'resilience',
      },
      {
        id: 'withretry',
        kind: 'mechanism',
        lane: 'retry',
        label: '手动重试',
        badge: '×10',
        hover: {
          what: '异步生成器：正常 return 结果，重试中 yield 系统消息让 UI 显示"第 N 次重试"。',
          numbers: [
            '默认最多 10 次；500ms 起步指数退避加 25% 抖动，retry-after 头优先',
            'x-should-retry：订阅用户的 true 意味"几小时后"，忽略；企业 PAYG 才遵循',
            'unattended 模式 429/529 恒可重试；CCR 远程 401/403 视为 JWT 抖动',
            'persistent 模式：退避封顶 5 分钟、总封顶 6 小时，30 秒一片 sleep 防宿主判 idle',
          ],
          source: 'withRetry.ts:52, 96-98, 530-548, 696-768',
        },
        anchor: 'retry',
      },
      {
        id: 'fb-529',
        kind: 'decision',
        lane: 'retry',
        label: '连续529?',
        badge: '×3',
        loss: 1,
        hover: {
          what: '连续 529 达 3 次且配了 fallbackModel 时抛 FallbackTriggeredError 降级。',
          why: '容量雪崩期每次重试是 3-10 倍网关放大，故只有前台 querySource 重试 529，后台来源直接放弃。',
          numbers: [
            'MAX_529_RETRIES = 3；前台来源枚举在 FOREGROUND_529_RETRY_SOURCES',
            'initialConsecutive529Errors 让流式那次 529 也计数，降级与请求模式无关',
          ],
          source: 'withRetry.ts:57-89, 327-351',
        },
        anchor: 'retry',
      },
      {
        id: 'error-map',
        kind: 'mechanism',
        lane: 'retry',
        label: '错误分类',
        badge: 'PTL gap',
        hover: {
          what: '错误映射成用户消息：超时归一、429 解析限额响应头、prompt-too-long 拆两层。',
          why: 'UI 匹配固定文案；token 数字存 errorDetails，供 reactive compact 抠 gap。',
          numbers: [
            '宽松正则抠实际/上限 token：兼容 SDK 前缀、JSON 信封、Vertex 大小写',
            'gap 让 reactive compact 一次重试跳过多个分组，不一轮剥一层',
            'media-size 平行判定对：决定剥媒体重试还是直接放弃',
          ],
          source: 'errors.ts:64-118, 425-494',
        },
        anchor: 'retry',
      },
    ],
    edges: [
      { from: 'raw-stream', to: 'block-yield', label: 'SSE事件', tone: 'main' },
      { from: 'block-yield', to: 'add-tool', label: '块完整', tone: 'main', hover: '含 tool_use 即 addTool——模型还在生成后续块，工具已在跑' },
      { from: 'add-tool', to: 'concurrency', label: '入队', tone: 'main' },
      { from: 'concurrency', to: 'ordered-yield', label: '安全·并行', tone: 'main', hover: '并发安全工具（Read 等）彼此并行' },
      { from: 'concurrency', to: 'ordered-yield', label: '不安全·独占', tone: 'main', hover: '非并发安全工具独占执行，后面的并发工具也要等它先出结果' },
      { from: 'concurrency', to: 'sibling-abort', label: 'Bash出错', tone: 'fallback', hover: '只 Bash 错误级联：mkdir 失败后续命令无意义' },
      { from: 'sibling-abort', to: 'ordered-yield', label: '合成错误', tone: 'fallback', hover: '兄弟收到合成 tool_result；父 controller 不动，回合不结束' },
      { from: 'block-yield', to: 'usage-mut', label: 'usage回写', tone: 'main', hover: '流式上报累计量：取新值而非累加，防 0 覆盖' },
      { from: 'block-yield', to: 'stream-check', label: '流结束', tone: 'main' },
      { from: 'stream-check', to: 'nonstream', label: '不完整', tone: 'fallback', hover: '无完成块且无 stop_reason 才算不完整——结构化输出 end_turn+零块合法' },
      { from: 'watchdog', to: 'nonstream', label: '闲置90s', tone: 'fallback', hover: 'SDK 超时只管初始 fetch，静默断连靠看门狗主动杀' },
      { from: 'stream-check', to: 'cleanup', label: 'finally', tone: 'main', hover: 'Response 持有原生 TLS 缓冲，显式 cancel 防泄漏（GH #32920）' },
      { from: 'nonstream', to: 'withretry', label: '同一循环', tone: 'muted', hover: '非流式 fallback 复用同一个 withRetry 重试循环' },
      { from: 'raw-stream', to: 'withretry', label: 'API错误', tone: 'muted', hover: 'SDK 重试禁用（maxRetries:0），全部交给 withRetry 手动实现' },
      { from: 'withretry', to: 'fb-529', label: '连续529', tone: 'muted', hover: '仅前台 querySource 重试 529，后台直接放弃防放大' },
      { from: 'fb-529', to: 'error-map', label: '抛错降级', tone: 'muted', hover: '3 次后 FallbackTriggeredError 换 fallback 模型；其余错误进 errors.ts 分类' },
    ],
  },
  why: {
    problem:
      '一次 LLM 调用是一条长连接：SDK 的高层封装在每个增量事件上做 O(n²) 解析，SDK 的自动重试不懂 529 放大与订阅语义，原生 socket 缓冲活在 V8 堆外，连接可能静默死掉而请求超时管不到流式 body。这一层必须自己接管流的整个生命周期——请求怎么发、事件怎么翻、工具怎么边生成边跑、连接怎么杀、错误往哪走。',
    tradeoffs: [
      {
        choice: '裸 Stream 手动拼事件',
        gaveUp: 'SDK 的 BetaMessageStream 高级封装',
        reason:
          'BetaMessageStream 在每个 input_json_delta 上 partialParse，工具输入长时成本 O(n²)；自己按字符串拼接、块尾解析一次，与"块完整即执行"配套。代价是事件翻译、usage 累计、流完整性检测（SDK 的 _endRequest 检查）全部自己实现。',
      },
      {
        choice: 'Bash 失败级联 abort 兄弟',
        gaveUp: '统一的错误处理策略',
        reason:
          'Bash 命令间常有隐式依赖链（mkdir 失败后续无意义），而 Read/WebFetch 彼此独立不该株连，所以错误传播按工具名分叉。代价是三级 AbortController 结构与反向冒泡规则（权限拒绝要上溯结束回合，#21056 回归）都得精心维护。',
      },
      {
        choice: 'maxRetries:0 手动重试',
        gaveUp: 'SDK 内置自动重试',
        reason:
          '换来 x-should-retry 的订阅语义（订阅用户忽略、企业 PAYG 遵循）、529 只重试前台 querySource 防网关放大、max_tokens 上下文溢出自适应等精细策略。代价是十来个错误分支与退避/persistent 逻辑全部自己维护。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { title: '裸流发请求', note: '绕开 SDK 封装，自己拼接 input', anchor: 'raw-stream' },
      { title: '块完即yield', note: 'content_block_stop 组装消息', anchor: 'usage' },
      { title: '工具并发执行', note: '边生成边跑，按接收序回吐', anchor: 'executor' },
      { title: '看门狗与清理', note: '90s 闲置杀流，finally 释放', anchor: 'resilience' },
      { title: '重试与降级', note: '手动重试 ×10，529×3 换模型', anchor: 'retry' },
    ],
  },
  how: [
    {
      id: 'raw-stream',
      title: '裸流请求与请求体装配',
      explanation:
        'queryModel 绕开 BetaMessageStream，直接用原始 Stream：封装对每个 input_json_delta 做 partialParse，长输入是 O(n²)；自己拼接 tool input、块尾解析一次。客户端 maxRetries:0，SDK 自动重试全交 withRetry。getExtraBodyParams 装配请求体：解析 CLAUDE_CODE_EXTRA_BODY、注入 anti_distillation（仅 1P CLI，防蒸馏）、合并 beta headers；safeParseJSON 有 LRU 缓存，改前必须浅拷贝。',
      code: {
        file: 'src/services/api/claude.ts',
        lines: [1818, 1832],
        snippet: `        // Use raw stream instead of BetaMessageStream to avoid O(n²) partial JSON parsing
        // BetaMessageStream calls partialParse() on every input_json_delta, which we don't need
        // since we handle tool input accumulation ourselves
        // biome-ignore lint/plugin: main conversation loop handles attribution separately
        const result = await anthropic.beta.messages
          .create(
            { ...params, stream: true },
            {
              signal,
              ...(clientRequestId && {
                headers: { [CLIENT_REQUEST_ID_HEADER]: clientRequestId },
              }),
            },
          )
          .withResponse()`,
      },
    },
    {
      id: 'usage',
      title: '流事件状态机与 usage 原地改',
      explanation:
        'for-await 把事件翻成两类产出：完整块即组装成 AssistantMessage yield；原始事件作为 stream_event 透传 UI。message_start 记 partialMessage 与 TTFT；content_block_start 把 input 清空等 delta 拼接。坑在 message_delta：它在 yield 后到达，消息已被 transcript 写队列持有引用、100ms 后才写盘，替换对象队列里永远是 output_tokens:0，原地改属性才拿到最终值。usage 取新值不累加，input 字段 >0 才更新。',
      code: {
        file: 'src/services/api/claude.ts',
        lines: [2236, 2248],
        snippet: `            // IMPORTANT: Use direct property mutation, not object replacement.
            // The transcript write queue holds a reference to message.message
            // and serializes it lazily (100ms flush interval). Object
            // replacement ({ ...lastMsg.message, usage }) would disconnect
            // the queued reference; direct mutation ensures the transcript
            // captures the final values.
            stopReason = part.delta.stop_reason

            const lastMsg = newMessages.at(-1)
            if (lastMsg) {
              lastMsg.message.usage = usage
              lastMsg.message.stop_reason = stopReason
            }`,
      },
    },
    {
      id: 'executor',
      title: 'StreamingToolExecutor：边生成边执行',
      explanation:
        'query.ts 收到含 tool_use 的消息立刻 addTool，并非阻塞取回结果——第三个的 JSON 还在生成，第一个已在跑。两级分类：安全工具（Read）并行，非安全（Edit、Bash 写）独占；isConcurrencySafe 按解析后输入判定，抛异常视为不安全。结果按接收序回吐：遇"执行中非安全"直接 break，后面并发工具也要等；progress 走独立通道立即 yield。错误选择性级联：只有 Bash 错误 abort 中间层 siblingAbortController 杀兄弟，父 controller 不动；权限拒绝冒泡结束回合（#21056）。',
      code: {
        file: 'src/services/tools/StreamingToolExecutor.ts',
        lines: [129, 135],
        snippet: `  private canExecuteTool(isConcurrencySafe: boolean): boolean {
    const executingTools = this.tools.filter(t => t.status === 'executing')
    return (
      executingTools.length === 0 ||
      (isConcurrencySafe && executingTools.every(t => t.isConcurrencySafe))
    )
  }`,
      },
    },
    {
      id: 'resilience',
      title: '看门狗、资源清理与非流式兜底',
      explanation:
        'Response 持有 V8 堆外 TLS/socket 缓冲，不显式 cancel 会泄漏（GH #32920）；释放放 finally：break/abort 时生成器经 .return() 终止，只有 finally 必跑。另一失败是连接悄悄死：SDK 超时只管初始 fetch，看门狗 90 秒无 chunk 主动 abort；被动 stall 检测只能事后统计。代理 200 非 SSE 或块未收完流断，被"无完成块且无 stop_reason"检测捕获（防误报）。统一走非流式 fallback：参数裁到 64K token，远程 120s、本地 300s，成本记账也放 finally。',
      code: {
        file: 'src/services/api/claude.ts',
        lines: [1519, 1526],
        snippet: `  function releaseStreamResources(): void {
    cleanupStream(stream)
    stream = undefined
    if (streamResponse) {
      streamResponse.body?.cancel().catch(() => {})
      streamResponse = undefined
    }
  }`,
      },
    },
    {
      id: 'retry',
      title: 'withRetry 与错误分类体系',
      explanation:
        'withRetry 异步生成器：正常 return、重试中 yield 系统消息，默认 ×10，指数退避加抖动、retry-after 优先。叠放：unattended 下 429/529 恒重试；CCR 远程 401/403 算 JWT 抖动；x-should-retry 订阅忽略、PAYG 遵循。529 独立计数：连 3 次且配 fallbackModel 抛 FallbackTriggeredError；仅前台 querySource 重试 529（雪崩期放大 3-10 倍），后台放弃。errors.ts 把 PTL 拆两层：token 数存 errorDetails 抠 gap。',
      code: {
        file: 'src/services/api/withRetry.ts',
        lines: [334, 352],
        snippet: `        consecutive529Errors++
        if (consecutive529Errors >= MAX_529_RETRIES) {
          // Check if fallback model is specified
          if (options.fallbackModel) {
            logEvent('tengu_api_opus_fallback_triggered', {
              original_model:
                options.model as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
              fallback_model:
                options.fallbackModel as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
              provider: getAPIProviderForStatsig(),
            })

            // Throw special error to indicate fallback was triggered
            throw new FallbackTriggeredError(
              options.model,
              options.fallbackModel,
            )
          }`,
      },
    },
  ],
}

export default subsystem
