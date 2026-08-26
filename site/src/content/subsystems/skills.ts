import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'skills',
  title: 'Skills 渐进式披露',
  tagline: '上百个 skill 怎么塞进上下文？三层披露，用多少付多少',
  summary:
    '三层渐进式披露：清单常驻（1% 字符预算）→ 调用时展开 SKILL.md 全文 → 附带文件永不进 prompt、模型自行 Read',
  articleRef: { index: 14, file: '14-skills-progressive-disclosure.md' },
  hero: {
    kind: 'heroFlow',
    gauge: {
      max: 200000,
      unit: 'token',
      caption: '清单常驻 1%，全文调用才付费',
      hover:
        '一个会话可能挂几十上百个 skill，全文全进系统提示会立刻耗尽预算；常驻清单只付 1%，全文与附带文件推迟到确定需要之后。（prompt.ts:20-29）',
      marks: [
        {
          at: 2000,
          label: '清单 1%',
          hover:
            '清单总量=窗口字符数的 1%（4 字符≈1 token），200K 窗口回落常量 8,000 字符；单条描述硬上限 250 字符。砍这么狠：清单只服务发现，冗长 whenToUse 只浪费首轮 cache_creation。（prompt.ts:20-29, 43-50）',
        },
      ],
      zones: [
        {
          from: 2000,
          to: 200000,
          label: '调用才付费',
          hover:
            'SKILL.md 全文在调用时作为 newMessages 展开才计费；附带文件永远不进 prompt，模型按 Base directory 自行 Read。每一层都把成本推到确定需要之后。（loadSkillsDir.ts:344-369）',
        },
      ],
    },
    lanes: [
      { id: 'discover', title: '发现加载' },
      { id: 'listing', title: '清单注入' },
      { id: 'invoke', title: '调用展开' },
      { id: 'files', title: '附带文件' },
      { id: 'trust', title: '信任边界', muted: true },
    ],
    nodes: [
      {
        id: 'scan',
        kind: 'mechanism',
        lane: 'discover',
        label: '五源扫描',
        badge: '5来源',
        hover: {
          what: '并行扫 managed/user/project/--add-dir/legacy 五来源，入口 memoize。',
          numbers: [
            '去重用 realpath 解析规范路径作文件身份，规避虚拟文件系统不可靠 inode；first-wins',
            '单 .md 文件在 /skills/ 下直接跳过，只认目录形态 skill-name/SKILL.md',
            '--bare 砍掉全部自动发现，只加载 --add-dir 显式目录',
          ],
          source: 'loadSkillsDir.ts:679-714, 107-124, 424-428',
        },
        anchor: 'discover',
      },
      {
        id: 'frontmatter',
        kind: 'mechanism',
        lane: 'discover',
        label: '字段解析',
        hover: {
          what: 'parseSkillFrontmatterFields 统一解析各字段，磁盘与 MCP 来源复用同一函数。',
          numbers: [
            'user-invocable 缺省 true；false→isHidden，菜单消失仍可被模型调用',
            'model: inherit 映射为 undefined，跟随会话当前模型',
            'effort 非法值只记日志；真正生效在调用时覆盖推理档位',
          ],
          source: 'loadSkillsDir.ts:185-265, 216-226',
        },
        anchor: 'discover',
      },
      {
        id: 'cond-skill',
        kind: 'decision',
        lane: 'discover',
        label: '路径命中?',
        hover: {
          what: 'frontmatter 带 paths 的 skill 不进启动清单，路径被 ignore() 命中才激活。',
          why: '不相关的 skill 连那几十 token 清单开销都不占。',
          numbers: [
            'parseSkillPaths 剥 /** 后缀；全 ** 按无条件处理',
            '激活名字记入 activatedConditionalSkillNames，清缓存不退回潜伏',
          ],
          source: 'loadSkillsDir.ts:159-178, 997-1058',
        },
        anchor: 'discover',
      },
      {
        id: 'dyn-discover',
        kind: 'mechanism',
        lane: 'discover',
        label: '动态发现',
        badge: '按需stat',
        hover: {
          what: '文件操作后从该目录向上到 cwd 逐层探测 .claude/skills，发现即并入。',
          numbers: [
            '已探测路径记入 dynamicSkillDirs，避免对不存在目录重复失败 stat',
            'gitignore 目录（如 node_modules 下）被 git check-ignore 跳过',
            'git 仓库外 fail-open；真正防线是调用时的信任确认',
            '深者优先，加载后发出 skillsLoaded 信号通知缓存失效',
          ],
          source: 'loadSkillsDir.ts:861-975',
        },
      },
      {
        id: 'listing-inject',
        kind: 'mechanism',
        lane: 'listing',
        label: '增量清单',
        badge: '1%预算',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '全文×N' }],
          after: [
            { kind: 'stub', size: 2, label: '清单' },
            { kind: 'drop', size: 8 },
          ],
        },
        hover: {
          what: '未发过的 skill 包成 skill_listing attachment，渲染为 system-reminder。',
          tradeoff: '发现成本压到 1% ⇄ 描述写不好模型就不会选',
          numbers: [
            '总量=窗口字符数 1%；单条描述上限 250 字符',
            '每条内容：description + " - " + whenToUse',
            'sentSkillNames 增量发送；resume 存量标已发只报增量',
            'analyzeContext 只按 name/description/whenToUse 估算，全文不计入',
          ],
          source: 'attachments.ts:2719-2748；prompt.ts:20-29, 43-46',
        },
        anchor: 'listing',
      },
      {
        id: 'budget-degrade',
        kind: 'decision',
        lane: 'listing',
        label: '超预算?',
        hover: {
          what: '逐级降级：先全量；bundled 保留全文其余平分；不足 20 字符只列名字。',
          numbers: ["bundled 由 source === 'bundled' 判定，永不截断"],
          source: 'prompt.ts:88-142',
        },
        anchor: 'listing',
      },
      {
        id: 'validate',
        kind: 'decision',
        lane: 'invoke',
        label: '校验权限?',
        hover: {
          what: 'validateInput 查存在、拒禁用与非 prompt 型；权限先 deny 后 allow。',
          numbers: [
            '前导斜杠记 tengu_skill_tool_slash_prefix 遥测',
            'skillHasOnlySafeProperties allowlist：纯安全属性自动放行',
            '新 frontmatter 字段默认落入需询问档；不命中则 ask 附规则建议',
            'deny 支持 review:* 前缀通配',
          ],
          source: 'SkillTool.ts:354-430, 525-577',
        },
      },
      {
        id: 'fork-gate',
        kind: 'decision',
        lane: 'invoke',
        label: 'fork?',
        hover: {
          what: 'context: fork 进子 agent 独立运行；默认 inline 展开成新消息插回主循环。',
          numbers: [
            'fork 有独立 token 预算；effort 合入子 agent 定义交 runAgent',
            "输出 schema：fork 返回 status: 'forked' + agentId + 结论文本",
          ],
          source: 'SkillTool.ts:122-289, 301-326',
        },
      },
      {
        id: 'expand',
        kind: 'mechanism',
        lane: 'invoke',
        label: '全文展开',
        badge: 'SKILL.md',
        bars: {
          before: [{ kind: 'stub', size: 2, label: '清单' }],
          after: [
            { kind: 'stub', size: 2, label: '清单' },
            { kind: 'keep', size: 8, label: '全文' },
          ],
        },
        hover: {
          what: '注入 Base directory 行、参数与两个宏；!`...` 内联 shell 实际执行。',
          numbers: [
            '宏：${CLAUDE_SKILL_DIR}、${CLAUDE_SESSION_ID}',
            'MCP 来源禁用内联 shell：远程内容不可信',
            'skill 的执行=受控 prompt 注入，返回 newMessages 给主循环',
          ],
          source: 'loadSkillsDir.ts:344-396',
        },
        anchor: 'expand',
      },
      {
        id: 'ctx-modifier',
        kind: 'mechanism',
        lane: 'invoke',
        label: '上下文改写',
        badge: '三类覆盖',
        hover: {
          what: '把 allowed-tools 并入 alwaysAllowRules，应用 model/effort 覆盖。',
          numbers: [
            'model 覆盖保留 [1m] 后缀，以免掉上下文窗口',
            'effort 加载期只校验，调用期用 effortValue 覆盖 AppState',
          ],
          source: 'SkillTool.ts:766-840, 824-836',
        },
      },
      {
        id: 'continue-loop',
        kind: 'terminal',
        lane: 'invoke',
        label: '继续推理',
        hover: {
          what: 'newMessages 打上来源标签交回主循环，作为后续上下文继续推理。',
        },
      },
      {
        id: 'base-dir',
        kind: 'mechanism',
        lane: 'files',
        label: '附带文件',
        badge: '不进prompt',
        hover: {
          what: '更重材料留在 skill 目录，模型按 Base directory 提示自行 Read/Grep。',
          why: 'token 成本逐层递增、触及概率逐层递减。',
          source: 'loadSkillsDir.ts:345-347',
        },
        anchor: 'files',
      },
      {
        id: 'bundled-unpack',
        kind: 'mechanism',
        lane: 'files',
        label: 'bundled解包',
        badge: 'O_EXCL',
        hover: {
          what: 'files 非空的 bundled skill 首次调用先解包落盘，再 prepend Base dir 行。',
          numbers: [
            '按 promise memoize，并发调用共享同一次解包',
            '防护：per-process nonce 根目录 + O_EXCL|O_NOFOLLOW + 0o600/0o700',
            'resolveSkillFilePath 归一化并拒绝 .. 逃逸；不 unlink 重试',
          ],
          source: 'bundledSkills.ts:59-73, 169-206',
        },
        anchor: 'files',
      },
      {
        id: 'mcp-skill',
        kind: 'mechanism',
        lane: 'trust',
        label: 'MCP skill',
        badge: '剥执行面',
        loss: 1,
        hover: {
          what: 'MCP skill 走同一 Command 抽象，连接时并行拉取合并进 commands。',
          numbers: [
            "getAllCommands 只收 loadedFrom === 'mcp' 的 prompt 型",
            '此前可靠猜 mcp__server__prompt 名调到本不该可达的 prompt',
            'mcpSkillBuilders 叶子注册表打破 import 循环',
          ],
          source:
            'client.ts:117-122, 2171-2179；SkillTool.ts:81-94；mcpSkillBuilders.ts:37-44',
        },
        anchor: 'mcp',
      },
    ],
    edges: [
      { from: 'scan', to: 'frontmatter', label: '逐文件解析', tone: 'main' },
      { from: 'frontmatter', to: 'cond-skill', label: '带paths', tone: 'main' },
      {
        from: 'cond-skill',
        to: 'listing-inject',
        label: '命中激活',
        tone: 'main',
        hover: '文件路径被 gitignore 风格匹配命中，移入 dynamicSkills 并发 skillsLoaded 信号',
      },
      { from: 'frontmatter', to: 'listing-inject', label: '进清单', tone: 'main' },
      {
        from: 'dyn-discover',
        to: 'listing-inject',
        label: '动态并入',
        tone: 'main',
        hover: '新发现目录深者优先并入 dynamicSkills，信号通知各缓存失效',
      },
      { from: 'listing-inject', to: 'budget-degrade', label: '格式化', tone: 'main' },
      {
        from: 'budget-degrade',
        to: 'validate',
        label: '模型调用',
        tone: 'main',
        hover: '模型调 Skill(skill, args)；带斜杠前缀记 tengu_skill_tool_slash_prefix 遥测',
      },
      { from: 'validate', to: 'fork-gate', label: '通过', tone: 'main' },
      {
        from: 'fork-gate',
        to: 'expand',
        label: 'inline',
        tone: 'main',
        hover: '展开成 newMessages 插回主循环，contextModifier 并入 allowed-tools',
      },
      {
        from: 'fork-gate',
        to: 'expand',
        label: 'fork',
        tone: 'main',
        hover: 'skill prompt 作子 agent 初始消息，有独立 token 预算',
      },
      { from: 'expand', to: 'ctx-modifier', label: '应用覆盖', tone: 'main' },
      {
        from: 'ctx-modifier',
        to: 'continue-loop',
        label: '回主循环',
        tone: 'main',
        hover: 'skill 的执行=受控 prompt 注入',
      },
      {
        from: 'expand',
        to: 'base-dir',
        label: '顶部宣告',
        tone: 'main',
        hover: '展开内容顶部 prepend Base directory 行，第三层披露的入口',
      },
      {
        from: 'bundled-unpack',
        to: 'base-dir',
        label: '解包落盘',
        tone: 'muted',
        hover: 'files 非空的 bundled skill 首次调用先落盘再 prepend',
      },
      {
        from: 'mcp-skill',
        to: 'validate',
        label: '同一入口',
        tone: 'muted',
        hover: '远程 skill 共享披露协议，但被剥掉内联 shell 执行面',
      },
    ],
  },
  why: {
    problem:
      'skill 不是工具，而是一段按需注入的 prompt。一个会话可能挂着几十上百个 skill，若每个全文都进系统提示，上下文预算立刻耗尽；但只给名字，模型又不知道什么时候该用。需要一种结构让"被发现"的成本极低、"被使用"的成本按需，同时不让远程来源的 skill 获得代码执行能力。',
    tradeoffs: [
      {
        choice: '清单只留 description + when_to_use',
        gaveUp: '更详细的清单说明',
        reason:
          'prompt.ts 注释明说清单只服务发现：全文在调用时才加载，冗长 whenToUse 不提升命中率、只白白消耗首轮 cache_creation token。所以单条描述硬上限 250 字符、总量压到窗口字符数的 1%；内置 skill 的描述因此都写成"触发条件枚举"，正例反例直接列进去。',
      },
      {
        choice: '附带文件永不进 prompt',
        gaveUp: 'SKILL.md 自包含',
        reason:
          '更重的材料留在 skill 目录，靠顶部 Base directory 一行让模型自行 Read/Grep——token 成本逐层递增、触及概率逐层递减。代价是 bundled skill 编译进二进制后还要运行时解包落盘，引出 nonce 目录、O_EXCL|O_NOFOLLOW、拒绝 .. 逃逸三层防护。',
      },
      {
        choice: 'MCP skill 共享披露协议但剥执行面',
        gaveUp: '远程与本地 skill 同权',
        reason:
          "MCP 内容不可信：展开时跳过 !`...` 内联 shell 执行，getAllCommands 只收 loadedFrom === 'mcp' 的 prompt 型，堵住靠猜 mcp__server__prompt 名字调用本不该可达 prompt 的口子。代价是 MCP skill 无法携带需要内联脚本的能力。",
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      {
        title: '五源扫描',
        note: 'memoize 并行扫五来源，realpath 去重',
        anchor: 'discover',
      },
      {
        title: '清单注入',
        note: '增量 attachment，1% 字符预算',
        anchor: 'listing',
      },
      {
        title: '调用展开',
        note: 'SKILL.md 全文作 newMessages 回主循环',
        anchor: 'expand',
      },
      {
        title: '附带文件',
        note: 'Base directory 提示，模型自行 Read',
        anchor: 'files',
      },
      {
        title: '信任边界',
        note: 'MCP skill 剥内联 shell 执行',
        anchor: 'mcp',
      },
    ],
  },
  how: [
    {
      id: 'discover',
      title: '发现与解析：五源、去重与条件 skill',
      explanation:
        '加载入口 getSkillDirCommands 被 memoize 包裹，并行扫五个来源：managed（企业策略）、user（~/.claude/skills）、project（从 cwd 向上到 home 的各级 .claude/skills）、--add-dir 附加目录、legacy /commands/ 目录；--bare 模式砍掉全部自动发现，只留 --add-dir。新格式只认目录形态 skill-name/SKILL.md，单 .md 文件直接跳过。同一文件可能经符号链接或重叠目录被扫到两次，去重不靠路径字符串，而用 realpath 解析规范路径作文件身份——为规避某些虚拟文件系统上报不可靠 inode；去重 first-wins，managed 优先于 project。frontmatter 由 parseSkillFrontmatterFields 统一解析，磁盘与 MCP 来源复用同一函数：user-invocable 缺省 true、置 false 从斜杠菜单消失但仍可被模型调用；model: inherit 映射为 undefined 跟随会话模型。带 paths 的条件 skill 启动时不进清单，等文件路径被 ignore() 命中才激活。',
      code: {
        file: 'src/skills/loadSkillsDir.ts',
        lines: [107, 124],
        snippet: `/**
 * Gets a unique identifier for a file by resolving symlinks to a canonical path.
 * This allows detection of duplicate files accessed through different paths
 * (e.g., via symlinks or overlapping parent directories).
 * Returns null if the file doesn't exist or can't be resolved.
 *
 * Uses realpath to resolve symlinks, which is filesystem-agnostic and avoids
 * issues with filesystems that report unreliable inode values (e.g., inode 0 on
 * some virtual/container/NFS filesystems, or precision loss on ExFAT).
 * See: https://github.com/anthropics/claude-code/issues/13893
 */
async function getFileIdentity(filePath: string): Promise<string | null> {
  try {
    return await realpath(filePath)
  } catch {
    return null
  }
}`,
      },
    },
    {
      id: 'listing',
      title: '第一层：清单注入与 1% 字符预算',
      explanation:
        'SkillTool 自身 prompt 是静态的，真正的清单通过 attachment 机制增量注入：attachments.ts 维护 sentSkillNames 集合，每轮把还没发过的 skill 用 formatCommandsWithinBudget 格式化后包成 skill_listing attachment，渲染层再包成 system-reminder 形态的用户消息；resume 时存量标记已发，只播报增量。预算核心常量在 prompt.ts 顶部：清单总量 = 上下文窗口字符数的 1%（4 字符≈1 token，200K 窗口回落常量 8,000 字符），单条描述硬上限 250 字符，每条内容是 description + " - " + whenToUse。超预算时逐级降级：先试全量；放不下则 bundled skill 划出保留全文（永不截断），其余平分剩余；平分后单条不足 20 字符时，非 bundled 退化为只列名字。清单 token 也进上下文统计：analyzeContext 按 name/description/whenToUse 估算，全文不计入——因为它此刻确实不在上下文里。',
      code: {
        file: 'src/tools/SkillTool/prompt.ts',
        lines: [20, 29],
        snippet: `// Skill listing gets 1% of the context window (in characters)
export const SKILL_BUDGET_CONTEXT_PERCENT = 0.01
export const CHARS_PER_TOKEN = 4
export const DEFAULT_CHAR_BUDGET = 8_000 // Fallback: 1% of 200k × 4

// Per-entry hard cap. The listing is for discovery only — the Skill tool loads
// full content on invoke, so verbose whenToUse strings waste turn-1 cache_creation
// tokens without improving match rate. Applies to all entries, including bundled,
// since the cap is generous enough to preserve the core use case.
export const MAX_LISTING_DESC_CHARS = 250`,
      },
    },
    {
      id: 'expand',
      title: '第二层：调用时展开 SKILL.md 全文',
      explanation:
        '模型调用 Skill(skill, args) 后先过校验与权限：validateInput 去首尾空白与前导斜杠、查命令存在、拒 disable-model-invocation、拒非 prompt 型；checkPermissions 先查 deny（支持 review:* 前缀通配）再查 allow，然后 skillHasOnlySafeProperties 用 allowlist 自动放行只含安全属性的 skill——新增 frontmatter 字段默认落入需询问档；都不命中则 ask 并附规则建议。展开在 getPromptForCommand 完成三处注入：顶部 Base directory 行、$ARGUMENTS/命名参数替换、${CLAUDE_SKILL_DIR} 与 ${CLAUDE_SESSION_ID} 两个宏；随后 !`...` 内联 shell 实际执行，MCP 来源显式禁用。执行分两条路：context: fork 进 executeForkedSkill 作独立子 agent 运行；默认 inline 展开成 newMessages 插回主循环，contextModifier 并入 allowed-tools、应用 model 覆盖（保留 [1m] 后缀以免掉上下文窗口）与 effort 覆盖。',
      code: {
        file: 'src/skills/loadSkillsDir.ts',
        lines: [344, 369],
        snippet: `    async getPromptForCommand(args, toolUseContext) {
      let finalContent = baseDir
        ? \`Base directory for this skill: \${baseDir}\\n\\n\${markdownContent}\`
        : markdownContent

      finalContent = substituteArguments(
        finalContent,
        args,
        true,
        argumentNames,
      )

      // Replace \${CLAUDE_SKILL_DIR} with the skill's own directory so bash
      // injection (!\`...\`) can reference bundled scripts. Normalize backslashes
      // to forward slashes on Windows so shell commands don't treat them as escapes.
      if (baseDir) {
        const skillDir =
          process.platform === 'win32' ? baseDir.replace(/\\\\/g, '/') : baseDir
        finalContent = finalContent.replace(/\\$\\{CLAUDE_SKILL_DIR\\}/g, skillDir)
      }

      // Replace \${CLAUDE_SESSION_ID} with the current session ID
      finalContent = finalContent.replace(
        /\\$\\{CLAUDE_SESSION_ID\\}/g,
        getSessionId(),
      )`,
      },
    },
    {
      id: 'files',
      title: '第三层：附带文件与安全解包',
      explanation:
        'SKILL.md 全文也可能很长，更重的材料不进 markdown 正文，而作为文件留在 skill 目录，模型按 Base directory 提示自行 Read/Grep。磁盘 skill 天然如此；bundled skill 编译进二进制，需要把内嵌 files 先落盘：registerBundledSkill 检测到 files 非空时包一层 getPromptForCommand，首次调用把文件解到 getBundledSkillsRoot()/<name> 下（按 promise memoize，并发调用共享同一次解包），再 prepend Base directory 行。落盘三层防护：解包根目录带 per-process nonce；写入用 O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW 加 0o600/0o700 权限；相对路径经 resolveSkillFilePath 归一化并拒绝 .. 逃逸。注释说明这是防"预先种好的符号链接"攻击，且不 unlink 重试——unlink 本身也跟随中间符号链接。verify skill 是标准用例：SKILL_FILES 构建期由 Bun text loader 内联为字符串，运行时才解包。',
      code: {
        file: 'src/skills/bundledSkills.ts',
        lines: [178, 206],
        snippet: `const SAFE_WRITE_FLAGS =
  process.platform === 'win32'
    ? 'wx'
    : fsConstants.O_WRONLY |
      fsConstants.O_CREAT |
      fsConstants.O_EXCL |
      O_NOFOLLOW

async function safeWriteFile(p: string, content: string): Promise<void> {
  const fh = await open(p, SAFE_WRITE_FLAGS, 0o600)
  try {
    await fh.writeFile(content, 'utf8')
  } finally {
    await fh.close()
  }
}

/** Normalize and validate a skill-relative path; throws on traversal. */
function resolveSkillFilePath(baseDir: string, relPath: string): string {
  const normalized = normalize(relPath)
  if (
    isAbsolute(normalized) ||
    normalized.split(pathSep).includes('..') ||
    normalized.split('/').includes('..')
  ) {
    throw new Error(\`bundled skill file path escapes skill dir: \${relPath}\`)
  }
  return join(baseDir, normalized)
}`,
      },
    },
    {
      id: 'mcp',
      title: 'MCP skills：注册表破循环与信任边界',
      explanation:
        "MCP server 声明的 skill 走同一 Command 抽象：client.ts 在 MCP_SKILLS 门控下，连接时与 tools/prompts 并行拉取合并进 commands。依赖图有个循环问题——mcpSkills 需要 loadSkillsDir 的 createSkillCommand 与 parseSkillFrontmatterFields，直接 import 会构成 client → mcpSkills → loadSkillsDir → … → client 循环；字面量动态 import 会被 dep-cruiser 抓到，变量形式在 Bun 打包产物里又解析不到模块。解法是 mcpSkillBuilders.ts 这个只 import 类型的叶子模块：loadSkillsDir 在模块初始化时把两个函数写进注册表，mcpSkills 运行时经 getMCPSkillBuilders() 取出。信任边界上，getAllCommands 只收 loadedFrom === 'mcp' 的 prompt 型命令，堵住靠猜 mcp__server__prompt 名调用本不该可达 prompt 的口子；展开时又跳过内联 shell 执行——远程 skill 共享披露协议，但被剥掉代码执行面。",
      code: {
        file: 'src/skills/mcpSkillBuilders.ts',
        lines: [37, 44],
        snippet: `export function getMCPSkillBuilders(): MCPSkillBuilders {
  if (!builders) {
    throw new Error(
      'MCP skill builders not registered — loadSkillsDir.ts has not been evaluated yet',
    )
  }
  return builders
}`,
      },
    },
  ],
}

export default subsystem
