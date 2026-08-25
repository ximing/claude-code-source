import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'agent-loop',
  title: 'agent-loop 主循环',
  tagline: '一轮对话如何推进？5阶段主干+7条回边成环',
  summary: 'queryLoop 显式状态机：5 阶段单轮生命周期 + 7 个 continue 回边',
  articleRef: { index: 2, file: '02-agent-loop.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'turn', title: '轮开始' },
      { id: 'shape', title: '上下文整形' },
      { id: 'api', title: 'API 调用' },
      { id: 'tool', title: '工具分发' },
      { id: 'fork', title: '收尾分岔' },
    ],
    nodes: [
      {
        id: 'turn-start',
        kind: 'stage',
        lane: 'turn',
        label: '轮开始',
        badge: '分界信号',
        hover: {
          what: '每轮首件事 yield stream_request_start 分界信号；depth 每轮 +1。',
          why: '给消费者"新请求开始"的边界，分析事件靠 chainId 关联同一逻辑链。',
          numbers: ['queryTracking：chainId 贯穿整个回合、depth 每轮 +1'],
          source: 'query.ts:337-355',
        },
      },
      {
        id: 'state-card',
        kind: 'terminal',
        lane: 'turn',
        label: 'State卡',
        badge: '10字段',
        hover: {
          what: '跨迭代状态收敛在 10 字段 State：messages、tracking、恢复计数、transition 等。',
          why: 'continue 点 state = {...} 一次替换而非分散赋值，哪些字段被重置一目了然。',
          tradeoff: '整体替换 ⇄ 每个 continue 点列全 10 字段的冗长',
          numbers: ['transition 记录"上一轮为什么 continue"：测试断言 + 防死循环'],
          source: 'query.ts:204-217, 266-267',
        },
        anchor: 'continue-points',
      },
      {
        id: 'shape-chain',
        kind: 'stage',
        lane: 'shape',
        label: '五级整形链',
        badge: '5级',
        hover: {
          what: '调模型前依次过：边界截取→结果预算→snip→microcompact→collapse→autocompact',
          why: 'collapse 排在 autocompact 前：折叠后低于阈值则空转，保住细粒度上下文。',
          numbers: [
            '自动压缩关闭且触 blocking limit：yield 合成错误并 return',
            'compact/session_memory fork 查询豁免阻塞线，防死锁',
          ],
          source: 'query.ts:365-454, 600-647',
        },
        anchor: 'stage-shape',
      },
      {
        id: 'call-model',
        kind: 'stage',
        lane: 'api',
        label: '调模型',
        badge: '降级环',
        hover: {
          what: 'deps.callModel 统一入口；外层 fallback 环捕获降级错误后切模型重试。',
          numbers: [
            '降级时清空收集器、补占位 tool_result 防孤儿',
            '旧 assistant 块逐条 yield tombstone 让 UI 移除',
            '传入 abort signal；backfill 克隆 input 保缓存字节对齐',
          ],
          source: 'query.ts:659-665, 712-787',
        },
        anchor: 'stage-withhold',
      },
      {
        id: 'withhold',
        kind: 'mechanism',
        lane: 'api',
        label: 'withhold暂存',
        badge: '4类错误',
        loss: 0,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '消息流' }],
          after: [
            { kind: 'keep', size: 8, label: 'yield' },
            { kind: 'stub', size: 2, label: '扣留' },
          ],
        },
        hover: {
          what: 'prompt-too-long、媒体过大、max_output_tokens 先扣住不 yield，仍入收集器。',
          why: 'SDK 调用方见 error 字段即终止会话；提前 yield 恢复还在跑、已没人听。',
          tradeoff: '恢复不被打断 ⇄ yield 流与收集器不再一一对应',
          numbers: [
            'collapse 与 reactiveCompact 两套独立检测，互不影响',
            '恢复配额耗尽后才把 withheld 错误真正 yield 出去',
          ],
          source: 'query.ts:799-825, 166-173',
        },
        anchor: 'stage-withhold',
      },
      {
        id: 'tool-dispatch',
        kind: 'stage',
        lane: 'tool',
        label: '工具分发',
        badge: '流式门控',
        hover: {
          what: '流式门控开启时 tool_use 一到就喂 StreamingToolExecutor，与模型流并行。',
          why: '否则流结束后 runTools 批量执行，两路汇成同一 toolUpdates 迭代器。',
          numbers: ['工具可经 update.newContext 改写上下文（如刷新工具列表）'],
          source: 'query.ts:841-844, 1380-1407',
        },
        anchor: 'stage-dispatch',
      },
      {
        id: 'followup',
        kind: 'decision',
        lane: 'fork',
        label: '有tool_use?',
        hover: {
          what: 'needsFollowUp：任何 assistant 消息含 tool_use 块即置真，唯一路由信号。',
          why: "stop_reason === 'tool_use' 不可靠，不能作循环退出条件。",
          source: 'query.ts:832-835, 554-556',
        },
        anchor: 'stage-wrapup',
      },
      {
        id: 'recovery',
        kind: 'decision',
        lane: 'fork',
        label: '恢复判定',
        badge: '防死循环',
        loss: 1,
        hover: {
          what: '无 tool_use 时进入恢复/停止判定：5 条恢复回边各有防重入守卫。',
          why: 'stop_hook 路径保留 hasAttemptedReactiveCompact——重置会烧数千次调用。',
          numbers: [
            'max_output_tokens 恢复上限 3 次，用尽才 yield 真错误',
            'transition.reason 防对同批 collapse 重复排空',
          ],
          source: 'query.ts:164, 1092, 1294-1297',
        },
        anchor: 'continue-points',
      },
      {
        id: 'stop-hooks',
        kind: 'mechanism',
        lane: 'fork',
        label: 'stop hooks',
        badge: 'isMeta',
        hover: {
          what: '无可恢复错误时内联执行：后台任务 fire-and-forget，再跑用户 Stop hooks。',
          why: 'hook 让模型继续干活：blockingError 不重启循环，作为新输入进下一轮。',
          numbers: [
            'blockingError 包成 isMeta user 消息：UI 隐藏、摘要里展示',
            'preventContinuation 直接终结回合',
          ],
          source: 'stopHooks.ts:136-157, 257-263',
        },
        anchor: 'stop-hooks',
      },
      {
        id: 'end',
        kind: 'terminal',
        lane: 'fork',
        label: 'return终态',
        badge: '10种',
        hover: {
          what: '共 10 种 Terminal：completed、max_turns、blocking_limit 等。',
          why: 'API 错误跳过 stop hooks 直接 completed——防"错误→阻塞→重试"死循环。',
          numbers: ['max_turns 在回灌后、构造 next_turn 前判定；abort 路径同样检查'],
          source: 'query.ts:1262-1280, 1705-1712',
        },
        anchor: 'stage-wrapup',
      },
    ],
    edges: [
      { from: 'turn-start', to: 'shape-chain', label: '每轮', tone: 'main' },
      { from: 'shape-chain', to: 'call-model', label: '整形后', tone: 'main' },
      { from: 'call-model', to: 'tool-dispatch', label: '流式', tone: 'main' },
      {
        from: 'call-model',
        to: 'withhold',
        label: '可恢复错误',
        tone: 'muted',
        hover: '可恢复错误先扣住：SDK 调用方见 error 即终止，提前 yield 恢复白跑',
      },
      { from: 'tool-dispatch', to: 'followup', label: '流结束', tone: 'main' },
      { from: 'followup', to: 'recovery', label: '无工具调用', tone: 'main' },
      {
        from: 'followup',
        to: 'turn-start',
        label: '下一轮',
        tone: 'fallback',
        hover: 'next_turn：清零两个恢复配额——新一轮带真实工具结果，配额理应刷新',
      },
      {
        from: 'recovery',
        to: 'turn-start',
        label: '折叠排空',
        tone: 'fallback',
        hover: 'collapse_drain_retry：先排空 staged collapse；已排空仍 413 才 fall through',
      },
      {
        from: 'recovery',
        to: 'turn-start',
        label: '反应压缩',
        tone: 'fallback',
        hover: 'reactive_compact_retry：413/媒体错误后的反应式压缩重试',
      },
      {
        from: 'recovery',
        to: 'turn-start',
        label: '输出升级',
        tone: 'fallback',
        hover: 'max_output_tokens_escalate：升到 ESCALATED_MAX_TOKENS 原样重发，不发 meta',
      },
      {
        from: 'recovery',
        to: 'turn-start',
        label: '输出恢复',
        tone: 'fallback',
        hover: 'max_output_tokens_recovery：注入"继续输出"isMeta 消息，计数 +1，上限 3 次',
      },
      {
        from: 'recovery',
        to: 'turn-start',
        label: '预算续跑',
        tone: 'fallback',
        hover: 'token_budget：未达预算 90% 附 nudge 续跑；连续 3 次增量 <500 判递减早停',
      },
      { from: 'recovery', to: 'stop-hooks', label: '可停止', tone: 'main' },
      {
        from: 'stop-hooks',
        to: 'turn-start',
        label: 'hook阻塞',
        tone: 'fallback',
        hover: 'stop_hook_blocking：blockingError 包成 isMeta user 消息回灌进下一轮',
      },
      {
        from: 'stop-hooks',
        to: 'end',
        label: '终态',
        tone: 'main',
        hover: 'preventContinuation→stop_hook_prevented；API 错误→直接 completed',
      },
      {
        from: 'turn-start',
        to: 'state-card',
        label: '整体替换',
        tone: 'muted',
        hover: 'state = {...} 一次整体替换而非 9 次分散赋值，重置字段一目了然',
      },
    ],
  },
  why: {
    problem:
      'Agent 的"思考-行动-观察"要同时容纳压缩、恢复、hooks、预算这些横切关注，若写成聊天循环加 if，恢复路径会散落成不可测试的意大利面。queryLoop 的答案是把它实现为一个显式状态机：所有跨迭代状态收敛在一个 10 字段的 State 结构里整体替换，恢复路径用 transition 字段自我标记，7 个 continue 点各自把不变量写在代码里。',
    tradeoffs: [
      {
        choice: '显式状态机 + State 整体替换',
        gaveUp: '分散赋值',
        reason:
          'continue 点用 state = { ... } 一次性整体替换而不是多次分散赋值，不变量写在代码里——哪些字段被重置一目了然，transition 字段还能记录"上一轮试过什么"防重复排空；代价是每个 continue 点都要列全 10 个字段的冗长。',
      },
      {
        choice: 'withhold 可恢复错误',
        gaveUp: '错误即时透传',
        reason:
          'prompt-too-long、媒体过大、max_output_tokens 这类可恢复错误先不 yield 给 SDK 调用方（cowork/desktop 见 error 即终止会话，提前 yield 会让恢复循环白跑），恢复循环不被打断；代价是消息流语义变复杂——yield 出去的消息流与 assistantMessages 收集器不再一一对应。',
      },
      {
        choice: '生成器 yield 消息流',
        gaveUp: '回调/事件',
        reason:
          '消费者 for await 即可、背压天然，query() 还能用 yield* 委托给 queryLoop 并在正常返回后补发 completed 通知；代价是调试栈不直观——控制流散在生成器的挂起/恢复之间。',
      },
    ],
  },
  what: {
    kind: 'stateMachine',
    states: [
      {
        id: 'turn-start',
        title: '轮开始',
        note: 'yield stream_request_start 分界信号；queryTracking chainId/depth 更新',
        x: 0,
        y: 40,
        anchor: 'stage-shape',
      },
      {
        id: 'context-shape',
        title: '上下文整形',
        note: 'compact 边界 → 工具结果预算 → snip → microcompact → collapse → autocompact',
        x: 220,
        y: 40,
        anchor: 'stage-shape',
      },
      {
        id: 'call-model',
        title: 'API 调用与 withhold',
        note: 'deps.callModel + fallback 环；可恢复错误先不 yield',
        x: 440,
        y: 40,
        anchor: 'stage-withhold',
      },
      {
        id: 'tool-dispatch',
        title: '工具分发',
        note: 'streamingToolExecution 门控下 tool_use 一到就执行；needsFollowUp 路由',
        x: 660,
        y: 40,
        anchor: 'stage-dispatch',
      },
      {
        id: 'wrap-up',
        title: '收尾分岔',
        note: 'abort → toolUseSummary → 恢复/停止判定；continue 还是 return',
        x: 880,
        y: 40,
        anchor: 'stage-wrapup',
      },
      {
        id: 'collapse_drain_retry',
        title: 'collapse_drain_retry',
        note: 'query.ts:1115',
        x: 0,
        y: 180,
        badge: true,
        anchor: 'continue-points',
      },
      {
        id: 'reactive_compact_retry',
        title: 'reactive_compact_retry',
        note: 'query.ts:1165',
        x: 170,
        y: 180,
        badge: true,
        anchor: 'continue-points',
      },
      {
        id: 'max_output_tokens_escalate',
        title: 'max_output_tokens_escalate',
        note: 'query.ts:1220',
        x: 340,
        y: 180,
        badge: true,
        anchor: 'continue-points',
      },
      {
        id: 'max_output_tokens_recovery',
        title: 'max_output_tokens_recovery',
        note: 'query.ts:1251',
        x: 510,
        y: 180,
        badge: true,
        anchor: 'continue-points',
      },
      {
        id: 'stop_hook_blocking',
        title: 'stop_hook_blocking',
        note: 'query.ts:1305',
        x: 680,
        y: 180,
        badge: true,
        anchor: 'stop-hooks',
      },
      {
        id: 'token_budget_continuation',
        title: 'token_budget_continuation',
        note: 'query.ts:1340',
        x: 850,
        y: 180,
        badge: true,
        anchor: 'continue-points',
      },
      {
        id: 'next_turn',
        title: 'next_turn',
        note: 'query.ts:1727',
        x: 1020,
        y: 180,
        badge: true,
        anchor: 'continue-points',
      },
    ],
    transitions: [
      { from: 'turn-start', to: 'context-shape' },
      { from: 'context-shape', to: 'call-model' },
      { from: 'call-model', to: 'tool-dispatch' },
      { from: 'tool-dispatch', to: 'wrap-up' },
      { from: 'wrap-up', to: 'turn-start', label: 'next_turn 回灌' },
    ],
  },
  how: [
    {
      id: 'stage-shape',
      title: '五级上下文整形链',
      explanation:
        '调用模型之前，消息数组依次经过：getMessagesAfterCompactBoundary 截取压缩边界之后的消息 → applyToolResultBudget 按 tool_use_id 限制聚合工具结果大小 → 可选的 snip 历史裁剪 → deps.microcompact → 可选的 context-collapse 投影 → deps.autocompact。顺序有讲究：collapse 排在 autocompact 之前，若折叠后已低于阈值，autocompact 空转，保留颗粒度更细的上下文。压缩之后还有一道硬性阻塞线：自动压缩关闭且 token 数触及 blocking limit 时直接 yield 合成错误并 return blocking_limit，但 fork 出的 compact/session_memory 查询被显式豁免——否则压缩 agent 自己会死锁。',
      code: {
        file: 'src/query.ts',
        lines: [365, 380],
        snippet: `    let messagesForQuery = [...getMessagesAfterCompactBoundary(messages)]

    let tracking = autoCompactTracking

    // Enforce per-message budget on aggregate tool result size. Runs BEFORE
    // microcompact — cached MC operates purely by tool_use_id (never inspects
    // content), so content replacement is invisible to it and the two compose
    // cleanly. No-ops when contentReplacementState is undefined (feature off).
    // Persist only for querySources that read records back on resume: agentId
    // routes to sidechain file (AgentTool resume) or session file (/resume).
    // Ephemeral runForkedAgent callers (agent_summary etc.) don't persist.
    const persistReplacements =
      querySource.startsWith('agent:') ||
      querySource.startsWith('repl_main_thread')
    messagesForQuery = await applyToolResultBudget(
      messagesForQuery,`,
      },
    },
    {
      id: 'stage-withhold',
      title: 'withhold：可恢复错误先不 yield',
      explanation:
        'SDK 调用方（cowork/desktop 等）见到任何 error 字段就终止会话，提前 yield 会让恢复循环还在跑、调用方却已经终止会话，恢复白跑。因此 prompt-too-long（collapse 与 reactiveCompact 两套独立检测）、媒体过大、max_output_tokens 这四类可恢复错误先 withhold 不 yield——但消息仍 push 进 assistantMessages，供后续恢复检查逻辑找到它们。两个子系统的 withhold 彼此独立，关掉一个不会破坏另一个的恢复路径。',
      code: {
        file: 'src/query.ts',
        lines: [799, 825],
        snippet: `            let withheld = false
            if (feature('CONTEXT_COLLAPSE')) {
              if (
                contextCollapse?.isWithheldPromptTooLong(
                  message,
                  isPromptTooLongMessage,
                  querySource,
                )
              ) {
                withheld = true
              }
            }
            if (reactiveCompact?.isWithheldPromptTooLong(message)) {
              withheld = true
            }
            if (
              mediaRecoveryEnabled &&
              reactiveCompact?.isWithheldMediaSizeError(message)
            ) {
              withheld = true
            }
            if (isWithheldMaxOutputTokens(message)) {
              withheld = true
            }
            if (!withheld) {
              yield yieldMessage
            }`,
      },
    },
    {
      id: 'stage-dispatch',
      title: '流式工具执行与 needsFollowUp',
      explanation:
        'streamingToolExecution 门控开启时，每个 tool_use 块一到达就喂给 StreamingToolExecutor，工具执行与模型流并行；否则流结束后由 runTools 统一执行，两条路径汇合成同一个 toolUpdates 异步迭代器。而循环是否进入下一轮的唯一路由信号是 needsFollowUp：只要任何 assistant 消息含 tool_use 块就置真。注释明确指出 stop_reason === \'tool_use\' 不可靠，不能作为循环退出条件。',
      code: {
        file: 'src/query.ts',
        lines: [841, 843],
        snippet: `                for (const toolBlock of msgToolUseBlocks) {
                  streamingToolExecutor.addTool(toolBlock, message)
                }`,
      },
    },
    {
      id: 'continue-points',
      title: '7 个 continue 点与 transition 防死循环',
      explanation:
        '全函数 state = next; continue 恰好出现 7 次。对比两处能看到策略差异：next_turn（正常推进）把 maxOutputTokensRecoveryCount 和 hasAttemptedReactiveCompact 都清零，因为新一轮带着真实工具结果，恢复配额理应刷新；而 stop_hook_blocking 只清前者、保留后者——这是修过的 bug：若重置后者，"压缩→仍然超长→报错→hook 阻塞→再压缩"会烧掉数千次 API 调用。transition 字段除测试断言外的第二个用途是防死循环：collapse_drain_retry 检查 state.transition?.reason 防止对同一批 collapse 重复排空，它记录的是"上一轮试过什么"。',
      code: {
        file: 'src/query.ts',
        lines: [1720, 1727],
        snippet: `      maxOutputTokensRecoveryCount: 0,
      hasAttemptedReactiveCompact: false,
      pendingToolUseSummary: nextPendingToolUseSummary,
      maxOutputTokensOverride: undefined,
      stopHookActive,
      transition: { reason: 'next_turn' },
    }
    state = next`,
      },
    },
    {
      id: 'stage-wrapup',
      title: '收尾分岔：continue 还是 return',
      explanation:
        '流结束后按优先级处理：abort 信号 → await 上一轮的 toolUseSummary 并 yield（Haiku 摘要与主流跨轮流水线并行，约省 1 秒）→ needsFollowUp 为 false 时进入恢复/停止判定。两个关键出口：lastMessage 是 API 错误时跳过 stop hooks 直接 return completed——模型根本没产出真实响应，让 hook 评估它会制造"错误→hook 阻塞→重试"的死亡螺旋；stopHookResult.preventContinuation 则直接终结回合，return stop_hook_prevented。恢复配额耗尽时才把 withheld 的错误消息真正 yield 出去。',
      code: {
        file: 'src/query.ts',
        lines: [1250, 1280],
        snippet: `          state = next
          continue
        }

        // Recovery exhausted — surface the withheld error now.
        yield lastMessage
      }

      // Skip stop hooks when the last message is an API error (rate limit,
      // prompt-too-long, auth failure, etc.). The model never produced a
      // real response — hooks evaluating it create a death spiral:
      // error → hook blocking → retry → error → …
      if (lastMessage?.isApiErrorMessage) {
        void executeStopFailureHooks(lastMessage, toolUseContext)
        return { reason: 'completed' }
      }

      const stopHookResult = yield* handleStopHooks(
        messagesForQuery,
        assistantMessages,
        systemPrompt,
        userContext,
        systemContext,
        toolUseContext,
        querySource,
        stopHookActive,
      )

      if (stopHookResult.preventContinuation) {
        return { reason: 'stop_hook_prevented' }
      }`,
      },
    },
    {
      id: 'stop-hooks',
      title: 'stop hooks：hook 让模型继续干活',
      explanation:
        '无工具调用且无可恢复错误时，handleStopHooks 以 yield* 内联执行：先触发 prompt suggestion、记忆提取等后台任务（fire-and-forget），再执行用户配置的 Stop hooks。hook 返回 blockingError 时被包成 isMeta: true 的 user 消息（对 UI 隐藏，只在摘要里展示），回到 query.ts 后触发第 5 号 continue——不重启循环，而是把 blockingError 作为新输入进入下一轮。防线在调用方一侧：API 错误消息会跳过 stop hooks 直接 return completed，防止"错误→阻塞→重试"的无限循环。',
      code: {
        file: 'src/query/stopHooks.ts',
        lines: [257, 263],
        snippet: `      if (result.blockingError) {
        const userMessage = createUserMessage({
          content: getStopHookMessage(result.blockingError),
          isMeta: true, // Hide from UI (shown in summary message instead)
        })
        blockingErrors.push(userMessage)
        yield userMessage`,
      },
    },
  ],
}

export default subsystem
