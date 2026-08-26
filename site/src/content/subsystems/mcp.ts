import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'mcp',
  title: 'MCP 客户端',
  tagline: '外部工具如何进来？连一次、授一次权、统一加 mcp__ 前缀',
  summary:
    '三种传输 + 本地回调 OAuth + mcp__server__tool 命名空间：把本地子进程、远程 HTTP 服务与 IDE 通道统一接进工具体系，再用 ToolSearch 延迟加载压住工具描述膨胀',
  articleRef: { index: 13, file: '13-mcp-client.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'config', title: '配置加载' },
      { id: 'connect', title: '建立连接' },
      { id: 'auth', title: '认证授权' },
      { id: 'tools', title: '工具接入' },
      { id: 'runtime', title: '运行期' },
    ],
    nodes: [
      {
        id: 'scope-merge',
        kind: 'stage',
        lane: 'config',
        label: '四作用域合并',
        badge: '企业排他',
        hover: {
          what: 'enterprise 配置存在时排他控制；否则按 plugin<user<project<local 顺序合并。',
          numbers: [
            'project 作用域从 CWD 向上收集沿途 .mcp.json，离 CWD 越近优先级越高',
            'project server 须用户批准（approved）才进连接池',
            'plugin 与手动配置重复时按内容签名去重，被压制项上报 /plugin UI',
          ],
          source: 'config.ts:1082-1096, 1164-1170, 1211-1238',
        },
      },
      {
        id: 'policy-filter',
        kind: 'decision',
        lane: 'config',
        label: '策略允许？',
        badge: 'deny优先',
        hover: {
          what: '企业策略按三种维度匹配：server 名精确、stdio command 数组、远程 URL 模式。',
          why: 'denylist 绝对优先于 allowlist。',
          source: 'config.ts:364-422',
        },
      },
      {
        id: 'disabled-term',
        kind: 'terminal',
        lane: 'config',
        label: '不连接',
        hover: {
          what: 'disabled server 在装配前分出，以 { type: \'disabled\' } 上报，不产生任何网络连接。',
          source: 'client.ts:2226-2255',
        },
      },
      {
        id: 'connect',
        kind: 'mechanism',
        lane: 'connect',
        label: 'memoize 连接',
        badge: '一次连接',
        hover: {
          what: 'connectToServer 被 memoize 包裹：同名 server 反复请求只建一次连。',
          numbers: [
            '连接是 Promise.race(connect, timeout)，超时主动 transport.close() 并抛带 server 名的错误',
            '握手后 instructions 超 2048 字符截断；UI 注册前 elicitation 默认处理器返回 cancel',
            'URL elicitation 捕获错误码 -32042 后重试上限 3 次——SDK 实例化成普通 McpError，只能比 error.code',
          ],
          source: 'client.ts:595, 1048-1077, 1161-1197, 2862-2892',
        },
        anchor: 'connect',
      },
      {
        id: 'transport',
        kind: 'decision',
        lane: 'connect',
        label: '哪种传输？',
        badge: '7类传输',
        hover: {
          what: '按 serverRef.type 分派传输：stdio/sse/http/ws/proxy/ide/进程内。',
          numbers: [
            'stdio spawn 子进程，stderr:pipe 防污染 UI，内容累计上限 64MB 供失败诊断',
            'SSE eventSource 必须用不带 60s 超时包装的 fetch，否则常驻事件流被杀',
            'Chrome/Computer Use 用 InProcessTransport 跑进程内，避免约 325MB 子进程',
            'ws 分支日志输出前把 authorization 头改写为 [REDACTED]',
          ],
          source: 'client.ts:643-647, 708-783, 909-957',
        },
      },
      {
        id: 'auth-needed',
        kind: 'decision',
        lane: 'auth',
        label: '401 需授权？',
        hover: {
          what: '远程 server 返回 401（UnauthorizedError）时，连接不失败，转成 needs-auth 状态。',
          numbers: ['写入 15 分钟的 auth 缓存'],
          source: 'client.ts:340-361, 257',
        },
      },
      {
        id: 'auth-pseudo',
        kind: 'mechanism',
        lane: 'auth',
        label: '认证伪工具',
        badge: '前缀替换',
        hover: {
          what: 'needs-auth 时真工具不在列表里，取而代之的是 mcp__<server>__authenticate 伪工具。',
          why: 'OAuth 回调完成后重连，按 mcp__<server>__ 前缀整体替换工具集——伪工具共享前缀被自动清掉。',
          source: 'McpAuthTool.ts:63, 126-166',
        },
      },
      {
        id: 'oauth-flow',
        kind: 'mechanism',
        lane: 'auth',
        label: 'OAuth 授权码',
        badge: 'PKCE',
        hover: {
          what: 'performMCPOAuthFlow：起本地回调服务器监听 /callback，校验 state 防 CSRF。',
          numbers: [
            '无浏览器环境（SSH/容器）：onWaitingForCallback 手动粘贴回调 URL 解析 code/state',
            'CIMD（SEP-991）：授权服务器支持时用 URL 当 client_id，跳过动态客户端注册',
            '403 insufficient_scope 时 tokens() 故意不返回 refresh token，迫使完整重新授权（RFC 6749 §6）',
            '错误信息经 xss() 消毒后才写进 HTML 响应；oauth.xaa 企业路径明确不做静默回退',
          ],
          source: 'auth.ts:847, 1054-1128, 1439-1471',
        },
        anchor: 'oauth',
      },
      {
        id: 'refresh-lock',
        kind: 'mechanism',
        lane: 'auth',
        label: 'token 刷新锁',
        badge: '跨进程',
        hover: {
          what: 'refreshAuthorization 用文件锁 mcp-refresh-<key>.lock 串行化刷新。',
          why: '多数授权服务器的 refresh token 是一次性的，多进程同时刷新会互相踢掉。',
          numbers: [
            '拿不到锁最多重试 MAX_LOCK_RETRIES 次，间隔 1-2 秒随机抖动',
            '拿锁后清 keychain 缓存重读：余量 >300 秒说明别进程刚刷过，直接复用',
            'XAA 静默刷新暂无跨进程锁，TODO(xaa-ga) 要求 GA 前镜像 lockfile 模式',
          ],
          source: 'auth.ts:2090-2159, 1743-1751',
        },
      },
      {
        id: 'namespace',
        kind: 'mechanism',
        lane: 'tools',
        label: 'mcp__前缀命名',
        badge: '互逆',
        hover: {
          what: '拼出 mcp__<server>__<tool> 全限定名，构造与解析互逆。',
          why: '权限校验始终用全限定名：针对内建工具的 deny 规则不会误伤同名 MCP 工具。',
          numbers: [
            'buildMcpToolName 与 mcpInfoFromString 互逆',
            '已知限制（注释明示）：server 名含 __ 时解析会错位',
          ],
          source: 'mcpStringUtils.ts:14-17, 50, 60-67',
        },
        anchor: 'namespace',
      },
      {
        id: 'tool-wrap',
        kind: 'mechanism',
        lane: 'tools',
        label: '注解映射包装',
        badge: 'hint映射',
        hover: {
          what: 'fetchToolsForClient 把 MCP 注解映射成 Tool 接口，带 LRU 缓存。',
          numbers: [
            'readOnlyHint 同时决定 isConcurrencySafe 与 isReadOnly；destructive/openWorld 一一对应',
            '_meta：anthropic/searchHint 空白折叠成单行；anthropic/alwaysLoad 绕过延迟加载',
            '描述超 2048 字符同样截断',
          ],
          source: 'client.ts:1743, 1776-1809',
        },
      },
      {
        id: 'deferred',
        kind: 'decision',
        lane: 'tools',
        label: '延迟加载？',
        badge: 'MCP全延迟',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '全部定义' }],
          after: [
            { kind: 'stub', size: 2, label: '仅名字' },
            { kind: 'drop', size: 8 },
          ],
        },
        hover: {
          what: 'isDeferredTool：MCP 工具默认全部 deferred，提示里只有名字、没有 schema。',
          why: '挂上几个大 server 后工具动辄上百个，全部展开 JSONSchema 会把系统提示撑爆。',
          tradeoff: '省系统提示 ⇄ 模型需要时多一轮 ToolSearch 检索',
          numbers: ['仅 alwaysLoad:true（_meta anthropic/alwaysLoad）豁免；ToolSearch 自身永不 deferred'],
          source: 'prompt.ts:62-71',
        },
        anchor: 'defer',
      },
      {
        id: 'tool-search',
        kind: 'mechanism',
        lane: 'runtime',
        label: '工具检索',
        badge: '+12/+6',
        hover: {
          what: '手写打分器：精确 part 命中 MCP 工具 +12、部分命中 +6、searchHint +4、描述词边界 +2。',
          numbers: [
            'select:A,B,C 按名直取——消化 subagent 和压缩后直接发裸工具名的场景',
            '+term 前缀为必选词，先过滤再打分',
            '结果不是文本，而是 tool_reference block，由 API 展开成真实工具定义',
            '无命中且仍有 server 连接中（pending）时附 pending_mcp_servers 提示稍后重试',
          ],
          source: 'ToolSearchTool.ts:266-291, 358-406, 448-469',
        },
        anchor: 'defer',
      },
      {
        id: 'result-transform',
        kind: 'mechanism',
        lane: 'runtime',
        label: '结果变换落盘',
        badge: '大输出',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '超大结果' }],
          after: [
            { kind: 'stub', size: 2, label: '路径' },
            { kind: 'drop', size: 8 },
          ],
        },
        hover: {
          what: 'transformMCPResult 归一三形态；超阈值文本落盘，只回读取指引。',
          tradeoff: '省上下文 ⇄ 模型要用时得重新 Read 回读',
          numbers: [
            '图片 base64 解码后压到 API 尺寸限制内；音频与非图片 blob 落盘只回文件路径',
            '含图片的超阈值结果退回截断——图片落盘会破坏压缩与可视性',
            'structuredContent 附 jq 风格类型签名：深度 2、每对象最多 10 键',
            '可用 ENABLE_MCP_LARGE_OUTPUT_FILES 环境变量关掉落盘路径',
          ],
          source: 'client.ts:2662-2697, 2490-2523, 2720-2799',
        },
        anchor: 'result',
      },
    ],
    edges: [
      { from: 'scope-merge', to: 'policy-filter', label: '逐个校验', tone: 'main' },
      { from: 'policy-filter', to: 'connect', label: '允许', tone: 'main' },
      { from: 'policy-filter', to: 'disabled-term', label: 'deny/禁用', tone: 'muted', hover: 'denylist 绝对优先于 allowlist；disabled server 不产生任何网络连接' },
      { from: 'connect', to: 'transport', label: '按type分派', tone: 'main' },
      { from: 'transport', to: 'auth-needed', label: '握手后', tone: 'main', hover: 'instructions 超 2048 截断；elicitation 默认处理器先返回 cancel 防挂住' },
      { from: 'auth-needed', to: 'auth-pseudo', label: '需授权', tone: 'main', hover: '真工具不在列表，换成 mcp__<server>__authenticate 伪工具' },
      { from: 'auth-needed', to: 'namespace', label: '已通过', tone: 'main' },
      { from: 'auth-pseudo', to: 'oauth-flow', label: '调用即授权', tone: 'main', hover: '以 skipBrowserOpen 启动授权流，授权 URL 作为工具结果转达用户' },
      { from: 'oauth-flow', to: 'tool-wrap', label: '重连替换', tone: 'main', hover: '回调完成后 reconnect，按前缀整体替换工具集，伪工具自动清掉' },
      { from: 'oauth-flow', to: 'refresh-lock', label: '刷新互斥', tone: 'muted', hover: 'refresh token 一次性：跨进程文件锁串行化，余量 >300s 直接复用' },
      { from: 'namespace', to: 'tool-wrap', label: '全限定名', tone: 'main' },
      { from: 'tool-wrap', to: 'deferred', label: '注解映射', tone: 'main' },
      { from: 'deferred', to: 'tool-search', label: 'deferred', tone: 'main', hover: '提示里只有名字没有 schema，模型需要时调 ToolSearch 取回完整定义' },
      { from: 'deferred', to: 'result-transform', label: '直接加载', tone: 'main' },
      { from: 'tool-search', to: 'result-transform', label: '取回schema', tone: 'main', hover: 'tool_reference block 由 API 展开成真实工具定义后调用' },
    ],
  },
  why: {
    problem:
      'MCP server 形态各异——本地子进程、远程 SSE/HTTP、WebSocket、IDE 内嵌通道——认证各自为政，而挂上几个大 server 后工具动辄上百个，全部展开 schema 会把系统提示撑爆。客户端一侧要把连接、鉴权、命名、结果形态全部归一，还要处理两个硬约束：多数授权服务器的 refresh token 是一次性的，多进程同时刷新会互相踢掉；远程 server 返回 401 时连接不能简单失败，得挂起成 needs-auth 等用户授权。',
    tradeoffs: [
      {
        choice: 'memoize 连接 + 透明重连',
        gaveUp: '每次调用新建连接',
        reason:
          'connectToServer 被 memoize 包裹，同名 server 只连一次；运行期所有调用前过 ensureConnectedClient，健康时 memoize 命中零开销，onclose 清缓存后透明重连。代价是缓存失效必须配对清理：clearServerCache 要同时删 memoize 条目和 tools/resources/commands 三个 LRU，否则重连后拿到的还是旧工具列表。',
      },
      {
        choice: 'MCP 工具默认 deferred + ToolSearch 检索',
        gaveUp: '全部 schema 进系统提示',
        reason:
          '上百个工具展开 JSONSchema 会撑爆系统提示，deferred 工具只留名字，模型需要时调 ToolSearch——手写打分器（精确 part 命中 MCP +12、部分 +6、searchHint +4、描述 +2），结果以 tool_reference block 由 API 展开。代价是模型多一轮检索往返，alwaysLoad 只能逐个工具豁免。',
      },
      {
        choice: '跨进程文件锁串行化 token 刷新',
        gaveUp: '各进程各自刷新',
        reason:
          '多数授权服务器的 refresh token 一次性，多进程同时刷新会互相踢掉；mcp-refresh-<serverKey>.lock 加锁后先重读存储，余量超 300 秒直接复用别进程刚刷的 token，不再发请求。代价是拿不到锁要随机抖动重试，且 XAA 静默刷新目前只有进程内去重（TODO(xaa-ga) 待镜像 lockfile 模式）。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { title: '四作用域配置', note: '企业排他；plugin<user<project<local', anchor: 'connect' },
      { title: 'memoize 连接', note: '同名 server 只连一次', anchor: 'connect' },
      { title: 'OAuth 授权', note: '本地回调+PKCE+文件锁刷新', anchor: 'oauth' },
      { title: 'mcp__ 命名空间', note: '注解映射成 Tool 接口', anchor: 'namespace' },
      { title: '延迟加载检索', note: 'ToolSearch 按需取 schema', anchor: 'defer' },
    ],
  },
  how: [
    {
      id: 'connect',
      title: '连接层：一个 memoize 的 connectToServer',
      explanation:
        '所有连接的入口是 connectToServer，被 memoize 包裹，同名 server 只建一次连。主体按 serverRef.type 分派传输：stdio spawn 子进程（stderr:pipe 防污染 UI）；sse/http 的 fetch 双层包装——内层捕获 403 做 scope 升级、外层 60 秒超时，但 SSE eventSource 必须用不带超时的 fetch，否则常驻事件流被杀；Chrome/Computer Use 用 InProcessTransport 跑进程内，避免约 325MB 子进程。连接超时走 Promise.race 主动 close。',
      code: {
        file: 'src/services/mcp/client.ts',
        lines: [950, 958],
        snippet: `        transport = new StdioClientTransport({
          command: finalCommand,
          args: finalArgs,
          env: {
            ...subprocessEnv(),
            ...serverRef.env,
          } as Record<string, string>,
          stderr: 'pipe', // prevents error output from the MCP server from printing to the UI
        })`,
      },
    },
    {
      id: 'oauth',
      title: 'OAuth：本地回调服务器 + PKCE + 跨进程锁',
      explanation:
        '远程 401 时连接转成 needs-auth（15 分钟缓存），主体是 performMCPOAuthFlow：起本地回调服务器，校验 state 防 CSRF；无浏览器环境可手动粘贴回调 URL。ClaudeAuthProvider 注册为公开客户端，支持 CIMD 用 URL 当 client_id 跳过动态注册。markStepUpPending 处理 RFC 6749 §6 硬约束：refresh token 不能提升 scope，403 时故意不返回 refresh token 迫使重新授权。刷新用 mcp-refresh-<key>.lock 文件锁跨进程串行化。',
      code: {
        file: 'src/services/mcp/auth.ts',
        lines: [1460, 1469],
        snippet: `  /**
   * Called by the fetch wrapper when a 403 insufficient_scope response is
   * detected. Setting this causes tokens() to omit refresh_token, forcing
   * the SDK's authInternal to skip its (useless) refresh path and fall through
   * to startAuthorization → redirectToAuthorization → step-up persistence.
   * RFC 6749 §6 forbids scope elevation via refresh, so refreshing would just
   * return the same-scoped token and the retry would 403 again.
   */
  markStepUpPending(scope: string): void {
    this._pendingStepUpScope = scope`,
      },
    },
    {
      id: 'namespace',
      title: 'mcp__ 命名空间与 MCPTool 包装',
      explanation:
        'MCP 工具以 mcp__<server>__<tool> 前缀进入命名空间，buildMcpToolName 与 mcpInfoFromString 互逆；已知限制：server 名含 __ 时解析错位。权限校验始终用全限定名，deny 内建规则不误伤同名 MCP 工具。实例化在 fetchToolsForClient（memoizeWithLRU）：Unicode 消毒后把注解映射到 Tool 接口，readOnlyHint 同时决定 isConcurrencySafe 与 isReadOnly，anthropic/alwaysLoad 可绕过延迟加载。',
      code: {
        file: 'src/services/mcp/mcpStringUtils.ts',
        lines: [50, 67],
        snippet: `export function buildMcpToolName(serverName: string, toolName: string): string {
  return \`\${getMcpPrefix(serverName)}\${normalizeNameForMCP(toolName)}\`
}

/**
 * Returns the name to use for permission rule matching.
 * For MCP tools, uses the fully qualified mcp__server__tool name so that
 * deny rules targeting builtins (e.g., "Write") don't match unprefixed MCP
 * replacements that share the same display name. Falls back to \`tool.name\`.
 */
export function getToolNameForPermissionCheck(tool: {
  name: string
  mcpInfo?: { serverName: string; toolName: string }
}): string {
  return tool.mcpInfo
    ? buildMcpToolName(tool.mcpInfo.serverName, tool.mcpInfo.toolName)
    : tool.name
}`,
      },
    },
    {
      id: 'defer',
      title: 'ToolSearch：工具定义的延迟加载',
      explanation:
        '挂上几个大 server 后工具动辄上百个，全部展开 JSONSchema 会撑爆系统提示。isDeferredTool 让 MCP 工具默认全部 deferred——提示里只有名字，模型需要时调 ToolSearch 取回定义；仅 alwaysLoad:true 豁免，ToolSearch 自身永不 deferred。检索两式：select:A,B,C 按名直取；关键词搜索是手写打分器，精确 part 命中 MCP +12、部分 +6、searchHint +4、描述 +2。结果不是文本而是 tool_reference block，由 API 展开。',
      code: {
        file: 'src/tools/ToolSearchTool/prompt.ts',
        lines: [62, 71],
        snippet: `export function isDeferredTool(tool: Tool): boolean {
  // Explicit opt-out via _meta['anthropic/alwaysLoad'] — tool appears in the
  // initial prompt with full schema. Checked first so MCP tools can opt out.
  if (tool.alwaysLoad === true) return false

  // MCP tools are always deferred (workflow-specific)
  if (tool.isMcp === true) return true

  // Never defer ToolSearch itself — the model needs it to load everything else
  if (tool.name === TOOL_SEARCH_TOOL_NAME) return false`,
      },
    },
    {
      id: 'result',
      title: 'Rich output：结果变换与大输出落盘',
      explanation:
        'MCP 结果经 transformMCPResult 归一成三形态：toolResult 字符串、structuredContent（附 jq 风格类型签名，深度 2、每对象 ≤10 键）、content 数组逐项变换。图片压到 API 尺寸内；音频与非图片 blob 落盘只回路径。超大文本走 processMCPResult：含图片退回截断（落盘会破坏压缩与可视性），否则以 mcp-<server>-<tool>-<timestamp> 为 ID 调 persistToolResult 存盘，返回读取指引加格式描述；ENABLE_MCP_LARGE_OUTPUT_FILES 可关掉。',
    },
  ],
}

export default subsystem
