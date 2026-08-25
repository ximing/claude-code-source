import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'bootstrap',
  title: 'bootstrap 启动链路',
  tagline: '51 万行代码如何毫秒级冷启动？按需加载，其余让路',
  summary: '从进程入口到会话分流的冷启动全链路',
  articleRef: { index: 1, file: '01-bootstrap-and-architecture.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'entry', title: '进程入口' },
      { id: 'dispatch', title: 'flag分发' },
      { id: 'init', title: '初始化' },
      { id: 'ready', title: '就绪' },
      { id: 'prefetch', title: '挪出关键路径', muted: true },
    ],
    nodes: [
      {
        id: 'cli',
        kind: 'stage',
        lane: 'entry',
        label: 'cli.tsx 入口',
        badge: '302行',
        hover: {
          what: '二进制真正入口：先修环境（禁 corepack 自钉、CCR 堆 8GB），再内联消融开关。',
          why: 'ABLATION_BASELINE 必须内联在此：工具在模块求值时就捕获环境变量，init() 太晚。',
          numbers: ['全仓 1884 个 .ts/.tsx、512,664 行', '文件末尾挂 base64 内联 sourcemap'],
          source: 'cli.tsx:5, 21-32',
        },
        anchor: 'cli-fastpath',
      },
      {
        id: 'cmd-gate',
        kind: 'decision',
        lane: 'dispatch',
        label: '什么命令？',
        hover: {
          what: 'main() 只做一件事：加载完整 CLI 前截获特殊 flag，import 全部动态化。',
          why: '文件注释：动态 import 是为最小化快路径的模块求值。',
          numbers: ['每条快路径先打 profileCheckpoint 桩点'],
          source: 'cli.tsx:28-32',
        },
      },
      {
        id: 'version',
        kind: 'mechanism',
        lane: 'dispatch',
        label: '--version',
        badge: '零import',
        loss: 0,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '4683行' }],
          after: [
            { kind: 'keep', size: 1, label: '302行' },
            { kind: 'drop', size: 9 },
          ],
        },
        hover: {
          what: '零额外 import：直接打印构建期内联的 MACRO.VERSION 即返回。',
          tradeoff: '极致快路径 ⇄ 分发与初始化分居两处',
          source: 'cli.tsx:36-42',
        },
      },
      {
        id: 'fastpath',
        kind: 'mechanism',
        lane: 'dispatch',
        label: 'flag 快路径',
        badge: '十余条',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '全量' }],
          after: [
            { kind: 'keep', size: 3, label: '按需' },
            { kind: 'drop', size: 7 },
          ],
        },
        hover: {
          what: 'MCP 服务、daemon、后台会话等十余条快路径：用到什么才 await import 什么。',
          why: '全不命中才 await import(../main.js) 进完整 CLI。',
          tradeoff: '极致快路径 ⇄ 分发与初始化逻辑分居两处',
          numbers: ['桥接校验链：OAuth→GrowthBook→版本→策略'],
          source: 'cli.tsx:53-298',
        },
      },
      {
        id: 'main',
        kind: 'stage',
        lane: 'init',
        label: 'main.tsx',
        badge: '4683行',
        hover: {
          what: '全仓最大单文件：安全加固、argv 重写、commander 体系、会话形态判定。',
          numbers: [
            'import 瀑布约 135ms',
            '40+ 主命令选项（968-1006 行）',
            '3811 行后还有 feature 门隐藏选项',
          ],
          source: 'main.tsx:585, 968-1006',
        },
      },
      {
        id: 'preaction',
        kind: 'mechanism',
        lane: 'init',
        label: 'preAction',
        badge: '钩子',
        hover: {
          what: 'preAction 钩子：先回收 MDM/keychain 预取 promise，再 await init()。',
          why: 'claude --help 等纯展示路径完全不触发 init() 的配置读取与网络预热。',
          source: 'main.tsx:907-916',
        },
      },
      {
        id: 'init',
        kind: 'mechanism',
        lane: 'init',
        label: 'init() 初始化',
        badge: 'memoize',
        hover: {
          what: 'memoize 保证只跑一次；CA 证书必须先于任何 TLS——Bun 启动即缓存证书库。',
          why: '遥测拆两阶段：init 只埋点，initializeTelemetryAfterTrust 等 trust 通过。',
          numbers: ['约 400KB OpenTelemetry 推迟懒加载'],
          source: 'init.ts:57, 76-79, 247',
        },
        anchor: 'init-sequence',
      },
      {
        id: 'state',
        kind: 'mechanism',
        lane: 'init',
        label: '全局状态单例',
        badge: '约200字段',
        loss: 2,
        hover: {
          what: '全仓唯一允许全局可变状态的模块；约 200 字段，只导出成对 getter/setter。',
          why: '几乎不 import 业务模块，才能作 import DAG 叶子被任意模块安全引用。',
          tradeoff: '任意模块可引用 ⇄ 全局可变只靠 lint 与成对存取器制度',
          source: 'state.ts:31, 428-439',
        },
        anchor: 'global-state',
      },
      {
        id: 'assemble',
        kind: 'mechanism',
        lane: 'ready',
        label: '并行装配',
        badge: '28ms',
        bars: {
          before: [
            { kind: 'keep', size: 5, label: 'setup' },
            { kind: 'keep', size: 5, label: '磁盘' },
          ],
          after: [{ kind: 'keep', size: 5, label: '并行' }],
        },
        hover: {
          what: 'setup 与 getCommands/getAgentDefinitions 并行，await 前挂空 catch。',
          why: 'setup 不吃磁盘、getCommands 吃磁盘，正好互补并行。',
          numbers: [
            'setup() 约 28ms',
            '大头 UDS socket bind 约 20ms',
            '--worktree 例外：setup 会 chdir',
          ],
          source: 'main.tsx:1928-1935',
        },
        anchor: 'assembly-parallel',
      },
      {
        id: 'split',
        kind: 'decision',
        lane: 'ready',
        label: '会话形态？',
        hover: {
          what: '-p/--print、--init-only、--sdk-url 或 stdout 非 TTY 都算非交互。',
          numbers: ['clientType 由环境变量推出', '看 CLAUDE_CODE_ENTRYPOINT 等'],
          source: 'main.tsx:799-803, 818-833',
        },
      },
      {
        id: 'repl',
        kind: 'terminal',
        lane: 'ready',
        label: 'launchRepl',
        hover: {
          what: '交互模式走 launchRepl()（import 自 ./replLauncher.js）。',
          why: 'main.tsx 自身不实现 agent loop，loop 在 query.ts/QueryEngine.ts。',
          source: 'main.tsx:35',
        },
      },
      {
        id: 'print',
        kind: 'terminal',
        lane: 'ready',
        label: 'print 模式',
        hover: {
          what: 'print 模式走 print.ts 的独立 SIGINT 与 gracefulShutdown 路径。',
          source: 'main.tsx:598-606',
        },
      },
      {
        id: 'mdm',
        kind: 'mechanism',
        lane: 'prefetch',
        label: 'MDM/钥匙串',
        badge: '~130ms',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '串行' }],
          after: [
            { kind: 'keep', size: 2, label: '重叠' },
            { kind: 'drop', size: 8 },
          ],
        },
        hover: {
          what: '顶层副作用在 ~135ms import 瀑布前，异步点火 MDM 读取与两次 keychain 读取。',
          why: '自定义规则 no-top-level-side-effects 强制每个豁免写明理由。',
          tradeoff: '每次 macOS 启动省约 130ms ⇄ 每个顶层副作用须 eslint-disable',
          numbers: ['不预取 keychain 同步读白耗 65ms×2'],
          source: 'main.tsx:1-20',
        },
        anchor: 'main-prefetch',
      },
      {
        id: 'preconnect',
        kind: 'mechanism',
        lane: 'prefetch',
        label: '网络预热',
        badge: '~200ms',
        hover: {
          what: '预热 TCP+TLS 握手；quota/bootstrap 数据等 fire-and-forget 并发。',
          numbers: [
            '握手 100-200ms 与 action 重叠',
            '整组受 tengu_cicada_nap_ms 节流',
            '--bare 整组跳过',
          ],
          source: 'init.ts:153-159；main.tsx:2339-2356',
        },
      },
    ],
    edges: [
      { from: 'cli', to: 'cmd-gate', label: 'argv 分发', tone: 'main' },
      { from: 'cmd-gate', to: 'version', label: '查版本', tone: 'main' },
      { from: 'cmd-gate', to: 'fastpath', label: '特殊flag', tone: 'main' },
      { from: 'cmd-gate', to: 'main', label: '默认会话', tone: 'main' },
      { from: 'main', to: 'mdm', label: '顶层点火', tone: 'muted', hover: '利用 ESM 求值顺序性，在 import 瀑布前点火慢子进程' },
      { from: 'mdm', to: 'preaction', label: '回收预取', tone: 'muted', hover: 'preAction 第一件事：await Promise.all 回收两个预取 promise' },
      { from: 'main', to: 'preaction', label: '钩子触发', tone: 'main' },
      { from: 'preaction', to: 'init', label: 'init()', tone: 'main' },
      { from: 'main', to: 'state', label: '写全局态', tone: 'muted', hover: 'clientType 与会话形态判定结果写入全局状态单例' },
      { from: 'init', to: 'preconnect', label: '预热握手', tone: 'muted' },
      { from: 'preconnect', to: 'assemble', label: '并行重叠', tone: 'muted', hover: '把 100-200ms 握手与 action handler 约 100ms 的工作重叠' },
      { from: 'init', to: 'assemble', label: '默认动作', tone: 'main' },
      { from: 'assemble', to: 'split', label: '装配完成', tone: 'main' },
      { from: 'split', to: 'repl', label: '交互', tone: 'main' },
      { from: 'split', to: 'print', label: '非交互', tone: 'main' },
    ],
  },
  why: {
    problem:
      '这份源码树有 1884 个 .ts/.tsx 文件、512,664 行代码，体量巨大，但 CLI 的冷启动必须快。矛盾点在于：模块求值是启动成本的大头，而绝大多数子命令根本不需要完整的应用。因此启动路径必须收束得极窄——默认只在 cli.tsx 的动态 import 分发层截获请求，只有默认交互/打印会话才加载 4683 行的 main.tsx；同时任何能挪出关键路径的工作（MDM 读取、keychain 读取、网络预热）都要挪到并行或延后执行。',
    tradeoffs: [
      {
        choice: '动态 import 快路径分发',
        gaveUp: '统一初始化入口',
        reason:
          '换来 --version 零额外 import 的极致快路径，每条 flag 路径用到什么才 await import 什么；代价是分发逻辑（cli.tsx）与初始化逻辑（init.ts）分居两处，读者要跨文件才能拼出完整启动序列。',
      },
      {
        choice: '顶层副作用预取慢子进程',
        gaveUp: 'lint 纯净（无顶层副作用）',
        reason:
          '利用 ESM 求值的顺序性，在 import 瀑布开始前点火 MDM/keychain 子进程，每次 macOS 启动省约 130ms；代价是每个顶层副作用都要显式写 eslint-disable 并注释理由，用自定义规则 no-top-level-side-effects 的制度换性能。',
      },
      {
        choice: '全局单例 state 模块',
        gaveUp: '依赖注入式的显式状态传递',
        reason:
          '换来任意模块都能安全引用会话状态——state.ts 是 import DAG 的叶子，几乎不 import 业务模块；代价是约 200 个字段的全局可变状态只能靠 lint 警告和成对存取器的人为制度约束，而非类型系统保证。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      {
        title: 'cli.tsx 快速分发',
        note: '302 行入口；--version 零 import 快路径；十余条 flag 快路径用到什么才 await import 什么',
        anchor: 'cli-fastpath',
      },
      {
        title: 'main.tsx commander 与预取编排',
        note: '4683 行最大单文件；import 瀑布前点火 MDM/keychain 预取，preAction 钩子回收 promise',
        anchor: 'main-prefetch',
      },
      {
        title: 'init.ts 完整初始化',
        note: 'memoize 保证一次；CA 证书先于任何 TLS；遥测两阶段等 trust',
        anchor: 'init-sequence',
      },
      {
        title: '装配层 tools.ts / commands.ts / setup.ts',
        note: '工具表是 feature 门求值现场；setup 与 getCommands 并行（28ms 大头是 UDS bind）',
        anchor: 'assembly-parallel',
      },
      {
        title: 'bootstrap/state.ts 全局状态',
        note: '全仓唯一允许持有全局可变状态的模块；import DAG 叶子，只导出成对存取器',
        anchor: 'global-state',
      },
      {
        title: '按会话形态分流',
        note: '交互 → launchRepl；print 模式独立 SIGINT 路径；main.tsx 不实现 agent loop',
      },
    ],
  },
  how: [
    {
      id: 'cli-fastpath',
      title: '快路径分发：用到什么才 import 什么',
      explanation:
        'cli.tsx 的 main() 只做一件事：在加载完整 CLI 之前截获特殊 flag。文件注释写明设计原则 "All imports are dynamic to minimize module evaluation for fast paths"——最极端的 --version 快路径零额外 import，直接打印构建期内联的 MACRO.VERSION 就返回。ABLATION_BASELINE 消融开关必须内联在这里而不是 init.ts，因为 BashTool/AgentTool 等在模块求值时就把环境变量捕获进模块级常量，init() 跑得太晚。',
      code: {
        file: 'src/entrypoints/cli.tsx',
        lines: [28, 42],
        snippet: `/**
 * Bootstrap entrypoint - checks for special flags before loading the full CLI.
 * All imports are dynamic to minimize module evaluation for fast paths.
 * Fast-path for --version has zero imports beyond this file.
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);

  // Fast-path for --version/-v: zero module loading needed
  if (args.length === 1 && (args[0] === '--version' || args[0] === '-v' || args[0] === '-V')) {
    // MACRO.VERSION is inlined at build time
    // biome-ignore lint/suspicious/noConsole:: intentional console output
    console.log(\`\${MACRO.VERSION} (Claude Code)\`);
    return;
  }`,
      },
    },
    {
      id: 'main-prefetch',
      title: 'import 瀑布前的预取竞速',
      explanation:
        'main.tsx 的前 20 行是一段竞速代码：利用 ESM 模块求值的顺序性，在剩下约 135ms 的 import 瀑布开始之前，先异步点火 MDM 读取（plutil/reg query）和两次 macOS keychain 读取。不预取的话 keychain 会以同步 spawn 方式串行读取，每次启动白耗约 65ms ×2。这些顶层副作用每个都要显式 eslint-disable，这正是自定义 lint 规则 no-top-level-side-effects 存在的理由。',
      code: {
        file: 'src/main.tsx',
        lines: [9, 20],
        snippet: `import { profileCheckpoint, profileReport } from './utils/startupProfiler.js';

// eslint-disable-next-line custom-rules/no-top-level-side-effects
profileCheckpoint('main_tsx_entry');
import { startMdmRawRead } from './utils/settings/mdm/rawRead.js';

// eslint-disable-next-line custom-rules/no-top-level-side-effects
startMdmRawRead();
import { ensureKeychainPrefetchCompleted, startKeychainPrefetch } from './utils/secureStorage/keychainPrefetch.js';

// eslint-disable-next-line custom-rules/no-top-level-side-effects
startKeychainPrefetch();`,
      },
    },
    {
      id: 'init-sequence',
      title: '有严格先后约束的初始化序列',
      explanation:
        'init 被 memoize 包裹保证整个进程只跑一次。序列有明确的先后约束：enableConfigs() 先启用配置系统；applySafeConfigEnvironmentVariables() 只应用"安全"环境变量，完整的要等 trust dialog 通过；applyExtraCACertsFromConfig() 必须在任何 TLS 连接之前，因为 Bun 启动时就通过 BoringSSL 缓存了证书库。遥测也刻意拆成两阶段：init() 里只埋点，真正的 initializeTelemetryAfterTrust() 等 trust 通过后才执行。',
      code: {
        file: 'src/entrypoints/init.ts',
        lines: [57, 80],
        snippet: `export const init = memoize(async (): Promise<void> => {
  const initStartTime = Date.now()
  logForDiagnosticsNoPII('info', 'init_started')
  profileCheckpoint('init_function_start')

  // Validate configs are valid and enable configuration system
  try {
    const configsStart = Date.now()
    enableConfigs()
    logForDiagnosticsNoPII('info', 'init_configs_enabled', {
      duration_ms: Date.now() - configsStart,
    })
    profileCheckpoint('init_configs_enabled')

    // Apply only safe environment variables before trust dialog
    // Full environment variables are applied after trust is established
    const envVarsStart = Date.now()
    applySafeConfigEnvironmentVariables()

    // Apply NODE_EXTRA_CA_CERTS from settings.json to process.env early,
    // before any TLS connections. Bun caches the TLS cert store at boot
    // via BoringSSL, so this must happen before the first TLS handshake.
    applyExtraCACertsFromConfig()`,
      },
    },
    {
      id: 'assembly-parallel',
      title: '能并行的绝不串行',
      explanation:
        '默认 action 的装配体现了启动性能的主要取舍：setupPromise 与 getCommands/getAgentDefinitions 的 promise 同时点火并行执行，await 前先挂空 catch 抑制瞬态 unhandledRejection。setup() 约 28ms，大头是 startUdsMessaging 的 socket bind（约 20ms），不吃磁盘，所以可以和吃磁盘的 getCommands 并行。唯一例外是 --worktree：setup 会 process.chdir()，commands/agents 必须用 chdir 之后的 cwd，只能串行。',
      code: {
        file: 'src/main.tsx',
        lines: [1928, 1935],
        snippet: `    const commandsPromise = worktreeEnabled ? null : getCommands(preSetupCwd);
    const agentDefsPromise = worktreeEnabled ? null : getAgentDefinitionsWithOverrides(preSetupCwd);
    // Suppress transient unhandledRejection if these reject during the
    // ~28ms setupPromise await before Promise.all joins them below.
    commandsPromise?.catch(() => {});
    agentDefsPromise?.catch(() => {});
    await setupPromise;
    logForDebugging(\`[STARTUP] setup() completed in \${Date.now() - setupStart}ms\`);`,
      },
    },
    {
      id: 'global-state',
      title: '被制度约束的全局状态',
      explanation:
        'state.ts 是全仓唯一被允许持有全局可变状态的模块，文件头钉着 "DO NOT ADD MORE STATE HERE - BE JUDICIOUS WITH GLOBAL STATE" 的警告，单例定义上方还补了一句 "AND ESPECIALLY HERE"。约 200 个字段的 State 不导出本体，外部只能走成对的 getter/setter 存取器。它几乎不 import 任何业务模块，因此能作为 import DAG 的叶子被任意模块安全引用——这是用制度替代依赖注入的前提。',
      code: {
        file: 'src/bootstrap/state.ts',
        lines: [31, 45],
        snippet: `// DO NOT ADD MORE STATE HERE - BE JUDICIOUS WITH GLOBAL STATE

// dev: true on entries that came via --dangerously-load-development-channels.
// The allowlist gate checks this per-entry (not the session-wide
// hasDevChannels bit) so passing both flags doesn't let the dev dialog's
// acceptance leak allowlist-bypass to the --channels entries.
export type ChannelEntry =
  | { kind: 'plugin'; name: string; marketplace: string; dev?: boolean }
  | { kind: 'server'; name: string; dev?: boolean }

export type AttributedCounter = {
  add(value: number, additionalAttributes?: Attributes): void
}

type State = {`,
      },
    },
  ],
}

export default subsystem
