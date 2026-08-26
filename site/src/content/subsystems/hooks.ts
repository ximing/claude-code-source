import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'hooks',
  title: 'Hooks 引擎',
  tagline: '用户如何接管生命周期？27 个事件挂五种钩子形态',
  summary:
    '5022 行的 hooks.ts 承载全部用户扩展点：command/prompt/agent/http/callback 五种形态挂在 27 个生命周期事件上，经快照、信任、匹配三层闸门后并行执行，结果统一回流主循环。',
  articleRef: { index: 16, file: '16-hooks-engine.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'events', title: '事件' },
      { id: 'gate', title: '闸门' },
      { id: 'match', title: '匹配' },
      { id: 'exec', title: '执行' },
      { id: 'backflow', title: '回流' },
    ],
    nodes: [
      {
        id: 'events',
        kind: 'stage',
        lane: 'events',
        label: '事件目录',
        badge: '27个事件',
        hover: {
          what: 'HOOK_EVENTS 枚举 27 个生命周期事件：PreToolUse、Stop、SessionStart 等。',
          numbers: [
            'settings.json 的 hooks 字段：{事件名: [{matcher, hooks}]} 的 partialRecord',
            '可持久化四形态 command/prompt/agent/http，callback 仅运行期存在',
            'command schema 暴露 shell/timeout/once/async/asyncRewake 执行参数',
          ],
          source: 'coreSchemas.ts:355-383；schemas/hooks.ts:32-65, 176-213',
        },
        anchor: 'config',
      },
      {
        id: 'snapshot',
        kind: 'mechanism',
        lane: 'gate',
        label: '配置快照',
        badge: '策略闸门',
        hover: {
          what: '引擎不直接读 settings：启动时固化快照，再合并 SDK 注册与 session 派生钩子。',
          why: '策略在快照层收口：disableAllHooks 返回空表，非 managed 来源禁不掉 managed 钩子。',
          numbers: [
            '热更新先 resetSettingsCache 强制重读磁盘——文件 watcher 稳定性阈值可能还没到',
            'managed-only 执行期再过滤带 pluginRoot 的注册钩子与全部 session 钩子',
          ],
          source: 'hooksConfigSnapshot.ts:18-53, 95-112；hooks.ts:1492-1566',
        },
        anchor: 'config',
      },
      {
        id: 'gates',
        kind: 'decision',
        lane: 'gate',
        label: '通过闸门？',
        hover: {
          what: '入口三道短路：managed disableAllHooks、CLAUDE_CODE_SIMPLE、trust 检查。',
          why: 'trust 是防 RCE 的集中检查点：交互模式未接受 workspace trust 则全部钩子跳过。',
          source: 'hooks.ts:1978-1999',
        },
      },
      {
        id: 'matcher',
        kind: 'decision',
        lane: 'match',
        label: 'matcher命中？',
        hover: {
          what: 'matcher 三级解释：空或 * 全匹配；纯字母数字+| 视为精确名列表；其余按正则。',
          numbers: [
            '每事件 matchQuery：PreToolUse 用 tool_name、SessionStart 用 source、PreCompact 用 trigger',
            '额外对 legacy 工具名再匹配一次，^Task$ 这类旧模式不破',
          ],
          source: 'hooks.ts:1346-1381, 1616-1670',
        },
        anchor: 'match',
      },
      {
        id: 'if-cond',
        kind: 'mechanism',
        lane: 'match',
        label: 'if 条件过滤',
        badge: '同源权限',
        bars: {
          before: [{ kind: 'keep', size: 27, label: '27事件' }],
          after: [
            { kind: 'keep', size: 4, label: '仅4个' },
            { kind: 'drop', size: 23 },
          ],
        },
        hover: {
          what: 'matcher 之后的第二级过滤，复用权限规则语法：if: "Bash(git *)" 与 allow 完全同源。',
          why: '仅 PreToolUse 等四个工具相关事件构造匹配器，其余事件不构造。',
          numbers: [
            '工具名不匹配直接 false；裸工具名直接 true；有规则内容交给工具的权限匹配器闭包',
            '批量执行前先 prepare：inputSchema 校验 tool_input，再取 preparePermissionMatcher',
          ],
          source: 'hooks.ts:1390-1421；schemas/hooks.ts:19-27',
        },
        anchor: 'match',
      },
      {
        id: 'dedup',
        kind: 'mechanism',
        lane: 'match',
        label: '来源去重',
        hover: {
          what: 'key=pluginRoot/skillRoot+shell+command+if，同一命令在多级配置中只执行一次。',
          why: 'settings 钩子共享空前缀；两插件共享 ${CLAUDE_PLUGIN_ROOT}/hook.sh 模板不会互吞。',
          numbers: [
            '按类型分桶：command/prompt/agent/http 各建一个 Map，callback/function 天然唯一不参与',
            '全 callback/function 批次直接短路返回，省去 4 个 Map 的构建开销',
          ],
          source: 'hooks.ts:1453-1455, 1723-1795',
        },
        anchor: 'match',
      },
      {
        id: 'dispatch',
        kind: 'decision',
        lane: 'exec',
        label: '钩子类型？',
        hover: {
          what: '按 type 分派到四个执行器或 callback 路径，匹配钩子全部并行启动。',
          numbers: [
            '默认超时 TOOL_HOOK_EXECUTION_TIMEOUT_MS = 10 分钟；SessionEnd 专用 1500ms',
            'hookInput 惰性一次性序列化，同批钩子共享一份字符串',
          ],
          source: 'hooks.ts:166-182, 2121-2462',
        },
        anchor: 'exec',
      },
      {
        id: 'cmd-hook',
        kind: 'mechanism',
        lane: 'exec',
        label: 'command 钩子',
        badge: '10min超时',
        loss: 1,
        hover: {
          what: '两条 spawn 路径分离：bash 整串交 shell 解析；pwsh 显式 argv、跳过用户 profile。',
          tradeoff: 'shell 解析灵活 ⇄ env 文件机制对 PowerShell 关闭（$env 语法 bash 无法解析）',
          numbers: [
            'stdin 单行 JSON；注入 CLAUDE_PROJECT_DIR、${CLAUDE_PLUGIN_ROOT} 模板替换',
            'CLAUDE_ENV_FILE 仅 bash 的 SessionStart/Setup/CwdChanged/FileChanged 开放',
            'Windows bash 下注入路径经 windowsPathToPosixPath 转成 /c/... 形式',
          ],
          source: 'hooks.ts:747, 794-811, 882-984',
        },
        anchor: 'exec',
      },
      {
        id: 'prompt-agent',
        kind: 'mechanism',
        lane: 'exec',
        label: 'LLM 钩子',
        badge: '50轮上限',
        loss: 3,
        hover: {
          what: 'prompt：单次小快模型调用强制返回 {ok, reason}；agent：主循环同款 query() 多轮验证。',
          why: 'agent 过滤工具防再派生子 agent，追加 StructuredOutput 工具作返回通道。',
          numbers: [
            'agent 上限 50 轮；权限强制 dontAsk，转录文件追加 Read 白名单',
            'prompt 直接构造 user message 不走 processUserInput——防递归触发 UserPromptSubmit',
            'agent 默认超时 60 秒；跑满 50 轮返回 cancelled 不展示错误',
          ],
          source: 'execPromptHook.ts:40-99；execAgentHook.ts:100-160, 236-268',
        },
        anchor: 'llm-http',
      },
      {
        id: 'http-hook',
        kind: 'mechanism',
        lane: 'exec',
        label: 'http 钩子',
        badge: '三层防护',
        loss: 2,
        hover: {
          what: '输入 JSON POST 到配置 URL：allowlist 检查 → env 插值 → DNS 层 SSRF 防护。',
          tradeoff: 'loopback 显式放行（本地策略服务器是主场景）⇄ 私网段任一落段即整体拒绝',
          numbers: [
            'header 插值仅白名单变量且与全局策略取交集，插值后剥 CR/LF/NUL 防注入',
            'ssrfGuardedLookup 在 DNS 解析函数内校验，消除先校验后解析的 rebinding 窗口',
            '封锁段含 169.254/16 云元数据、100.64/10 CGNAT（阿里云元数据在此段）',
            'maxRedirects: 0 禁重定向绕过；走代理时 guard 跳过防误杀内网代理',
          ],
          source: 'execHttpHook.ts:137-145, 201-217；ssrfGuard.ts:55-125, 206-283',
        },
        anchor: 'llm-http',
      },
      {
        id: 'callback',
        kind: 'mechanism',
        lane: 'exec',
        label: 'callback钩子',
        badge: '1.8µs',
        loss: 0,
        hover: {
          what: 'SDK 注册与内部钩子：进程内函数调用，不进 settings 文件，天然不参与去重。',
          numbers: [
            '全内部 callback 批次快速路径：跳过 span/progress 直接逐个 await',
            '单次 PostToolUse 命中从 6µs 降到 1.8µs',
          ],
          source: 'hooks.ts:2036-2067',
        },
        anchor: 'exec',
      },
      {
        id: 'protocol',
        kind: 'mechanism',
        lane: 'backflow',
        label: '输出协议',
        badge: '双通道',
        hover: {
          what: '退出码 2=blocking、stderr 发模型；stdout { 开头按 JSON schema 校验。',
          numbers: [
            'PreToolUse 可返回 updatedInput 改写入参；PostToolUse 可改写 MCP 工具结果',
            'decision:"block" 或 permissionDecision:"deny" 等价 block；continue:false 终结 turn',
            '其他非零退出码 = non_blocking_error，只展示给用户',
          ],
          source: 'hooks.ts:518-649, 2647-2668',
        },
        anchor: 'backflow',
      },
      {
        id: 'stop-gate',
        kind: 'decision',
        lane: 'backflow',
        label: '阻断还是继续？',
        hover: {
          what: 'blockingErrors 拼成 isMeta 消息回上下文，置 stopHookActive 后继续下一轮。',
          why: 'stopHookActive 传入下一轮 hook input，用户脚本据此决定何时停止再阻塞，防无限循环。',
          numbers: [
            'preventContinuation（continue:false）直接终结 turn',
            'hasAttemptedReactiveCompact 必须保留，否则 compact→block→compact 死循环',
            '最后一条是 API 错误时改跑 StopFailure——防 error→阻塞→重试死亡螺旋',
          ],
          source: 'query.ts:1260-1306；stopHooks.ts:257-323',
        },
        anchor: 'backflow',
      },
      {
        id: 'continue',
        kind: 'terminal',
        lane: 'backflow',
        label: '回到主循环',
        hover: {
          what: '所有结果统一收敛进 AggregatedHookResult 的字段，由主循环单点消费。',
        },
      },
    ],
    edges: [
      { from: 'events', to: 'gates', label: '每次触发', tone: 'main' },
      { from: 'snapshot', to: 'gates', label: '快照合并', tone: 'main' },
      { from: 'gates', to: 'matcher', label: '通过', tone: 'main', hover: '任一闸门不过：整批钩子跳过，主流程无感继续' },
      { from: 'matcher', to: 'if-cond', label: '命中', tone: 'main' },
      { from: 'if-cond', to: 'dedup', label: '二级过滤', tone: 'main' },
      { from: 'dedup', to: 'dispatch', label: '并行启动', tone: 'main', hover: '每个匹配钩子并行启动，各自带 createCombinedAbortSignal 叠加超时' },
      { from: 'dispatch', to: 'cmd-hook', label: 'command', tone: 'main' },
      { from: 'dispatch', to: 'prompt-agent', label: 'llm', tone: 'main' },
      { from: 'dispatch', to: 'http-hook', label: 'http', tone: 'main' },
      { from: 'dispatch', to: 'callback', label: 'callback', tone: 'main' },
      { from: 'cmd-hook', to: 'protocol', label: '退出码+JSON', tone: 'main' },
      { from: 'prompt-agent', to: 'protocol', label: 'ok判定', tone: 'main', hover: 'ok:false 转 blocking 结果，reason 作为 stopReason' },
      { from: 'http-hook', to: 'protocol', label: '响应体', tone: 'main', hover: '空 body 当空 JSON 对象；非 JSON body 直接判校验错误' },
      { from: 'callback', to: 'protocol', label: '返回值', tone: 'main' },
      { from: 'protocol', to: 'stop-gate', label: '聚合结果', tone: 'main' },
      { from: 'stop-gate', to: 'continue', label: 'block→继续', tone: 'fallback', hover: 'block 反馈拼回消息，主循环带 stopHookActive:true 进入下一轮 query' },
    ],
  },
  why: {
    problem:
      'Claude Code 要把整个生命周期的控制权开放给用户脚本，但钩子能跑 shell、调模型、发网络请求——开放面越大，破坏面越大。引擎要同时回答三个问题：27 个事件上挂什么（配置 schema 与快照）、匹配的钩子怎么跑（五种形态五种接入成本）、结果怎么安全回流主循环（统一聚合决策）。于是 5022 行里执行逻辑只占一半，另一半全是边界：trust 闸门、SSRF 段表、managed 策略、Windows 路径转换。',
    tradeoffs: [
      {
        choice: '协议分层：stdin JSON 输入 + 退出码/stdout JSON 双通道输出',
        gaveUp: '单一结构化协议',
        reason:
          'shell 脚本靠退出码和 stderr 就能表达阻断，结构化程序走 stdout JSON 拿 updatedInput/additionalContext 等精细能力，两类作者挂在同一事件上；代价是输出解析要同时维护退出码语义与 JSON schema 校验两条路径，校验失败还得在错误信息里附期望 schema 提示。',
      },
      {
        choice: '决策归一到 AggregatedHookResult',
        gaveUp: '各执行器各自上报结果',
        reason:
          '无论钩子返回 blockingError 还是 preventContinuation，最终都收敛为统一字段由主循环单点消费，Stop 的 block-continue 只有一个决策点；代价是同一种"失败"在三个执行器里语义被刻意拉平——prompt 降级 non_blocking_error、agent 静默 cancelled、http 判协议错误，排查时得按形态分别理解。',
      },
      {
        choice: '安全闸门集中在入口与快照层',
        gaveUp: '各钩子类型自行检查',
        reason:
          'trust 检查、disableAllHooks、CLAUDE_CODE_SIMPLE 三道短路放在 executeHooks 入口，managed 策略放在快照层，未来新增钩子自动获得同等保护；代价是边界逻辑反客为主——5022 行里一半是 Windows 路径转换、插件模板替换、去重命名空间与 SSRF 段表这类防御代码。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { id: 's1', title: '事件触发', note: '27 个生命周期事件之一', anchor: 'config' },
      { id: 's2', title: '闸门与快照', note: 'trust/disableAllHooks/策略过滤', anchor: 'config' },
      { id: 's3', title: '匹配去重', note: 'matcher 三级 + if 条件 + 来源去重', anchor: 'match' },
      { id: 's4', title: '并行执行', note: '五种形态分派，默认 10 分钟超时', anchor: 'exec' },
      { id: 's5', title: '结果回流', note: '退出码/JSON 聚合，Stop 可阻断继续', anchor: 'backflow' },
    ],
  },
  how: [
    {
      id: 'config',
      title: '事件目录与配置快照',
      explanation:
        'HOOK_EVENTS 常量枚举 27 个生命周期事件，从 PreToolUse 到 FileChanged；settings.json 的 hooks 字段是 {事件名: [{matcher, hooks}]} 的 partialRecord，钩子本身是以 type 为判别字段的 union——command/prompt/agent/http 四种可持久化，callback/function 仅运行期存在、不进 settings 文件。引擎不直接读 settings，而是读快照：启动时 captureHooksConfigSnapshot 固化一份，策略检查也在这一层完成——policySettings.disableAllHooks 为真返回空表，allowManagedHooksOnly 为真只留 managed 钩子；非 managed 来源设置 disableAllHooks 只能禁用非 managed 钩子，managed 钩子仍然执行。热更新走 updateHooksConfigSnapshot：先 resetSettingsCache 强制从磁盘重读再重建快照，因为用户外部编辑 settings.json 后立刻跑 /hooks 时，文件 watcher 的稳定性阈值可能还没到，不重置就会拿到旧配置。',
      code: {
        file: 'src/utils/hooks/hooksConfigSnapshot.ts',
        lines: [104, 112],
        snippet: `export function updateHooksConfigSnapshot(): void {
  // Reset the session cache to ensure we read fresh settings from disk.
  // Without this, the snapshot could use stale cached settings when the user
  // edits settings.json externally and then runs /hooks - the session cache
  // may not have been invalidated yet (e.g., if the file watcher's stability
  // threshold hasn't elapsed).
  resetSettingsCache()
  initialHooksConfig = getHooksFromAllowedSources()
}`,
      },
    },
    {
      id: 'match',
      title: '匹配：matcher、if 条件与去重',
      explanation:
        '每个事件有一个 matchQuery：PreToolUse/PostToolUse 用 tool_name，SessionStart 用 source，PreCompact 用 trigger，FileChanged 用 basename(file_path)。matchesPattern 对 matcher 做三级解释：空或 * 全匹配；纯字母数字加 | 视为精确名列表（如 Write|Edit）；其余按正则处理，并额外对 legacy 工具名再匹配一次，保证 ^Task$ 这类旧模式不破。if 字段是 matcher 之后的第二级过滤，直接复用权限规则语法——if: "Bash(git *)" 的 glob 语义与 settings 里 allow: ["Bash(git *)"] 完全同源，且只对 PreToolUse/PostToolUse/PostToolUseFailure/PermissionRequest 四个事件生效，其余事件不构造匹配器。匹配结果还按来源去重：key 为 pluginRoot/skillRoot + shell + command + if 条件，settings 钩子共享空前缀使同一命令在多级配置中只执行一次，而两个插件共享 ${CLAUDE_PLUGIN_ROOT}/hook.sh 模板不会互相吞掉；去重按类型分桶进行，全 callback/function 批次直接短路返回，省去 4 个 Map 的构建开销。',
      code: {
        file: 'src/utils/hooks.ts',
        lines: [1411, 1421],
        snippet: `  return ifCondition => {
    const parsed = permissionRuleValueFromString(ifCondition)
    if (normalizeLegacyToolName(parsed.toolName) !== toolName) {
      return false
    }
    if (!parsed.ruleContent) {
      return true
    }
    return patternMatcher ? patternMatcher(parsed.ruleContent) : false
  }
}`,
      },
    },
    {
      id: 'exec',
      title: '执行管线：闸门、并行与 command 钩子',
      explanation:
        'executeHooks 是所有事件的公共生成器，入口三道短路：managed 层 disableAllHooks 直接返回；CLAUDE_CODE_SIMPLE 为真时整个钩子系统关闭；trust 检查不过则全部钩子跳过——注释明确标注这是防 RCE 的集中检查点。之后对每个匹配的钩子并行启动，各自带 createCombinedAbortSignal 叠加的超时（默认 TOOL_HOOK_EXECUTION_TIMEOUT_MS = 10 分钟，SessionEnd 因在进程退出路径上执行而专用 1500ms），hookInput 的 JSON 序列化惰性一次性完成、同批共享。command 钩子是管线重心：bash 走 spawn(command, [], {shell}) 整串交给 shell 解析，PowerShell 走显式 argv、跳过用户 profile；输入协议是 stdin 单行 JSON，注入 CLAUDE_PROJECT_DIR、${CLAUDE_PLUGIN_ROOT} 模板替换等环境变量；CLAUDE_ENV_FILE 仅对 bash 的 SessionStart/Setup/CwdChanged/FileChanged 四个事件开放，钩子往该文件写 export，后续 BashTool 命令启动时注入。',
      code: {
        file: 'src/utils/hooks.ts',
        lines: [1978, 1999],
        snippet: `  if (shouldDisableAllHooksIncludingManaged()) {
    return
  }

  if (isEnvTruthy(process.env.CLAUDE_CODE_SIMPLE)) {
    return
  }

  const hookEvent = hookInput.hook_event_name
  const hookName = matchQuery ? \`\${hookEvent}:\${matchQuery}\` : hookEvent

  // Bind the prompt callback to this hook's name and tool input summary so the UI can display context
  const boundRequestPrompt = requestPrompt?.(hookName, toolInputSummary)

  // SECURITY: ALL hooks require workspace trust in interactive mode
  // This centralized check prevents RCE vulnerabilities for all current and future hooks
  if (shouldSkipHookDueToTrust()) {
    logForDebugging(
      \`Skipping \${hookName} hook execution - workspace trust not accepted\`,
    )
    return
  }`,
      },
    },
    {
      id: 'llm-http',
      title: 'LLM 与 http 钩子的安全边界',
      explanation:
        'prompt hook 是单次 LLM 调用：$ARGUMENTS 占位符替换为钩子输入 JSON，拼上对话历史后用 getSmallFastModel() 发 queryModelWithoutStreaming，通过 outputFormat: json_schema 强制返回 {ok, reason}；注意它直接构造 user message 而不走 processUserInput，否则会递归触发 UserPromptSubmit 钩子。agent hook 是完整的多轮子查询：调用主循环同款 query()，工具集过滤 ALL_AGENT_DISALLOWED_TOOLS 防止再派生子 agent，追加 StructuredOutput 工具作为返回通道，上限 50 轮，权限上强制 dontAsk 并向 alwaysAllow 追加转录文件的 Read 规则。http hook 三层防护依次生效：allowedHttpHookUrls 通配符 allowlist 不匹配直接拒绝；header 值里的 $VAR/${VAR} 只对白名单变量插值且与全局策略取交集，插值后剥掉 CR/LF/NUL 防注入；最后 ssrfGuardedLookup 在 DNS 解析函数内部校验——socket 连接的就是被验证过的 IP，消除"先校验后解析"的 DNS rebinding 窗口，loopback 显式放行因为本地策略服务器是主要场景。',
      code: {
        file: 'src/utils/hooks/ssrfGuard.ts',
        lines: [245, 256],
        snippet: `  dnsLookup(hostname, { all: true }, (err, addresses) => {
    if (err) {
      callback(err, '')
      return
    }

    for (const { address } of addresses) {
      if (isBlockedAddress(address)) {
        callback(ssrfError(hostname, address), '')
        return
      }
    }`,
      },
    },
    {
      id: 'backflow',
      title: '输出协议与 Stop 的 block-continue',
      explanation:
        '输出协议分两档：退出码 0 成功；退出码 2 是 blocking，stderr 作为反馈发给模型；其他非零码是 non_blocking_error 只展示给用户。stdout 若以 { 开头则按 hookJSONOutputSchema 校验：decision:"block" 或 hookSpecificOutput.permissionDecision:"deny" 等价于 block，continue:false 设置 preventContinuation，PreToolUse 可返回 updatedInput 改写工具入参。Stop 钩子结果由 handleStopHooks 聚合成 StopHookResult，主循环单点消费：preventContinuation 直接终结 turn；blockingErrors 则把错误文本作为 isMeta user message 拼回上下文，置 stopHookActive: true 后 continue 进入下一轮 query——这就是"Stop 钩子让 Claude 继续干活"的机制。stopHookActive 会传入下一轮的 hook input，用户脚本可据此决定何时停止再阻塞，防止无限循环；附近的护栏注释要求保留 hasAttemptedReactiveCompact，否则 compact 失败后 stop hook 阻塞会触发 compact→block→compact 的死循环。',
      code: {
        file: 'src/query.ts',
        lines: [1278, 1306],
        snippet: `      if (stopHookResult.preventContinuation) {
        return { reason: 'stop_hook_prevented' }
      }

      if (stopHookResult.blockingErrors.length > 0) {
        const next: State = {
          messages: [
            ...messagesForQuery,
            ...assistantMessages,
            ...stopHookResult.blockingErrors,
          ],
          toolUseContext,
          autoCompactTracking: tracking,
          maxOutputTokensRecoveryCount: 0,
          // Preserve the reactive compact guard — if compact already ran and
          // couldn't recover from prompt-too-long, retrying after a stop-hook
          // blocking error will produce the same result. Resetting to false
          // here caused an infinite loop: compact → still too long → error →
          // stop hook blocking → compact → … burning thousands of API calls.
          hasAttemptedReactiveCompact,
          maxOutputTokensOverride: undefined,
          pendingToolUseSummary: undefined,
          stopHookActive: true,
          turnCount,
          transition: { reason: 'stop_hook_blocking' },
        }
        state = next
        continue
      }`,
      },
    },
  ],
}

export default subsystem
