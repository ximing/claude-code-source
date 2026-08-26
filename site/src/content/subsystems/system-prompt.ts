import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'system-prompt',
  title: 'system prompt 提示词装配',
  tagline: '提示词从哪来？一条为前缀缓存而排序的五级装配流水线',
  summary:
    '五级优先级链挑选提示词，静态分节与动态注册表按缓存边界装配，git status 与 CLAUDE.md 分头注入，发送前切成 cache block',
  articleRef: { index: 7, file: '07-system-prompt-assembly.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'priority', title: '优先级' },
      { id: 'assemble', title: '装配' },
      { id: 'inject', title: '上下文注入' },
      { id: 'send', title: '分块发送' },
    ],
    nodes: [
      {
        id: 'chain',
        kind: 'decision',
        lane: 'priority',
        label: '五级优先级',
        hover: {
          what: '五级优先级：override > coordinator > agent > 自定义 > 默认。',
          why: '所有提示词路径都必须经过它，调度函数同时承担埋点职责。',
          numbers: [
            'override 直接短路，连 appendSystemPrompt 都不拼',
            'appendSystemPrompt 始终追加在末尾',
            "toolUseContext 只取 options 一个字段（Pick<ToolUseContext, 'options'>）",
          ],
          source: 'systemPrompt.ts:28-40, 41-75',
        },
        anchor: 'priority',
      },
      {
        id: 'override',
        kind: 'mechanism',
        lane: 'priority',
        label: 'override短路',
        badge: 'loop模式',
        loss: 2,
        hover: {
          what: '第一级：直接短路返回，连 appendSystemPrompt 都不拼。',
          why: '给 loop 模式这类需要完全控制提示词的场景用。',
          tradeoff: '完全控制 ⇄ 默认提示词的行为全部失去',
          source: 'systemPrompt.ts:56-58',
        },
      },
      {
        id: 'agent-mode',
        kind: 'mechanism',
        lane: 'priority',
        label: 'agent 两路',
        badge: '追加/替换',
        loss: 1,
        hover: {
          what: 'proactive 模式把 agent 提示词追加到默认之后，否则整体替换默认。',
          why: 'proactive 的默认已很精简，agent 在其上叠加领域行为。',
          numbers: [
            '追加时包一层 # Custom Agent Instructions',
            '内置 agent 的 getSystemPrompt 需要 toolUseContext，外部定义的不需要',
            '带 memory 配置时打 tengu_agent_memory_loaded 分析事件',
          ],
          source: 'systemPrompt.ts:77-97, 103-113',
        },
        anchor: 'priority',
      },
      {
        id: 'sections',
        kind: 'mechanism',
        lane: 'assemble',
        label: '分节函数',
        badge: '914行',
        hover: {
          what: 'getSystemPrompt 生成默认提示词数组：一组 get*Section() 各产出一个 # 标题分节。',
          why: '规则高度可判定：不写"保持代码整洁"，写"读文件用 Read 而不是 cat"。',
          numbers: [
            'prependBullets 统一展开 markdown 列表，全文无手写列表符号',
            '工具列表转 Set，各分节按工具是否存在切换内容',
            'CLAUDE_CODE_SIMPLE 快路径：一句话提示词加 CWD 和日期',
          ],
          source: 'prompts.ts:167-173, 444-464',
        },
        anchor: 'sections',
      },
      {
        id: 'boundary',
        kind: 'mechanism',
        lane: 'assemble',
        label: '动态边界',
        badge: '哨兵字符串',
        bars: {
          before: [{ kind: 'keep', size: 10, label: '提示词数组' }],
          after: [
            { kind: 'keep', size: 6, label: '静态' },
            { kind: 'drop', size: 4, label: '动态' },
          ],
        },
        hover: {
          what: '哨兵字符串把数组切两半：之前静态可 global 缓存，之后用户/会话相关不缓存。',
          why: '移动它须同步改两处缓存逻辑：三个文件靠一个字符串字面量维持隐式契约。',
          numbers: [
            '哨兵值：__SYSTEM_PROMPT_DYNAMIC_BOUNDARY__',
            '会话态字符串放静态区会让前缀哈希变体按 2^N 增长，击穿缓存',
            'getSessionSpecificGuidanceSection 因此被整体挪到边界之后',
          ],
          source: 'prompts.ts:110-116, 343-351, 560-577',
        },
        anchor: 'sections',
      },
      {
        id: 'registry',
        kind: 'mechanism',
        lane: 'assemble',
        label: '分节注册表',
        badge: '理由必填',
        hover: {
          what: '动态分节注册表：普通分节缓存到 /clear；DANGEROUS_uncached 每轮重算且必填理由。',
          why: '函数名前缀和必填 _reason 参数，把"这会击穿缓存"写进 API 形态。',
          numbers: [
            '唯一 uncached 分节是 mcp_instructions：服务器可能在两轮间连接/断开',
            '未命中时 Promise.all 并发重算所有分节，简化部分命中中间态',
            '/clear 和 /compact 是仅有的两个缓存重置点',
          ],
          source: 'systemPromptSections.ts:20-38, 43-68；prompts.ts:513-520',
        },
        anchor: 'sections',
      },
      {
        id: 'token-budget',
        kind: 'mechanism',
        lane: 'assemble',
        label: '措辞换缓存',
        badge: '~20K/次',
        loss: 1,
        bars: {
          before: [
            { kind: 'drop', size: 4, label: '每轮重算' },
            { kind: 'keep', size: 6 },
          ],
          after: [{ kind: 'keep', size: 10, label: '无条件缓存' }],
        },
        hover: {
          what: 'token_budget 曾是 DANGEROUS_uncached：每次预算开关翻转浪费约 2 万 token 缓存。',
          why: '改写措辞使其在无预算时是空操作，两种状态下字面相等，换回缓存资格。',
          tradeoff: '缓存资格 ⇄ 措辞必须让两种状态字面相等',
          numbers: [
            '注释：busting ~20K tokens per budget flip',
            '不挪到尾部附件：first-response 路径看不到附件（#21577）',
          ],
          source: 'prompts.ts:538-550',
        },
      },
      {
        id: 'git-status',
        kind: 'mechanism',
        lane: 'inject',
        label: 'git status',
        badge: '2K截断',
        hover: {
          what: '并行跑 branch/status/log 等五条命令，memoize 缓存整个会话；超 2000 字符截断。',
          why: '输出自带"这是会话开始时的快照，不会更新"，防模型把旧 status 当实时状态。',
          numbers: [
            'CLAUDE_CODE_REMOTE 或关闭 git 指令时跳过采集',
            'ant-only 调试通道：[CACHE_BREAKER: ...] 故意击穿缓存',
          ],
          source: 'context.ts:36-111, 124-128, 141-147',
        },
        anchor: 'inject',
      },
      {
        id: 'claudemd',
        kind: 'mechanism',
        lane: 'inject',
        label: 'CLAUDE.md',
        badge: '四级记忆',
        hover: {
          what: 'Managed/User/Project/Local 四级记忆：向上收集祖先目录，再从根向 cwd 处理。',
          numbers: [
            '@path include 由 processMemoryFile 递归展开，processedPaths 防循环',
            '单文件推荐上限 40,000 字符；嵌套 worktree 跳过主仓库 Project 文件',
            'MEMORY_INSTRUCTION_PROMPT 声明 OVERRIDE——优先级在文本里声明而非代码裁决',
          ],
          source: 'claudemd.ts:4-7, 89-90, 850-878',
        },
        anchor: 'memory',
      },
      {
        id: 'inject-pos',
        kind: 'decision',
        lane: 'inject',
        label: '注入到哪？',
        hover: {
          what: '同为上下文，注入位置不同：一个进 system 尾部，一个进 user 消息头部。',
          why: '语义归属不同：git status 是环境事实，CLAUDE.md 要当作用户指令对待。',
          numbers: [
            'gitStatus → appendSystemContext：key: value 追加为 system 最后一段',
            'claudeMd → prependUserContext：<system-reminder> meta 消息插到列表头部',
            'reminder 自带"may or may not be relevant"，防模型回应上下文本身',
          ],
          source: 'api.ts:437-447, 449-474',
        },
        anchor: 'inject',
      },
      {
        id: 'blocks',
        kind: 'mechanism',
        lane: 'send',
        label: 'cache 分块',
        badge: '≤4块',
        bars: {
          before: [{ kind: 'keep', size: 10, label: '整段数组' }],
          after: [
            { kind: 'stub', size: 2, label: '前缀' },
            { kind: 'keep', size: 5, label: '静态' },
            { kind: 'drop', size: 3, label: '动态' },
          ],
        },
        hover: {
          what: '发送前把字符串数组切成 TextBlockParam[]，按块打 cache_control 标记。',
          why: 'API 限制 cache breakpoint 数量，首行注释警告"别再加块，会 400"。',
          numbers: [
            'splitSysPromptPrefix 三种模式：MCP 全 org 缓存 / 全局模式四块 / 默认三块',
            '全局模式：attribution、CLI 前缀、静态段（global）、动态段（不缓存）',
            'logAPIPrefix 对首块算 sha256 上报，分析前缀分布与命中率',
          ],
          source: 'claude.ts:3213-3221；api.ts:281-294, 300-320, 387-396',
        },
        anchor: 'blocks',
      },
      {
        id: 'stable-order',
        kind: 'stage',
        lane: 'send',
        label: '稳定前置',
        hover: {
          what: '最终排序：attribution header 最前且不参与缓存，静态主提示词紧随享全局缓存，易变内容压尾。',
          why: '前缀缓存按前缀匹配：变动只损失尾部缓存。',
          tradeoff: '数组结构服务装配灵活性 ⇄ 发送前又 join 合并成大块服务缓存',
          source: 'claude.ts:1358-1379；api.ts:336-358',
        },
        anchor: 'blocks',
      },
      {
        id: 'sent',
        kind: 'terminal',
        lane: 'send',
        label: '发往 API',
        hover: {
          what: '结果存进 renderedSystemPrompt 供后续轮次复用，装配不是每轮重做。',
          numbers: [
            'REPL 主循环并行拉取 getSystemPrompt/getUserContext/getSystemContext 后合并',
            'memoize 与分节缓存保证同会话内大部分计算只发生一次',
          ],
          source: 'REPL.tsx:2535-2543',
        },
      },
    ],
    edges: [
      { from: 'chain', to: 'override', label: '命中短路', tone: 'main', hover: 'override 存在时直接返回，连 appendSystemPrompt 都不拼' },
      { from: 'chain', to: 'agent-mode', label: '第2级', tone: 'main' },
      { from: 'chain', to: 'sections', label: '兜底默认', tone: 'fallback', hover: 'agentSystemPrompt ?? customSystemPrompt ?? defaultSystemPrompt 三选一' },
      { from: 'agent-mode', to: 'sections', label: '追加/替换', tone: 'main', hover: 'proactive 追加到默认之后；否则替换默认提示词' },
      { from: 'sections', to: 'boundary', label: '静态在前', tone: 'main' },
      { from: 'boundary', to: 'registry', label: '动态区', tone: 'main' },
      { from: 'registry', to: 'token-budget', label: '措辞样本', tone: 'muted', hover: '不是接受缓存失效，而是改写文本让两种状态字面相等' },
      { from: 'sections', to: 'git-status', label: '并行采集', tone: 'main', hover: 'REPL 里三个采集函数 Promise.all 并行拉取' },
      { from: 'sections', to: 'claudemd', label: '并行采集', tone: 'main' },
      { from: 'git-status', to: 'inject-pos', label: 'system尾部', tone: 'main', hover: '环境事实：appendSystemContext 以 key: value 追加到 system 最后一段' },
      { from: 'claudemd', to: 'inject-pos', label: 'user消息头', tone: 'main', hover: '当作用户指令对待：prependUserContext 包成 <system-reminder> meta 消息插到头部' },
      { from: 'inject-pos', to: 'blocks', label: '发送前', tone: 'main' },
      { from: 'boundary', to: 'blocks', label: '哨兵定位', tone: 'muted', hover: 'splitSysPromptPrefix 按边界标记把内容归入静态/动态桶' },
      { from: 'blocks', to: 'stable-order', label: '打cache标记', tone: 'main' },
      { from: 'stable-order', to: 'sent', label: '发往API', tone: 'main' },
    ],
  },
  why: {
    problem:
      '系统提示词不是一段静态文本，而是多级装配流水线的产物，整条流水线围绕同一个约束设计：prompt cache 按前缀匹配，任何变动都会使缓存失效。因此装配必须把稳定内容前置、易变内容压尾——静态区连一个会话态布尔都不能放（前缀哈希变体按 2^N 增长击穿缓存），动态区每个分节的缓存资格都要显式声明。优先级、注入位置、分块方式，每个决策本质上都是缓存决策。',
    tradeoffs: [
      {
        choice: '稳定内容前置的装配顺序',
        gaveUp: '按语义自然顺序排列',
        reason:
          'prompt cache 按前缀匹配，任何变动都会击穿缓存，所以静态分节在前、动态分节在哨兵边界之后；静态区甚至不能放会话态字符串——依赖会话状态的布尔会让前缀哈希变体数按 2^N 增长。代价是装配数组的结构与缓存边界靠一个字符串字面量维持隐式契约，移动它要同步改三个文件。',
      },
      {
        choice: 'DANGEROUS_ 命名加必填理由',
        gaveUp: '自由声明每轮重算的分节',
        reason:
          '把"这会击穿缓存"写进 API 形态：函数名带 DANGEROUS_ 前缀、_reason 参数必填，唯一的 uncached 分节 mcp_instructions 理由注明服务器在两轮间连接断开。代价是想每轮重算的需求（如 token_budget）不能简单声明，得改写措辞让两种状态字面相等，用文本工程换回缓存资格。',
      },
      {
        choice: 'git status 与 CLAUDE.md 分头注入',
        gaveUp: '统一注入位置',
        reason:
          '语义归属不同：git status 是环境事实，走 appendSystemContext 追加为 system prompt 最后一段；CLAUDE.md 要被当作用户指令对待，走 prependUserContext 包成 <system-reminder> meta 消息插到消息列表头部。代价是两条注入通道加互斥规则——customSystemPrompt 存在时跳过默认构建，systemContext 直接返回空对象。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { title: '五级挑选', note: 'override>…>agent>自定义>默认', anchor: 'priority' },
      { title: '分节装配', note: '静态分节在前，动态分节在边界后', anchor: 'sections' },
      { title: '上下文注入', note: 'git 进尾部，CLAUDE.md 进 user 头部', anchor: 'inject' },
      { title: 'cache 分块', note: '按边界切静态/动态块，打 cache_control', anchor: 'blocks' },
      { title: '发往 API', note: '首块 sha256 上报，复用装配结果' },
    ],
  },
  how: [
    {
      id: 'priority',
      title: '五级优先级链：buildEffectiveSystemPrompt',
      explanation:
        'buildEffectiveSystemPrompt 是整条流水线的调度器，JSDoc 明确列出优先级：override > coordinator > agent > --system-prompt > default，外加始终追加的 appendSystemPrompt。第一级 override 直接短路返回，连 appendSystemPrompt 都不拼，给 loop 模式这类需要完全控制提示词的场景用。第二级 coordinator 模式用惰性 require 避免模块加载期的循环依赖——提示词模块位于依赖图高处，不能随意 import 下游模块。第三级 agent 提示词按模式分两种处理：proactive 模式下追加到默认提示词之后（包一层 # Custom Agent Instructions），否则替换默认提示词。兜底链是 agentSystemPrompt ?? customSystemPrompt ?? defaultSystemPrompt 三选一，然后无条件追加 appendSystemPrompt。函数签名上 toolUseContext 的类型是 Pick<ToolUseContext, \'options\'>——装配只需要配置，依赖面收窄到最小；调度函数同时承担埋点职责（tengu_agent_memory_loaded），因为所有提示词路径都必须经过它。',
      code: {
        file: 'src/utils/systemPrompt.ts',
        lines: [56, 75],
        snippet: `  if (overrideSystemPrompt) {
    return asSystemPrompt([overrideSystemPrompt])
  }
  // Coordinator mode: use coordinator prompt instead of default
  // Use inline env check instead of coordinatorModule to avoid circular
  // dependency issues during test module loading.
  if (
    feature('COORDINATOR_MODE') &&
    isEnvTruthy(process.env.CLAUDE_CODE_COORDINATOR_MODE) &&
    !mainThreadAgentDefinition
  ) {
    // Lazy require to avoid circular dependency at module load time
    const { getCoordinatorSystemPrompt } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('../coordinator/coordinatorMode.js') as typeof import('../coordinator/coordinatorMode.js')
    return asSystemPrompt([
      getCoordinatorSystemPrompt(),
      ...(appendSystemPrompt ? [appendSystemPrompt] : []),
    ])
  }`,
      },
    },
    {
      id: 'sections',
      title: '静态分节与动态边界',
      explanation:
        'getSystemPrompt 生成默认提示词数组，914 行的 prompts.ts 主体是一组 get*Section() 函数，每个产出一个 # 标题分节，组装统一走 prependBullets——全文没有手写 markdown 列表符号。分节写法高度可判定：不写"保持代码整洁"，写"不要为一次性操作创建 helper""读文件用 Read 而不是 cat"。返回值的分段决定缓存边界：SYSTEM_PROMPT_DYNAMIC_BOUNDARY 哨兵把数组切成静态区（可打 scope: global 缓存标记）与动态区（用户/会话相关，不能缓存），文件头注释警告移动它必须同步修改 splitSysPromptPrefix 和 buildSystemPromptBlocks——三个文件靠一个字符串字面量维持隐式契约。动态分节由注册表管理：普通分节缓存到 /clear 或 /compact，DANGEROUS_uncachedSystemPromptSection 每轮重算且强制填理由；唯一的 uncached 分节是 mcp_instructions（服务器可能在两轮间连接断开）。token_budget 的教训更典型：曾是 uncached，每次预算翻转浪费约 2 万 token，后来改写措辞使其在无预算时成为空操作，换回缓存资格。',
      code: {
        file: 'src/constants/prompts.ts',
        lines: [560, 576],
        snippet: `  return [
    // --- Static content (cacheable) ---
    getSimpleIntroSection(outputStyleConfig),
    getSimpleSystemSection(),
    outputStyleConfig === null ||
    outputStyleConfig.keepCodingInstructions === true
      ? getSimpleDoingTasksSection()
      : null,
    getActionsSection(),
    getUsingYourToolsSection(enabledTools),
    getSimpleToneAndStyleSection(),
    getOutputEfficiencySection(),
    // === BOUNDARY MARKER - DO NOT MOVE OR REMOVE ===
    ...(shouldUseGlobalCacheScope() ? [SYSTEM_PROMPT_DYNAMIC_BOUNDARY] : []),
    // --- Dynamic content (registry-managed) ---
    ...resolvedDynamicSections,
  ].filter(s => s !== null)`,
      },
    },
    {
      id: 'inject',
      title: 'git status 与 CLAUDE.md 的两个注入位置',
      explanation:
        'git status 和 CLAUDE.md 不在 system prompt 数组里，而是作为上下文注入。getGitStatus 并行执行 branch、default branch、status --short、log --oneline -n 5、config user.name 五条命令，status 超 2000 字符截断并提示改用 BashTool 跑 git status，输出自带"这是会话开始时的快照，不会在会话中更新"的防误解说明；两个采集函数都用 memoize 缓存整个会话。注入位置按语义归属分开：gitStatus 走 appendSystemContext，以 key: value 形式追加为 system prompt 最后一段——它是环境事实；claudeMd 走 prependUserContext，包成 <system-reminder> 的 meta user 消息插到消息列表头部——它要被模型当作用户指令对待，reminder 里还自带"may or may not be relevant... should not respond to this context"防止模型对上下文本身作回应。--system-prompt 与这套机制互斥：customSystemPrompt 存在时跳过默认提示词构建，systemContext 直接返回空对象。',
      code: {
        file: 'src/utils/api.ts',
        lines: [437, 447],
        snippet: `export function appendSystemContext(
  systemPrompt: SystemPrompt,
  context: { [k: string]: string },
): string[] {
  return [
    ...systemPrompt,
    Object.entries(context)
      .map(([key, value]) => \`\${key}: \${value}\`)
      .join('\\n'),
  ].filter(Boolean)
}`,
      },
    },
    {
      id: 'memory',
      title: 'CLAUDE.md 四级记忆与向上查找',
      explanation:
        'CLAUDE.md 的发现逻辑在 claudemd.ts，文件头注释定义四级记忆：Managed（如 /etc/claude-code/CLAUDE.md）、User（~/.claude/CLAUDE.md）、Project（CLAUDE.md、.claude/CLAUDE.md、.claude/rules/*.md）、Local（CLAUDE.local.md）。getMemoryFiles 按序采集：Managed 最先（always loaded - policy settings），然后 User，然后从 cwd 逐级向上收集全部祖先目录，再 reverse() 从文件系统根向 cwd 处理——离 cwd 越远的 CLAUDE.md 越先进入数组。嵌套 worktree 有专门处理：向上查找会同时经过 worktree 根和主仓库根，同一份 checked-in 文件会被加载两次，因此主仓库工作树内的 Project 类文件被跳过，但 gitignore 掉的 CLAUDE.local.md 仍加载。记忆文件支持 @path include 递归展开（processedPaths 防循环引用），单文件推荐上限 40,000 字符。最终拼成的字符串开头加上 MEMORY_INSTRUCTION_PROMPT——"OVERRIDE any default behavior"——CLAUDE.md 能压过默认行为的优先级不在代码里裁决，而在提示词文本里声明。',
      code: {
        file: 'src/utils/claudemd.ts',
        lines: [850, 857],
        snippet: `    const dirs: string[] = []
    const originalCwd = getOriginalCwd()
    let currentDir = originalCwd

    while (currentDir !== parse(currentDir).root) {
      dirs.push(currentDir)
      currentDir = dirname(currentDir)
    }`,
      },
    },
    {
      id: 'blocks',
      title: '发送前的 cache 分块与稳定前置',
      explanation:
        '发送前的最后一步是 buildSystemPromptBlocks：把字符串数组映射为 TextBlockParam[] 并按块打 cache_control 标记，函数首行注释写着"Do not add any more blocks for caching or you will get a 400"——API 对 cache breakpoint 数量有限制。实际分块委托给 splitSysPromptPrefix，docstring 列出三种模式：有 MCP 工具时全部走 org 级缓存；全局缓存模式且找到边界标记时切成 attribution header、CLI 前缀、静态段（cacheScope: global）、动态段（不缓存）四块；默认模式退化为 org 级缓存三块。分块不是简单按数组顺序遍历：先把 attribution header（按 x-anthropic-billing-header 前缀识别）和 CLI 前缀（按 CLI_SYSPROMPT_PREFIXES 集合匹配）挑出来单独成块，剩余内容按边界位置归入静态或动态桶再 join 合并——数组结构服务装配期的灵活性，分块结构服务缓存。最终排序落实稳定前置：attribution 最前不参与缓存，静态主提示词紧随其后享全局缓存，env、git status、CLAUDE.md 等易变内容压到尾部，变动时只损失尾部缓存。',
      code: {
        file: 'src/services/api/claude.ts',
        lines: [3213, 3221],
        snippet: `export function buildSystemPromptBlocks(
  systemPrompt: SystemPrompt,
  enablePromptCaching: boolean,
  options?: {
    skipGlobalCacheForSystemPrompt?: boolean
    querySource?: QuerySource
  },
): TextBlockParam[] {
  // IMPORTANT: Do not add any more blocks for caching or you will get a 400`,
      },
    },
  ],
}

export default subsystem
