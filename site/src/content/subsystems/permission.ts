import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'permission',
  title: 'permission 权限管线',
  summary: '每次工具调用经同一条管线产出 allow/deny/ask：编号规则求值、四种模式变换、分类器旁路推测与三种运行形态的 handler 分流',
  articleRef: { index: 11, file: '11-permission-pipeline.md' },
  why: {
    problem:
      '工具调用要不要放行，答案来自规则、模式、分类器、用户交互多个来源；若散在各工具内部，安全策略无法统一审计，deny 优先级也无法保证。',
    tradeoffs: [
      {
        choice: '独立管线 + 编号步骤',
        gaveUp: '工具自治',
        reason:
          '把求值集中在 hasPermissionsToUseToolInner 的编号步骤里，顺序即策略——deny 永远最先、safetyCheck 不可被模式跳过、allow 规则排在模式之后，全部提前返回点可逐一审计；代价是这个求值函数长达 160 行，调整任一编号顺序就会改变哪些检查可以被跳过。',
      },
      {
        choice: '分类器只做旁路推测',
        gaveUp: '分类器做主决策',
        reason:
          '推测性分类器只在弹窗前的 2 秒宽限期内抢答，超时或不匹配照常落回人工弹窗，误放行风险不因引入模型判断而扩大；代价是 auto mode 对延迟敏感——每次拦截都要等分类器或宽限期耗尽，连续拒绝触限后还要降级回人工复核。',
      },
      {
        choice: 'safetyCheck bypass 免疫',
        gaveUp: 'bypass 全跳过',
        reason:
          '.git/、.claude/、shell 配置等路径的修改永远弹窗，即使 bypassPermissions 或 PreToolUse hook 已放行也不例外，把最危险的写目标从所有自动放行路径里摘出去；代价是 bypass 用户仍会被打断——这是有意的，红色模式不等于免打扰模式。',
      },
    ],
  },
  what: {
    kind: 'pipeline',
    stages: [
      {
        title: '规则层求值',
        note: 'hasPermissionsToUseToolInner 编号步骤 1a-3：deny 永远最先；safetyCheck 与 requiresUserInteraction 不可被模式跳过',
        anchor: 'rule-steps',
      },
      {
        title: '模式变换',
        note: 'bypass/acceptEdits/plan/auto 四种 PermissionMode；dontAsk 改写',
        anchor: 'modes',
      },
      {
        title: 'decision 分流',
        anchor: 'handlers',
        branches: [
          { title: 'allow', note: '清零 auto mode 连续拒绝计数' },
          { title: 'deny', note: '记录 denialTracking' },
          { title: 'ask', note: '弹窗/headless 兜底' },
        ],
        side: {
          title: '分类器（旁路）',
          note: '只作用于 ask 分支与 auto mode：弹窗前 2 秒推测宽限，非串行必经',
          anchor: 'classifier',
        },
      },
    ],
  },
  how: [
    {
      id: 'rule-steps',
      title: '编号求值步骤的顺序即策略',
      explanation:
        '核心求值函数把规则层写成带编号的顺序步骤，每个编号对应一个提前返回点，顺序本身就是策略：1a 整工具 deny 规则最先求值——deny 优先于一切；1b 整工具 ask 规则，仅 Bash 沙箱自动放行可豁免；1c 调用工具自己的 checkPermissions（如 Bash 子命令级规则）；1d 工具实现返回 deny 直接透传；1e requiresUserInteraction 且结果为 ask 时强制询问，bypass 也不可跳过；1f 内容级 ask 规则（如 Bash(npm publish:*)）优先于 bypassPermissions，注释把它与 1d 的 deny 并列——"just as deny rules are respected at step 1d"；1g safetyCheck（.git/、.claude/、shell 配置等路径）bypass 免疫，必须弹窗。2a 才轮到模式层 bypass，2b 整工具 allow 规则，3 把 passthrough 兜底改写成 ask。allow 规则排在模式之后：模式只放宽不收紧。摘录是函数开头：abort 预检、取最新 appState，以及 1a deny 的完整提前返回。',
      code: {
        file: 'src/utils/permissions/permissions.ts',
        lines: [1158, 1185],
        snippet: `async function hasPermissionsToUseToolInner(
  tool: Tool,
  input: { [key: string]: unknown },
  context: ToolUseContext,
): Promise<PermissionDecision> {
  if (context.abortController.signal.aborted) {
    throw new AbortError()
  }

  let appState = context.getAppState()

  // 1. Check if the tool is denied
  // 1a. Entire tool is denied
  const denyRule = getDenyRuleForTool(appState.toolPermissionContext, tool)
  if (denyRule) {
    return {
      behavior: 'deny',
      decisionReason: {
        type: 'rule',
        rule: denyRule,
      },
      message: \`Permission to use \${tool.name} has been denied.\`,
    }
  }

  // 1b. Check if the entire tool should always ask for permission
  const askRule = getAskRuleForTool(appState.toolPermissionContext, tool)
  if (askRule) {`,
      },
    },
    {
      id: 'modes',
      title: '四种 PermissionMode 语义',
      explanation:
        '外层 hasPermissionsToUseTool 在 inner 结果之上叠加模式变换。四个对外模式：default 一切按规则与用户确认；acceptEdits 放行工作目录内的文件编辑；plan 只读规划、写操作被拦——但若用户带 --dangerously-skip-permissions 启动，bypass 语义依然保留，plan 只是 UI 层提示，不暗中收紧权限；bypassPermissions 跳过模式层拦截。隐藏模式 dontAsk 把所有 ask 改写成 deny，改写故意放在管线末尾，"so it can\'t be bypassed by early returns"；ant-only 的 auto 则由 TRANSCRIPT_CLASSIFIER gate 注入。摘录是 allow 分支的收尾：auto mode 下任何一次放行——哪怕来自普通规则而非分类器——都清零连续拒绝计数，打断 denial streak。其后的 ask 分支依次应用 dontAsk 改写、auto mode 分类器、headless 兜底。',
      code: {
        file: 'src/utils/permissions/permissions.ts',
        lines: [473, 501],
        snippet: `export const hasPermissionsToUseTool: CanUseToolFn = async (
  tool,
  input,
  context,
  assistantMessage,
  toolUseID,
): Promise<PermissionDecision> => {
  const result = await hasPermissionsToUseToolInner(tool, input, context)


  // Reset consecutive denials on any allowed tool use in auto mode.
  // This ensures that a successful tool use (even one auto-allowed by rules)
  // breaks the consecutive denial streak.
  if (result.behavior === 'allow') {
    const appState = context.getAppState()
    if (feature('TRANSCRIPT_CLASSIFIER')) {
      const currentDenialState =
        context.localDenialTracking ?? appState.denialTracking
      if (
        appState.toolPermissionContext.mode === 'auto' &&
        currentDenialState &&
        currentDenialState.consecutiveDenials > 0
      ) {
        const newDenialState = recordSuccess(currentDenialState)
        persistDenialState(context, newDenialState)
      }
    }
    return result
  }`,
      },
    },
    {
      id: 'classifier',
      title: '推测性自动决策',
      explanation:
        '分类器层只作旁路推测，不是串行必经：主 agent 弹出对话框前有 2 秒宽限期，Promise.race 等待推测性分类器结果，宽限期内返回 matches 且 confidence 为 high 才消费这次推测、跳过对话框直接放行，decisionReason 记为 classifier，文案引用分类器名与理由；超时或不匹配照常弹窗——误放行风险不扩大。auto mode 的 transcript 分类器之前还有两条省钱快路径：acceptEdits 模式试算 checkPermissions、安全工具白名单。摘录是 checkRuleBasedPermissions 的尾部：它复刻编号步骤 1a-1g（除 1e——requiresUserInteraction 需调用方自行预检），供 bypass 下仍需执行规则检查的调用方复用；图中可见 1d deny 透传、1f 内容级 ask 规则、1g safetyCheck 三道 bypass 免疫门，全部通过才返回 null 表示无规则异议。',
      code: {
        file: 'src/utils/permissions/permissions.ts',
        lines: [1128, 1156],
        snippet: `  // 1d. Tool implementation denied (catches bash subcommand denies wrapped
  // in subcommandResults — no need to inspect decisionReason.type)
  if (toolPermissionResult?.behavior === 'deny') {
    return toolPermissionResult
  }

  // 1f. Content-specific ask rules from tool.checkPermissions
  // (e.g. Bash(npm publish:*) → {ask, type:'rule', ruleBehavior:'ask'})
  if (
    toolPermissionResult?.behavior === 'ask' &&
    toolPermissionResult.decisionReason?.type === 'rule' &&
    toolPermissionResult.decisionReason.rule.ruleBehavior === 'ask'
  ) {
    return toolPermissionResult
  }

  // 1g. Safety checks (e.g. .git/, .claude/, .vscode/, shell configs) are
  // bypass-immune — they must prompt even when a PreToolUse hook returned
  // allow. checkPathSafetyForAutoEdit returns {type:'safetyCheck'} for these.
  if (
    toolPermissionResult?.behavior === 'ask' &&
    toolPermissionResult.decisionReason?.type === 'safetyCheck'
  ) {
    return toolPermissionResult
  }

  // No rule-based objection
  return null
}`,
      },
    },
    {
      id: 'handlers',
      title: '三种 permission handler 分流',
      explanation:
        'ask 决策的最终去向由运行形态决定，三个 handler 按序尝试：coordinator handler 顺序 await 权限 hooks 再 await 分类器，任一命中即返回；swarm worker 先尝分类器自动批准，失败则把请求经 mailbox 转发给 leader，回调在发送前注册以避开响应早于注册的竞态；interactive handler 把 ToolUseConfirm 推入 UI 队列，createResolveOnce 的原子占位保证用户点击、hooks、分类器、bridge/channel 远程审批多条路径里只有一条能 resolve。headless 不走这三者：permission request hooks 抛错只记日志并落到自动 deny，"fall through to auto-deny rather than crashing"。摘录是弹窗文案的生成器 createPermissionRequestMessage：按 decisionReason.type 分派——classifier 引用分类器名与理由、hook 引用 hookName、rule 把规则值重新序列化并标注来源；紧随其后的 subcommandResults 分支（165-188 行）逐个列出需批准的子命令，展示前剥离输出重定向，避免把重定向文件名当成命令显示。',
      code: {
        file: 'src/utils/permissions/permissions.ts',
        lines: [137, 164],
        snippet: `export function createPermissionRequestMessage(
  toolName: string,
  decisionReason?: PermissionDecisionReason,
): string {
  // Handle different decision reason types
  if (decisionReason) {
    if (
      (feature('BASH_CLASSIFIER') || feature('TRANSCRIPT_CLASSIFIER')) &&
      decisionReason.type === 'classifier'
    ) {
      return \`Classifier '\${decisionReason.classifier}' requires approval for this \${toolName} command: \${decisionReason.reason}\`
    }
    switch (decisionReason.type) {
      case 'hook': {
        const hookMessage = decisionReason.reason
          ? \`Hook '\${decisionReason.hookName}' blocked this action: \${decisionReason.reason}\`
          : \`Hook '\${decisionReason.hookName}' requires approval for this \${toolName} command\`
        return hookMessage
      }
      case 'rule': {
        const ruleString = permissionRuleValueToString(
          decisionReason.rule.ruleValue,
        )
        const sourceString = permissionRuleSourceDisplayString(
          decisionReason.rule.source,
        )
        return \`Permission rule '\${ruleString}' from \${sourceString} requires approval for this \${toolName} command\`
      }`,
      },
    },
  ],
}

export default subsystem
