import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'hidden-surface',
  title: '隐藏面',
  tagline: '看不见的代码去哪了？编译期抹掉，运行时下发',
  summary:
    '同一个仓库，两种构建，三种用户：编译期 feature() 死码消除、运行时 GrowthBook 远程开关、undercover 缄默协议、反蒸馏投毒，外加一只防作弊的电子宠物',
  articleRef: { index: 20, file: '20-hidden-surface.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'compile', title: '编译期' },
      { id: 'runtime', title: '运行时' },
      { id: 'adversary', title: '对抗面' },
      { id: 'easter', title: '彩蛋', muted: true },
    ],
    nodes: [
      {
        id: 'feature-gate',
        kind: 'decision',
        lane: 'compile',
        label: 'feature门控?',
        hover: {
          what: 'bun:bundle 提供的编译期开关，打包时常量折叠。',
          why: '全仓库 940 余处调用、去重 89 个 flag，名字即一张产品路线图。',
          numbers: [
            '仅 cli.tsx 就分发 DUMP_SYSTEM_PROMPT、DAEMON、BG_SESSIONS、CHICAGO_MCP 等内部子命令',
            'DUMP_SYSTEM_PROMPT 把渲染后的系统提示词直接打印给评测 harness',
          ],
          source: 'cli.tsx:1, 53-71, 86-245',
        },
        anchor: 'compile-gate',
      },
      {
        id: 'dce',
        kind: 'mechanism',
        lane: 'compile',
        label: '死码消除',
        badge: 'DCE',
        bars: {
          before: [{ kind: 'keep', size: 10, label: '全量源码' }],
          after: [
            { kind: 'keep', size: 4, label: '外部构建' },
            { kind: 'drop', size: 6 },
          ],
        },
        hover: {
          what: 'feature(X) 为 false 的分支被死代码消除，整个从外部构建里删掉。',
          why: '不是不执行，而是不存在——外部二进制 grep 不到内部子命令的实现。',
          tradeoff: '保密彻底 ⇄ 同一仓库两种构建，公开源码只剩存根',
          numbers: ['注释：feature() must stay inline for build-time dead code elimination'],
          source: 'cli.tsx:225-226',
        },
        anchor: 'compile-gate',
      },
      {
        id: 'ablation',
        kind: 'mechanism',
        lane: 'compile',
        label: '消融基线',
        badge: 'L0',
        loss: 2,
        bars: {
          before: [{ kind: 'keep', size: 7, label: '7能力' }],
          after: [{ kind: 'drop', size: 7, label: '全关' }],
        },
        hover: {
          what: '一个环境变量同时关掉 thinking、compact、自动记忆、后台任务等 7 个能力。',
          why: 'Harness-science L0：把 harness 打回裸模型基线，逐组件测贡献。',
          numbers: [
            '必须内联在 import 之前：BashTool 等在 import 时捕获模块级常量，init 太晚',
            '??= 保留显式设置的值，可单独恢复某一项做对照组',
          ],
          source: 'cli.tsx:16-26',
        },
        anchor: 'compile-gate',
      },
      {
        id: 'two-builds',
        kind: 'terminal',
        lane: 'compile',
        label: '两种构建',
        hover: {
          what: '同一仓库产出外部/内部两种二进制，三种用户看到不同程序。',
          why: '外部用户、内部员工 ant、评测 harness 各见其面。',
        },
      },
      {
        id: 'growthbook',
        kind: 'mechanism',
        lane: 'runtime',
        label: '远程开关',
        badge: '远程求值',
        hover: {
          what: 'GrowthBook remoteEval: true：求值在服务端完成，客户端只拿结果。',
          why: '本地不做规则匹配，无从反推 targeting 规则。',
          tradeoff: '控制力强 ⇄ 客户端完全依赖网络与磁盘缓存',
          numbers: [
            '上报属性含 deviceId、订阅类型、rateLimitTier、企业代理 hostname 等',
            '刷新频率：外部用户 6 小时，ant 20 分钟',
            'ant 覆盖通道：CLAUDE_INTERNAL_FC_OVERRIDES 与 /config Gates 面板',
          ],
          source: 'growthbook.ts:530, 1013-1016',
        },
        anchor: 'runtime-gate',
      },
      {
        id: 'gb-guard',
        kind: 'decision',
        lane: 'runtime',
        label: 'payload空?',
        hover: {
          what: 'processRemoteEvalPayload 收到空 features 直接返回 false。',
          why: '{} 整体写盘会让共享 ~/.claude.json 的每个进程全员 flag 黑屏。',
          numbers: ['事故原型：transient server bug, truncated response'],
          source: 'growthbook.ts:334-340',
        },
        anchor: 'runtime-gate',
      },
      {
        id: 'gb-cache',
        kind: 'mechanism',
        lane: 'runtime',
        label: '磁盘缓存',
        badge: '三种读法',
        loss: 1,
        hover: {
          what: '成功 payload 整体覆盖写盘；启动热路径纯读缓存，不阻塞。',
          why: '按业务语义分三种读取策略：宁可旧 true、宁可旧 false、必须等新值。',
          tradeoff: '不阻塞启动 ⇄ 接受 stale',
          numbers: [
            'checkGate_CACHED_OR_BLOCKING：缓存 false 才等约 5 秒拉新',
            'checkSecurityRestrictionGate 等重新初始化完成，保证换账号拿新值',
            '曝光事件每 feature 每会话只上报一次，防渲染循环热路径反复触发',
          ],
          source: 'growthbook.ts:86-89, 407-417, 851-935',
        },
        anchor: 'runtime-gate',
      },
      {
        id: 'undercover',
        kind: 'mechanism',
        lane: 'adversary',
        label: '缄默模式',
        badge: '无强制关',
        loss: 1,
        hover: {
          what: 'ant 在公共仓库隐藏内部代号与版本号：默认开，无强制关。',
          why: '只有 remote 命中 22 个确认私有仓库白名单才关闭；null 也判定 ON。',
          tradeoff: '绝不泄密 ⇄ 判定未完成时也保持缄默',
          numbers: [
            '负面清单：动物代号、未发布版本号、go/ 短链、Co-Authored-By',
            '白名单 repo 级而非 org 级：anthropics org 下有公共仓库',
            'cwd 不是 git 仓库也保持 ON——可能从 /tmp crash repro 推公共 remote',
          ],
          source: 'undercover.ts:13-37；commitAttribution.ts:24-75',
        },
        anchor: 'undercover',
      },
      {
        id: 'anti-distill',
        kind: 'mechanism',
        lane: 'adversary',
        label: '反蒸馏',
        badge: '四重门',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '真工具' }],
          after: [
            { kind: 'keep', size: 10, label: '真工具' },
            { kind: 'stub', size: 2, label: '假工具' },
          ],
        },
        hover: {
          what: 'API extra body 写 anti_distillation: [fake_tools]，服务端注入假工具。',
          why: '抓包蒸馏者学到的工具集混着不存在的工具，分辨成本大增。',
          tradeoff: '投毒只针对 1P ⇄ Bedrock/Vertex 天然免疫',
          numbers: [
            '四重门：feature() + cli 入口 + 第一方 + GrowthBook flag（默认 false）',
            '投毒在服务端、对客户端透明：本机抓包同样看到假工具',
          ],
          source: 'claude.ts:301-313',
        },
        anchor: 'anti-distill',
      },
      {
        id: 'buddy',
        kind: 'mechanism',
        lane: 'easter',
        label: '电子宠物',
        badge: 'PRNG抽卡',
        loss: 0,
        bars: {
          before: [
            { kind: 'keep', size: 2, label: 'soul' },
            { kind: 'keep', size: 8, label: 'bones' },
          ],
          after: [
            { kind: 'keep', size: 2, label: 'soul' },
            { kind: 'drop', size: 8, label: '不落盘' },
          ],
        },
        hover: {
          what: 'Mulberry32 种子 PRNG 一次 roll 出稀有度、物种、帽子、闪光与五维。',
          why: '种子 hash(userId+盐)：同一 userId 在任何机器孵出同一只。',
          tradeoff: 'bones 永不落盘防作弊 ⇄ 稀有度被 userId 锁死',
          numbers: [
            '稀有度权重 60/25/10/4/1，闪光独立 1%',
            '磁盘只存 soul；bones 每次从 hash 重生成，改配置改不出 legendary',
            '三个热路径读取，roll() 对同一 userId 缓存一次',
          ],
          source: 'companion.ts:15-25, 84, 104-133；types.ts:126-132',
        },
        anchor: 'buddy',
      },
      {
        id: 'canary',
        kind: 'mechanism',
        lane: 'easter',
        label: '规避金丝雀',
        badge: 'charCode',
        bars: {
          before: [{ kind: 'keep', size: 6, label: '字面量' }],
          after: [{ kind: 'stub', size: 6, label: '运行时构造' }],
        },
        hover: {
          what: '18 个物种名全部用 String.fromCharCode 运行时构造。',
          why: '一个物种名与金丝雀字符串相撞；检查 grep 构建产物，运行时构造让字面量不进 bundle。',
          numbers: ['capybara 正是 undercover 提示词点名的动物代号之一'],
          source: 'types.ts:10-13, 14-52',
        },
        anchor: 'buddy',
      },
      {
        id: 'moreright',
        kind: 'mechanism',
        lane: 'easter',
        label: '存根',
        badge: '25行',
        loss: 0,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '内部实现' }],
          after: [
            { kind: 'stub', size: 1, label: '25行存根' },
            { kind: 'drop', size: 9 },
          ],
        },
        hover: {
          what: 'useMoreRight 导出与内部 hook 相同签名，全部返回空操作。',
          why: '注释直言 the real hook is internal only——告诉你缺了一块，不告诉你缺什么。',
          numbers: ['内嵌 base64 source map，解码后 sourcesContent 与存根自身逐字一致'],
          source: 'useMoreRight.tsx:1-5, 26',
        },
        anchor: 'compile-gate',
      },
    ],
    edges: [
      { from: 'feature-gate', to: 'dce', label: 'false消失', tone: 'main', hover: 'false 分支整个从外部构建删除，不是不执行而是不存在' },
      { from: 'dce', to: 'two-builds', label: '产出两种', tone: 'main' },
      { from: 'feature-gate', to: 'ablation', label: '入口内联', tone: 'main', hover: '必须在任何模块加载之前执行：init() 跑得太晚' },
      { from: 'feature-gate', to: 'buddy', label: 'BUDDY门控', tone: 'muted' },
      { from: 'dce', to: 'undercover', label: 'ant分支DCE', tone: 'muted', hover: 'USER_TYPE 是 build-time --define，ant 分支同样被 DCE 掉' },
      { from: 'growthbook', to: 'gb-guard', label: '每次下发', tone: 'main' },
      { from: 'gb-guard', to: 'gb-cache', label: '通过才写盘', tone: 'main', hover: '空 {} 直接 false，防全员 flag 黑屏' },
      { from: 'feature-gate', to: 'anti-distill', label: '第一重门', tone: 'main' },
      { from: 'growthbook', to: 'anti-distill', label: '第四重门', tone: 'main', hover: '运行时 flag 默认 false，可随时按人群灰度或紧急关停' },
      { from: 'buddy', to: 'canary', label: '物种名', tone: 'muted', hover: '字面量不进 bundle，金丝雀检查继续生效' },
      { from: 'dce', to: 'moreright', label: '外部留存根', tone: 'muted' },
    ],
  },
  why: {
    problem:
      'Claude Code 的公开源码只是冰山露出水面的部分：内部子命令、未发布功能、模型代号都必须在同一仓库里存在，又不能进外部构建。于是功能开关分两层——编译期 feature() 常量折叠加死码消除，让 false 分支连存在都不存在；运行时 GrowthBook remoteEval 在服务端求值，客户端只拿结果。两种构建、三种用户（外部用户、ant、评测 harness）看到的是三个不同的程序，而保密、灰度、防蒸馏、防作弊的需求全都压在这套门控上。',
    tradeoffs: [
      {
        choice: '编译期 DCE 隐藏',
        gaveUp: '单一构建、运行时可配',
        reason:
          'false 分支被死代码消除整个删掉，外部二进制 grep 不到内部实现，保密最彻底；代价是同一源码产出两种构建，公开仓库里只剩 moreright 这样的存根和注释契约——外部读者知道缺了一块，却无从得知缺的是什么。',
      },
      {
        choice: '按语义分三种缓存读取策略',
        gaveUp: '永远读取最新值',
        reason:
          '门禁 checkGate_CACHED_OR_BLOCKING 宁可信旧 true（stale false 会不公平挡人），安全门禁反方向、重新初始化进行中必须等新值，热路径纯读磁盘缓存不阻塞——同一 flag 系统按业务语义分叉，是这个文件里最体现工程成熟度的部分；代价是三条路径的正确性都要各自维护。',
      },
      {
        choice: 'bones 永不落盘',
        gaveUp: '配置可自定义宠物',
        reason:
          '磁盘只存模型生成的 soul（名字与性格），稀有度等 bones 每次从 hash(userId+盐) 重新生成——用户改配置改不出 legendary，物种表改名也不会破坏存量宠物；代价是用户对自己的宠物没有任何编辑权，一切由 userId 注定。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { title: '编译期门控', note: 'feature() 常量折叠，false 分支 DCE', anchor: 'compile-gate' },
      { title: '运行时下发', note: 'GrowthBook remoteEval，客户端只拿结果', anchor: 'runtime-gate' },
      { title: '防御读取', note: '空payload守卫+三种缓存策略', anchor: 'runtime-gate' },
      { title: '对抗设计', note: 'undercover 缄默 + 反蒸馏投毒', anchor: 'undercover' },
      { title: '彩蛋层', note: 'buddy 抽卡、存根、spinner 动词', anchor: 'buddy' },
    ],
  },
  how: [
    {
      id: 'compile-gate',
      title: '编译期门控与死码消除',
      explanation:
        'feature() 来自 bun:bundle，打包时常量折叠：940 余处调用、89 个 flag，false 分支被 DCE 整个删掉——不是不执行，是不存在。仅 cli.tsx 就分发 DUMP_SYSTEM_PROMPT、DAEMON 等内部子命令；ABLATION_BASELINE 必须内联在 import 之前（BashTool 等在 import 时捕获 DISABLE_BACKGROUND_TASKS 进模块常量，init 太晚）。moreright 的 25 行存根是 DCE 留给外部构建的纪念碑，内嵌自证身份的 source map。',
      code: {
        file: 'src/entrypoints/cli.tsx',
        lines: [225, 226],
        snippet: `  // feature() must stay inline for build-time dead code elimination.
  if (feature('BYOC_ENVIRONMENT_RUNNER') && args[0] === 'environment-runner') {`,
      },
    },
    {
      id: 'runtime-gate',
      title: 'GrowthBook 运行时开关',
      explanation:
        'remoteEval: true 让求值在服务端完成，客户端只拿结果，无从反推 targeting 规则。防御工程都对应真实事故：空 payload 直接返回 false，防 {} 写盘造成全员 flag 黑屏；API 返回 value 而 SDK 期望 defaultValue，代码自己做 WORKAROUND 转换；曝光事件每 feature 每会话只报一次。刷新按身份区分：外部 6 小时、ant 20 分钟。门禁读取分三派——宁可旧 true、必须等新值、纯读缓存不阻塞；代码里还留着 Statsig 迁移痕迹。',
      code: {
        file: 'src/services/analytics/growthbook.ts',
        lines: [334, 340],
        snippet: `  // Empty object is truthy — without the length check, \`{features: {}}\`
  // (transient server bug, truncated response) would pass, clear the maps
  // below, return true, and syncRemoteEvalToDisk would wholesale-write \`{}\`
  // to disk: total flag blackout for every process sharing ~/.claude.json.
  if (!payload?.features || Object.keys(payload.features).length === 0) {
    return false
  }`,
      },
    },
    {
      id: 'buddy',
      title: 'buddy：确定性孵化的电子宠物',
      explanation:
        '抽卡用 Mulberry32 种子 PRNG（注释自嘲 good enough for picking ducks），种子 hash(userId + 盐 friend-2026-401)，一次 roll 出稀有度（60/25/10/4/1）、物种、帽子、1% 闪光与五维；同一 userId 任何机器孵出同一只。防作弊关键：磁盘只存模型生成的 soul，bones 永不落盘、每次从 hash 重生成，改配置改不出 legendary。18 个物种名用 charCode 运行时构造——其中一个与金丝雀字符串相撞，而检查 grep 构建产物，运行时构造让字面量不进 bundle。',
      code: {
        file: 'src/buddy/companion.ts',
        lines: [91, 102],
        snippet: `function rollFrom(rng: () => number): Roll {
  const rarity = rollRarity(rng)
  const bones: CompanionBones = {
    rarity,
    species: pick(rng, SPECIES),
    eye: pick(rng, EYES),
    hat: rarity === 'common' ? 'none' : pick(rng, HATS),
    shiny: rng() < 0.01,
    stats: rollStats(rng, rarity),
  }
  return { bones, inspirationSeed: Math.floor(rng() * 1e9) }
}`,
      },
    },
    {
      id: 'undercover',
      title: 'undercover：给内部构建的缄默协议',
      explanation:
        'ant 用内部构建给公共仓库提 PR 时，不能泄露内部代号、未发布版本号和内部项目名。默认开、无强制关：只有 remote 命中 22 个确认私有仓库的白名单（repo 级而非 org 级，anthropics org 下有公共仓库）才关闭，external/none/null 全部判定 ON——cwd 不是 git 仓库也保持缄默（可能从 /tmp crash repro 推公共 remote）。负面清单禁动物代号、go/ 短链、Co-Authored-By。USER_TYPE 是 build-time --define，外部构建中本文件函数全部退化为 trivial return。',
      code: {
        file: 'src/utils/undercover.ts',
        lines: [28, 37],
        snippet: `export function isUndercover(): boolean {
  if (process.env.USER_TYPE === 'ant') {
    if (isEnvTruthy(process.env.CLAUDE_CODE_UNDERCOVER)) return true
    // Auto: active unless we've positively confirmed we're in an allowlisted
    // internal repo. 'external', 'none', and null (check not yet run) all
    // resolve to ON. The check is primed in setup.ts; only 'internal' → OFF.
    return getRepoClassCached() !== 'internal'
  }
  return false
}`,
      },
    },
    {
      id: 'anti-distill',
      title: '反蒸馏：写进请求体的投毒开关',
      explanation:
        '四重门控：编译期 feature()、入口必须 cli、第一方请求、默认 false 的 GrowthBook flag。全过后在 extra body 写 anti_distillation: [fake_tools]，服务端在响应里注入虚假工具——抓包蒸馏者学到的工具集混着不存在的工具。投毒在服务端、对客户端透明，本机抓包同样看到假工具；只针对 1P，Bedrock/Vertex 天然免疫，运行时 flag 可随时灰度或紧急关停。这是客户端代码里少见的主动对抗：不信任自己的流量会被怎样使用。',
      code: {
        file: 'src/services/api/claude.ts',
        lines: [301, 313],
        snippet: `  // Anti-distillation: send fake_tools opt-in for 1P CLI only
  if (
    feature('ANTI_DISTILLATION_CC')
      ? process.env.CLAUDE_CODE_ENTRYPOINT === 'cli' &&
        shouldIncludeFirstPartyOnlyBetas() &&
        getFeatureValue_CACHED_MAY_BE_STALE(
          'tengu_anti_distill_fake_tool_injection',
          false,
        )
      : false
  ) {
    result.anti_distillation = ['fake_tools']
  }`,
      },
    },
  ],
}

export default subsystem
