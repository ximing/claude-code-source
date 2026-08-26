import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'sandbox',
  title: '沙箱与出口代理',
  tagline: '模型生成的命令危险，怎么关住？本地沙箱+容器代理双闸门',
  summary:
    '两套独立隔离机制：本地用 OS 沙箱（seatbelt/bubblewrap）包裹每条 Bash 命令；CCR 容器把 HTTPS 出口收敛到 CONNECT→WebSocket 中继，由服务端 MITM 注入组织凭据',
  articleRef: { index: 12, file: '12-sandbox-and-egress-proxy.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'cfg', title: '配置转换' },
      { id: 'verdict', title: '逐条裁决' },
      { id: 'exec', title: '沙箱执行' },
      { id: 'boot', title: '容器启动' },
      { id: 'tunnel', title: '出口隧道' },
    ],
    nodes: [
      {
        id: 'convert',
        kind: 'mechanism',
        lane: 'cfg',
        label: '配置翻译',
        bars: {
          before: [{ kind: 'keep', size: 10, label: '全来源域名' }],
          after: [
            { kind: 'keep', size: 6, label: '托管' },
            { kind: 'drop', size: 4, label: '用户级' },
          ],
        },
        hover: {
          what: '把 settings/permissions 翻译成 SandboxRuntimeConfig：域名与读写规则。',
          why: 'allowManagedDomainsOnly 只收紧放行面，deny 规则仍从所有来源生效。',
          numbers: [
            '路径两套语义：权限规则 /foo 相对 settings 目录，sandbox.filesystem 里的是绝对路径（#30067）',
            'Edit allow→allowWrite；Edit/Read deny→denyWrite/denyRead',
          ],
          source: 'sandbox-adapter.ts:172, 182-327',
        },
        anchor: 'adapter',
      },
      {
        id: 'escape-guard',
        kind: 'mechanism',
        lane: 'cfg',
        label: '逃逸防护',
        badge: '3类文件',
        bars: {
          before: [{ kind: 'keep', size: 10, label: '全部可写' }],
          after: [
            { kind: 'keep', size: 7, label: '工作区' },
            { kind: 'drop', size: 3, label: '配置技能' },
          ],
        },
        hover: {
          what: 'denyWrite 掉 settings.json、托管 drop-in、.claude/skills，防改写沙箱决策。',
          why: 'skills 自动发现、自动加载、有完整 Claude 能力，需同等 OS 级保护。',
          numbers: [
            'bare git 逃逸：种 HEAD+objects+refs 加 core.fsmonitor 配置，等未沙箱 git 命令踩中',
            '已存在→denyWrite 只读绑定；不存在→记入 scrubPaths，命令后 rmSync 清掉，不留 0 字节 HEAD 桩',
          ],
          source: 'sandbox-adapter.ts:230-280, 404-414',
        },
        anchor: 'adapter',
      },
      {
        id: 'four-gate',
        kind: 'decision',
        lane: 'verdict',
        label: '四层裁决',
        hover: {
          what: '未启用/模型禁用且策略允许/无 command/命中排除 → false。',
          why: 'BashTool 与 PowerShellTool 共用同一裁决；Windows 原生直接 false。',
          numbers: [
            'allowManagedDomainsOnly 生效时，sandboxAskCallback 对网络放行询问直接拒绝',
          ],
          source: 'shouldUseSandbox.ts:130-153；sandbox-adapter.ts:743-755',
        },
        anchor: 'verdict',
      },
      {
        id: 'excluded-match',
        kind: 'mechanism',
        lane: 'verdict',
        label: '排除匹配',
        badge: '不动点',
        hover: {
          what: '切子命令后不动点剥环境变量与安全包装，再按 prefix/exact/wildcard 匹配。',
          why: '文件头 NOTE：这是便利特性而非安全边界，能绕过不算安全漏洞。',
          numbers: [
            '防 bazel run x && curl evil.com 因子命令命中排除而整体逃出沙箱',
            'ant 用户叠加 GrowthBook 动态下发的 tengu_sandbox_disabled_commands 禁用表',
          ],
          source: 'shouldUseSandbox.ts:18-20, 60-124',
        },
        anchor: 'verdict',
      },
      {
        id: 'wrap',
        kind: 'mechanism',
        lane: 'exec',
        label: 'OS沙箱包裹',
        badge: 'OS级隔离',
        hover: {
          what: 'macOS seatbelt / Linux bubblewrap 包裹命令；WSL1 排除，Windows 直接跳过。',
          numbers: [
            '启用四道闸门：平台支持、依赖检查、enabledPlatforms 企业限制、sandbox.enabled',
            'Linux bubblewrap 不支持 glob，逐条警告哪些权限规则不会完整生效',
          ],
          source: 'sandbox-adapter.ts:532-547, 597-642',
        },
        anchor: 'lifecycle',
      },
      {
        id: 'fail-open-local',
        kind: 'mechanism',
        lane: 'exec',
        label: '沙箱降级',
        badge: '可改硬门',
        loss: 1,
        hover: {
          what: '初始化失败只记日志不抛错，命令退回非沙箱执行。',
          tradeoff: '可用性优先 ⇄ 安全姿态静默降级',
          numbers: [
            'failIfUnavailable 可改硬门：沙箱不可用即报错退出，面向托管部署',
            'getSandboxUnavailableReason 让显式开启却跑不起来时能看到原因（#34044）',
          ],
          source: 'sandbox-adapter.ts:782-788；sandboxTypes.ts:95-103',
        },
        anchor: 'lifecycle',
      },
      {
        id: 'token',
        kind: 'stage',
        lane: 'boot',
        label: '读令牌反调试',
        badge: '反调试',
        hover: {
          what: '读 /run/ccr/session_token；prctl 反调试挡同 UID ptrace。',
          why: '防提示词注入后模型执行 gdb -p $PPID，从堆里刮出 session token。',
          numbers: ['Bun FFI 直调 libc，仅 Linux 生效，其他平台静默跳过'],
          source: 'upstreamproxy.ts:220-237',
        },
        anchor: 'proxy-boot',
      },
      {
        id: 'ca',
        kind: 'stage',
        lane: 'boot',
        label: 'CA拼接',
        badge: '5秒超时',
        hover: {
          what: '下载代理 CA 与系统 bundle 拼接，写到 ~/.ccr/ca-bundle.crt。',
          why: 'MITM 的前提：让 curl/gh/python 信任代理签发的证书。',
          numbers: ['5 秒超时：Bun fetch 无默认超时，挂死端点会卡住 CLI 启动'],
          source: 'upstreamproxy.ts:254-277',
        },
        anchor: 'proxy-boot',
      },
      {
        id: 'relay-up',
        kind: 'stage',
        lane: 'boot',
        label: '中继监听',
        badge: '后删令牌',
        hover: {
          what: '中继确认监听成功后才 unlink 令牌文件。',
          why: 'CA 下载或 listen 失败时，supervisor 重启还能用磁盘令牌重试。',
          numbers: ['中继起来后令牌只存在于堆内存'],
          source: 'upstreamproxy.ts:138-144',
        },
        anchor: 'proxy-boot',
      },
      {
        id: 'env',
        kind: 'mechanism',
        lane: 'boot',
        label: '环境注入',
        badge: '8变量',
        hover: {
          what: 'HTTPS_PROXY 指向 127.0.0.1:<port>，四个 CA 变量覆盖 Node/Python/curl。',
          why: '只设 HTTPS 不设 HTTP：relay 只处理 CONNECT，纯 HTTP 走代理吃 405。',
          numbers: [
            '子 CLI 无法重建 relay（令牌已删）：继承父进程 8 个代理变量透传下游',
            'NO_PROXY 覆盖 loopback/RFC1918/IMDS 与 Anthropic API、GitHub、包注册表',
          ],
          source: 'upstreamproxy.ts:155-198, 37-63',
        },
        anchor: 'proxy-boot',
      },
      {
        id: 'fail-open-proxy',
        kind: 'mechanism',
        lane: 'boot',
        label: '代理降级',
        badge: 'warn+禁用',
        loss: 1,
        hover: {
          what: '启动六步任何一步失败，只 warn + 禁用代理，绝不影响会话。',
          tradeoff: '坏代理不毁掉能工作的会话 ⇄ 降级需观测渠道',
          numbers: [
            '闸门：CLAUDE_CODE_REMOTE + CCR_UPSTREAM_PROXY_ENABLED 双环境变量',
            '后者由服务端评估 GrowthBook 注入——新容器客户端 GB 缓存永远是默认值',
          ],
          source: 'upstreamproxy.ts:16-17, 85-94',
        },
        anchor: 'proxy-boot',
      },
      {
        id: 'connect',
        kind: 'stage',
        lane: 'tunnel',
        label: 'CONNECT解析',
        badge: '8KB上限',
        hover: {
          what: 'Phase 1 累积到 \\r\\n\\r\\n 解析 CONNECT 头；超 8192 字节没见到结束符回 400。',
          numbers: [
            '非 CONNECT 方法回 405',
            'Phase 2：WS 未 OPEN 前字节入 pending 缓冲，onopen 统一 flush',
          ],
          source: 'relay.ts:306-341',
        },
        anchor: 'relay',
      },
      {
        id: 'ws-tunnel',
        kind: 'mechanism',
        lane: 'tunnel',
        label: 'WS隧道',
        badge: '512KB块',
        hover: {
          what: '字节流手工编码 protobuf，经 WebSocket 隧道转发到 CCR 服务端。',
          why: 'GKE L7 只有路径前缀路由、没有 connect_matcher，用不了裸 CONNECT。',
          numbers: [
            '每 30 秒空 chunk keepalive，对齐 sidecar 50 秒空闲超时',
            '出站按 512KB 分块，对齐 Envoy 每请求缓冲上限',
            '隧道已 established 后 WS 出错不写明文 502（会污染客户端 TLS 流），直接断连',
          ],
          source: 'relay.ts:11-13, 49-81, 410-420',
        },
        anchor: 'relay',
      },
      {
        id: 'mitm',
        kind: 'terminal',
        lane: 'tunnel',
        label: '服务端MITM',
        badge: '注入凭据',
        hover: {
          what: '服务端终结隧道、MITM TLS、注入组织凭据（如 DD-API-KEY）再转发上游。',
          why: 'Anthropic API 必须绕开：伪造 CA 会破坏 Python httpx/certifi 的信任。',
          source: 'relay.ts:2-9；upstreamproxy.ts:37-63',
        },
      },
    ],
    edges: [
      { from: 'convert', to: 'escape-guard', label: '内嵌', tone: 'muted', hover: '防逃逸清单在同一次转换里追加进 denyWrite' },
      { from: 'convert', to: 'four-gate', label: '配置就绪', tone: 'main' },
      { from: 'four-gate', to: 'excluded-match', label: '第4层查询', tone: 'muted', hover: '命中即不沙箱：便利特性，安全边界在权限提问层' },
      { from: 'four-gate', to: 'wrap', label: '通过', tone: 'main' },
      { from: 'wrap', to: 'fail-open-local', label: '初始化失败', tone: 'fallback', hover: '只记日志退回非沙箱执行；failIfUnavailable 可改硬门' },
      { from: 'token', to: 'ca', label: '装CA', tone: 'main' },
      { from: 'ca', to: 'relay-up', label: '起中继', tone: 'main' },
      { from: 'relay-up', to: 'env', label: '令牌入堆', tone: 'main', hover: 'unlink 放在监听确认后：失败可重试，起来后令牌只在堆内存' },
      { from: 'env', to: 'connect', label: 'CONNECT', tone: 'main' },
      { from: 'connect', to: 'ws-tunnel', label: '带凭据', tone: 'main', hover: 'WS upgrade 带 Bearer；隧道内首 chunk 带 Proxy-Authorization 与目标 host:port' },
      { from: 'ws-tunnel', to: 'mitm', label: '转发上游', tone: 'main' },
      { from: 'token', to: 'fail-open-proxy', label: '任一步失败', tone: 'fallback', hover: 'warn + 禁用代理，绝不让坏代理毁掉本来能工作的会话' },
      { from: 'fail-open-local', to: 'fail-open-proxy', label: '同一取舍', tone: 'muted', hover: '隔离是增强控制，自身故障不应成为可用性故障源' },
    ],
  },
  why: {
    problem:
      '模型生成的命令可能伤害宿主机，容器里的命令也可能绕过组织审计与凭据管控——两种威胁需要两套独立隔离：本地把 Bash 命令包进 OS 级沙箱（macOS seatbelt / Linux bubblewrap），由适配层把 settings 翻译成运行时配置；CCR 容器出站被网关封死，HTTPS 流量必须经本地 CONNECT→WebSocket 中继，由服务端 MITM 并注入组织凭据。两者共同的难题是：隔离层自身失败时怎么办，以及默认严格姿态的每次松动如何显式授权。',
    tradeoffs: [
      {
        choice: '两套隔离都 fail open',
        gaveUp: '隔离失败即拒绝执行',
        reason:
          '隔离层是增强控制、不是业务功能本身，自身故障不应成为可用性故障源：沙箱初始化失败只记日志退回非沙箱执行，代理六步任一失败只 warn 禁用。代价是安全姿态静默降级，所以两边都配观测手段——启动警告、/sandbox 依赖面板、代理禁用状态；要硬门须显式配置 failIfUnavailable。',
      },
      {
        choice: 'excludedCommands 只做便利特性',
        gaveUp: '把排除清单当安全边界',
        reason:
          '文件头 NOTE 写明：能绕过 excludedCommands 不算安全漏洞，真正的安全边界是会向用户提问的沙箱权限系统。于是匹配只做鲁棒工程（子命令切分 + 不动点剥包装）而非完整 bash 解析；allowManagedDomainsOnly 生效时另有 sandboxAskCallback 在回调层直接拒绝网络放行，覆盖 REPL 与 print/SDK 两条路径。',
      },
      {
        choice: 'bare git 不存在文件事后清理',
        gaveUp: '提前 denyWrite 所有危险路径',
        reason:
          'sandbox-runtime 会对 denyWrite 的不存在路径挂载 /dev/null，留下 0 字节 HEAD 桩并搞坏沙箱内 git log HEAD；所以已存在的文件只读绑定，不存在的记入 bareGitRepoScrubPaths、命令结束后 rmSync 清掉——在未沙箱 git 运行前抹掉攻击者种下的 HEAD + objects/ + refs/。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { title: '翻译配置', note: 'settings→运行时配置', anchor: 'adapter' },
      { title: '逐条裁决', note: '四层判定+排除匹配', anchor: 'verdict' },
      { title: '沙箱执行', note: 'seatbelt/bwrap 包裹', anchor: 'lifecycle' },
      { title: '容器启动', note: '令牌/反调试/CA/中继', anchor: 'proxy-boot' },
      { title: '出口隧道', note: 'CONNECT→WS→MITM', anchor: 'relay' },
    ],
  },
  how: [
    {
      id: 'adapter',
      title: 'settings 到 SandboxRuntimeConfig 的翻译与逃逸防护',
      explanation:
        'convertToSandboxRuntimeConfig 把 settings/permissions 翻译成 sandbox-runtime 配置：网络侧从 allowedDomains 与 WebFetch(domain:...) 提取域名，allowManagedDomainsOnly 置真只认托管来源——收紧只针对放行面，deny 仍全来源生效；文件系统侧 Edit allow→allowWrite、Edit/Read deny→denyWrite/denyRead，默认含 "."、临时目录，另加 worktree 主仓库与 --add-dir。路径两套语义（#30067）：权限规则的 /foo 相对 settings 目录，sandbox.filesystem 的是绝对路径。同次转换内嵌逃逸防护：settings.json、托管 drop-in、.claude/skills 全 denyWrite（skills 自动加载、runtime 危险目录表未覆盖，适配层补上）。bare git 逃逸分情况：已存在→只读绑定，不存在→记入 scrubPaths 事后 rmSync，提前 denyWrite 会挂 /dev/null 留 0 字节 HEAD 桩。',
      code: {
        file: 'src/utils/sandbox/sandbox-adapter.ts',
        lines: [247, 280],
        snippet: `  // Block writes to .claude/skills in both original and current working directories.
  // The sandbox-runtime's getDangerousDirectories() protects .claude/commands and
  // .claude/agents but not .claude/skills. Skills have the same privilege level
  // (auto-discovered, auto-loaded, full Claude capabilities) so they need the
  // same OS-level sandbox protection.
  denyWrite.push(resolve(originalCwd, '.claude', 'skills'))
  if (cwd !== originalCwd) {
    denyWrite.push(resolve(cwd, '.claude', 'skills'))
  }

  // SECURITY: Git's is_git_directory() treats cwd as a bare repo if it has
  // HEAD + objects/ + refs/. An attacker planting these (plus a config with
  // core.fsmonitor) escapes the sandbox when Claude's unsandboxed git runs.
  //
  // Unconditionally denying these paths makes sandbox-runtime mount
  // /dev/null at non-existent ones, which (a) leaves a 0-byte HEAD stub on
  // the host and (b) breaks \`git log HEAD\` inside bwrap ("ambiguous argument").
  // So: if a file exists, denyWrite (ro-bind in place, no stub). If not, scrub
  // it post-command in scrubBareGitRepoFiles() — planted files are gone before
  // unsandboxed git runs; inside the command, git is itself sandboxed.
  bareGitRepoScrubPaths.length = 0
  const bareGitRepoFiles = ['HEAD', 'objects', 'refs', 'hooks', 'config']
  for (const dir of cwd === originalCwd ? [originalCwd] : [originalCwd, cwd]) {
    for (const gitFile of bareGitRepoFiles) {
      const p = resolve(dir, gitFile)
      try {
        // eslint-disable-next-line custom-rules/no-sync-fs -- refreshConfig() must be sync
        statSync(p)
        denyWrite.push(p)
      } catch {
        bareGitRepoScrubPaths.push(p)
      }
    }
  }`,
      },
    },
    {
      id: 'verdict',
      title: '每条命令的四层裁决与排除匹配',
      explanation:
        'shouldUseSandbox 在每条 Bash 命令执行前裁决，BashTool 与 PowerShellTool 共用（Windows 原生直接 false，不在支持平台内）。逻辑四层：沙箱未启用→false；模型传 dangerouslyDisableSandbox 且策略允许→false；无 command→false；命中 excludedCommands→false。体量大头在 containsExcludedCommand：先把复合命令按 &&/; 切成子命令分别检查，防 bazel run x && curl evil.com 因子命令命中而整体逃出；再不动点迭代剥前导环境变量与安全包装，使 timeout 300 FOO=bar bazel run 也能匹配 bazel:*；最后按 prefix/exact/wildcard 三种规则匹配。文件头 NOTE 写明它是便利特性而非安全边界；ant 用户另叠加 GrowthBook 下发的 tengu_sandbox_disabled_commands 禁用表。',
      code: {
        file: 'src/tools/BashTool/shouldUseSandbox.ts',
        lines: [130, 153],
        snippet: `export function shouldUseSandbox(input: Partial<SandboxInput>): boolean {
  if (!SandboxManager.isSandboxingEnabled()) {
    return false
  }

  // Don't sandbox if explicitly overridden AND unsandboxed commands are allowed by policy
  if (
    input.dangerouslyDisableSandbox &&
    SandboxManager.areUnsandboxedCommandsAllowed()
  ) {
    return false
  }

  if (!input.command) {
    return false
  }

  // Don't sandbox if the command contains user-configured excluded commands
  if (containsExcludedCommand(input.command)) {
    return false
  }

  return true
}`,
      },
    },
    {
      id: 'lifecycle',
      title: '启用判定、初始化竞态与失败降级',
      explanation:
        'isSandboxingEnabled 串四道闸门：平台支持（macOS/Linux/WSL2，排除 WSL1）、依赖检查、未文档化的 enabledPlatforms 企业限制（注释记载来历：NVIDIA 想只在 macOS 开 autoAllowBashIfSandboxed）、sandbox.enabled 设置项。initialize 的 initializationPromise 在任何 await 之前同步创建，防 wrapWithSandbox 抢在赋值前调用的竞态；成功后订阅 settings 变更热更新，权限变更另有同步的 refreshConfig 立即重建——注释强调必须同步，否则排队中的请求会带旧配置漏过去。失败路径只记日志不抛错、退回非沙箱执行；要硬门须显式 failIfUnavailable。getSandboxUnavailableReason 修 #34044：显式开了沙箱却依赖缺失时不再静默退回，启动时给出具体原因。',
      code: {
        file: 'src/utils/sandbox/sandbox-adapter.ts',
        lines: [794, 803],
        snippet: `/**
 * Refresh sandbox config from current settings immediately
 * Call this after updating permissions to avoid race conditions
 */
function refreshConfig(): void {
  if (!isSandboxingEnabled()) return
  const settings = getSettings_DEPRECATED()
  const newConfig = convertToSandboxRuntimeConfig(settings)
  BaseSandboxManager.updateConfig(newConfig)
}`,
      },
    },
    {
      id: 'proxy-boot',
      title: '容器代理六步启动与令牌生命周期',
      explanation:
        'upstreamproxy.ts 文件头列出六步启动序列：读 /run/ccr/session_token → prctl(PR_SET_DUMPABLE,0) 反调试 → 下载代理 CA 与系统 bundle 拼接 → 起 CONNECT→WebSocket 中继 → 中继确认后 unlink 令牌 → 暴露 HTTPS_PROXY/SSL_CERT_FILE，每步 fail open。启用过两道环境变量闸门，CCR_UPSTREAM_PROXY_ENABLED 由服务端评估 GrowthBook 注入——新容器客户端 GB 缓存永远是默认值。反调试用 Bun FFI 直调 libc，挡同 UID 进程 ptrace 堆内存刮令牌；unlink 特意放在监听确认后，失败时 supervisor 重启可用磁盘令牌重试。CA 下载 5 秒超时（Bun fetch 无默认超时）；getUpstreamProxyEnv 注入 HTTPS_PROXY 与四个 CA 变量覆盖 Node/Python/curl，只设 HTTPS——纯 HTTP 走代理只会吃 405。',
      code: {
        file: 'src/upstreamproxy/upstreamproxy.ts',
        lines: [1, 20],
        snippet: `/**
 * CCR upstreamproxy — container-side wiring.
 *
 * When running inside a CCR session container with upstreamproxy configured,
 * this module:
 *   1. Reads the session token from /run/ccr/session_token
 *   2. Sets prctl(PR_SET_DUMPABLE, 0) to block same-UID ptrace of the heap
 *   3. Downloads the upstreamproxy CA cert and concatenates it with the
 *      system bundle so curl/gh/python trust the MITM proxy
 *   4. Starts a local CONNECT→WebSocket relay (see relay.ts)
 *   5. Unlinks the token file (token stays heap-only; file is gone before
 *      the agent loop can see it, but only after the relay is confirmed up
 *      so a supervisor restart can retry)
 *   6. Exposes HTTPS_PROXY / SSL_CERT_FILE env vars for all agent subprocesses
 *
 * Every step fails open: any error logs a warning and disables the proxy.
 * A broken proxy setup must never break an otherwise-working session.
 *
 * Design doc: api-go/ccr/docs/plans/CCR_AUTH_DESIGN.md § "Week-1 pilot scope".
 */`,
      },
    },
    {
      id: 'relay',
      title: 'CONNECT→WebSocket 隧道的手工协议',
      explanation:
        'relay.ts 在 127.0.0.1 起 TCP 服务接受 curl/gh/kubectl 的 HTTP CONNECT，字节流经 WebSocket 隧道转发到 CCR 服务端；服务端终结隧道、MITM TLS、注入组织凭据再转发真实上游。用 WS 而非裸 CONNECT：GKE L7 只有路径前缀路由、没有 connect_matcher。隧道帧是手工编码的 protobuf（单字段 bytes：tag 0x0a + varint 长度 + 字节），十行代码避免热路径引入 protobufjs。鉴权两层：WS upgrade 带 Bearer，隧道内首 chunk 带 Proxy-Authorization 与目标 host:port。状态机两阶段：Phase 1 累积到 \\r\\n\\r\\n 解析头（超 8192 回 400、非 CONNECT 回 405），Phase 2 在 WS OPEN 前字节入 pending 缓冲——TCP 可能把 CONNECT 头与 ClientHello 合并成一个包。30 秒空 chunk keepalive 对齐 sidecar 50 秒空闲；512KB 分块对齐 Envoy 缓冲。',
      code: {
        file: 'src/upstreamproxy/relay.ts',
        lines: [49, 81],
        snippet: `// Envoy per-request buffer cap. Week-1 Datadog payloads won't hit this, but
// design for it so git-push doesn't need a relay rewrite.
const MAX_CHUNK_BYTES = 512 * 1024

// Sidecar idle timeout is 50s; ping well inside that.
const PING_INTERVAL_MS = 30_000

/**
 * Encode an UpstreamProxyChunk protobuf message by hand.
 *
 * For \`message UpstreamProxyChunk { bytes data = 1; }\` the wire format is:
 *   tag = (field_number << 3) | wire_type = (1 << 3) | 2 = 0x0a
 *   followed by varint length, followed by the bytes.
 *
 * protobufjs would be the general answer; for a single-field bytes message
 * the hand encoding is 10 lines and avoids a runtime dep in the hot path.
 */
export function encodeChunk(data: Uint8Array): Uint8Array {
  const len = data.length
  // varint encoding of length — most chunks fit in 1–3 length bytes
  const varint: number[] = []
  let n = len
  while (n > 0x7f) {
    varint.push((n & 0x7f) | 0x80)
    n >>>= 7
  }
  varint.push(n)
  const out = new Uint8Array(1 + varint.length + len)
  out[0] = 0x0a
  out.set(varint, 1)
  out.set(data, 1 + varint.length)
  return out
}`,
      },
    },
  ],
}

export default subsystem
