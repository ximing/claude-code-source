import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'subagent',
  title: 'Subagent 多代理',
  tagline: '子代理隔离还是共享？一个入口四条路由，叠出三层体系',
  summary:
    '三层体系：AgentTool/runAgent 的隔离子代理循环、spawnMultiAgent/swarm 的可寻址 teammate、coordinatorMode 的纯调度主 Agent',
  articleRef: { index: 15, file: '15-subagent-and-multi-agent.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'entry', title: '入口' },
      { id: 'exec', title: '隔离执行' },
      { id: 'form', title: '形态' },
      { id: 'comm', title: '通信' },
      { id: 'orch', title: '编排' },
    ],
    nodes: [
      {
        id: 'route',
        kind: 'decision',
        lane: 'entry',
        label: '走哪条路？',
        hover: {
          what: 'call() 内 if 链分发：teammate/fork/remote/常规四条路径。',
          why: '护栏即拓扑约束：teammate 不能再派生 teammate，花名册是扁平的。',
          numbers: [
            '另一条护栏：in-process teammate 不能派生后台 agent',
            '输入 schema 按 feature gate 用 .omit() 动态裁剪',
          ],
          source: 'AgentTool.tsx:272-335',
        },
        anchor: 'routing',
      },
      {
        id: 'fork',
        kind: 'mechanism',
        lane: 'exec',
        label: 'fork 分叉',
        badge: '缓存共享',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '父上下文' }],
          after: [
            { kind: 'keep', size: 9, label: '继承' },
            { kind: 'stub', size: 1, label: '占位' },
          ],
        },
        hover: {
          what: 'subagent_type 缺省且实验开启走 FORK_AGENT，否则 general-purpose。',
          why: '全量继承父上下文但前缀字节级一致，最大化 prompt 缓存命中。',
          tradeoff: '继承全部历史 ⇄ 上下文成本随之带入',
          numbers: [
            '占位 tool_result：Fork started — processing in background',
            'tools:[*]+useExactTools，系统提示词复用父代理已渲染字节',
            'boilerplate 十条规则：报告≤500词，Scope/Result 等五标签',
            '递归防护双保险：querySource + isInForkChild 运行时拒绝',
          ],
          source: 'forkSubagent.ts:54-58, 91-93, 107-168',
        },
        anchor: 'fork-cache',
      },
      {
        id: 'worktree',
        kind: 'mechanism',
        lane: 'exec',
        label: 'worktree隔离',
        badge: '改则保留',
        loss: 0,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '工作区' }],
          after: [{ kind: 'keep', size: 10, label: '独立副本' }],
        },
        hover: {
          what: '派生前建临时 worktree，结束检查：无改动删除，有改动保留供 resume。',
          why: '写操作并行互不踩；worktreePath 写回，resume 时恢复 cwd。',
          source: 'AgentTool.tsx:590-593, 644-685',
        },
      },
      {
        id: 'runagent',
        kind: 'mechanism',
        lane: 'exec',
        label: 'runAgent',
        badge: '973行',
        loss: 2,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '父上下文' }],
          after: [
            { kind: 'stub', size: 1, label: 'prompt' },
            { kind: 'drop', size: 9 },
          ],
        },
        hover: {
          what: '所有子代理的执行体：给 query() 喂一套独立构造的上下文。',
          why: '同步共享 setAppState，异步完全隔离；都经 setAppStateForTasks 写 root store。',
          tradeoff: '隔离 ⇄ 每个 worker 重读文件、重建上下文',
          numbers: [
            'fork 继承父消息先 filterIncompleteToolCalls；普通路径只有一条用户消息',
            '只读 agent 剥 CLAUDE.md/gitStatus：34M+ 派生/周省 5-15 Gtok',
            'abort 三支：override 优先/异步独立 ESC 不杀/同步共享父 controller',
            '普通子代理 thinking 强制 disabled；fork 继承以命中缓存',
          ],
          source: 'runAgent.ts:370-378, 385-410, 524-528, 679-684',
        },
        anchor: 'runagent-core',
      },
      {
        id: 'remote',
        kind: 'mechanism',
        lane: 'form',
        label: 'remote',
        badge: 'ant-only',
        loss: 0,
        hover: {
          what: "isolation:'remote' 走 CCR 远程会话；ant-only，外部构建死码消除。",
          source: 'AgentTool.tsx:435-482',
        },
      },
      {
        id: 'backend',
        kind: 'decision',
        lane: 'form',
        label: '哪种形态？',
        hover: {
          what: 'in-process 开关开则同进程；否则探测 pane 后端，auto 失败静默回退。',
          numbers: [
            '优先级：tmux 内永远 tmux；有 it2 用 iTerm2；否则 tmux 外部 session',
            '显式配置的模式探测失败直接抛错，不回退',
          ],
          source: 'spawnMultiAgent.ts:1040-1078；registry.ts:128-135',
        },
        anchor: 'teammate-forms',
      },
      {
        id: 'pane',
        kind: 'mechanism',
        lane: 'form',
        label: 'pane 形态',
        badge: '独立进程',
        loss: 0,
        hover: {
          what: '独立 CLI 子进程：父会话的权限模式/--model/--settings 逐项翻译成 flag。',
          numbers: [
            'plan_mode_required 时特意不继承 bypassPermissions',
            'tmux pane 创建锁串行化并发派生，建后等 200ms 让 shell rc 加载',
            'model: inherit 被 resolveTeammateModel 替换为 leader 模型',
          ],
          source: 'spawnMultiAgent.ts:84-101, 208-260；TmuxBackend.ts:29-37',
        },
        anchor: 'teammate-forms',
      },
      {
        id: 'inproc',
        kind: 'mechanism',
        lane: 'form',
        label: 'in-process',
        badge: '同进程',
        loss: 0,
        hover: {
          what: '同进程另一个 runAgent 循环：确定性 name@team agentId，fire-and-forget。',
          why: 'messages 置空再传——父会话全文会被 pin 住，/clear 和 autocompact 都释放不掉。',
          numbers: [
            '主循环：跑一轮→500ms 轮询 mailbox/内存消息→等下一条或 shutdown',
            '历史超阈值自己 compact，用隔离 toolUseContext 拷贝防污染',
            '重名不报错：generateUniqueTeammateName 追加 tester-2 后缀',
          ],
          source: 'spawnMultiAgent.ts:267, 910-938；inProcessRunner.ts:697, 1048',
        },
        anchor: 'teammate-forms',
      },
      {
        id: 'mailbox',
        kind: 'mechanism',
        lane: 'comm',
        label: 'mailbox',
        badge: '文件收件箱',
        loss: 0,
        hover: {
          what: 'teammate 不共享内存：teams 目录下 per-agent inbox 文件是全部通信面。',
          numbers: ['原语仅三个：writeToMailbox / readUnreadMessages / markMessagesAsRead'],
          source: 'teammateMailbox.ts:115, 134, 279',
        },
      },
      {
        id: 'permsync',
        kind: 'mechanism',
        lane: 'comm',
        label: '权限代理',
        badge: 'pending',
        loss: 0,
        hover: {
          what: 'worker 写 pending/，leader 批准落 resolved/，worker 轮询拿走。',
          why: '跨进程唯一可行通道是文件系统；in-process 走 leaderPermissionBridge 捷径。',
          numbers: ['解决结果可带 updatedInput（leader 改过的输入）与「总是允许」规则'],
          source: 'permissionSync.ts:1-19, 108-141；leaderPermissionBridge.ts:25-54',
        },
      },
      {
        id: 'sendmsg',
        kind: 'mechanism',
        lane: 'comm',
        label: '消息路由',
        badge: '停即resume',
        loss: 0,
        hover: {
          what: '统一路由：纯文本写 mailbox，to:* 广播，结构化消息三类。',
          why: '给已停止的 worker 发消息等于 resume——续跑带全部历史，新派是白纸。',
          numbers: [
            '结构化消息：shutdown_request/response 与 plan_approval_response',
            '发送者身份取 CLAUDE_CODE_AGENT_NAME，缺省记 team-lead',
            '收件人在 agentNameRegistry 且任务在跑则 queuePendingMessage 注入',
          ],
          source: 'SendMessageTool.ts:46-65, 149-220, 802-872',
        },
      },
      {
        id: 'coordinator',
        kind: 'mechanism',
        lane: 'orch',
        label: '编排模式',
        badge: '纯调度',
        loss: 2,
        hover: {
          what: '把主 Agent 工具池砍到只剩编排工具：派 worker、发消息、收通知。',
          why: '瓶颈从 leader 上下文变成消息带宽，提示词强调 synthesize 不外包理解。',
          numbers: [
            'worker 工具 = ASYNC_AGENT_ALLOWED_TOOLS − INTERNAL_WORKER_TOOLS',
            '系统提示词 258 行：prompt 必须自包含，worker 看不到会话',
            '派生强制异步；与 fork 实验互斥',
            'scratchpad 由 tengu_scratch 门控，worker 间持久交换知识',
          ],
          source: 'coordinatorMode.ts:29-34, 88-97, 253-270',
        },
        anchor: 'coordinator-mode',
      },
      {
        id: 'teamcreate',
        kind: 'mechanism',
        lane: 'orch',
        label: 'TeamCreate',
        badge: '唯一团队',
        loss: 0,
        hover: {
          what: '生成唯一队名、写 team file、注册清理、重置 task list 编号。',
          why: 'lead 故意不设 CLAUDE_CODE_AGENT_ID：isTeammate() 必须为 false。',
          numbers: ['一个 leader 同时只能带一个团队，重复创建直接抛错'],
          source: 'TeamCreateTool.ts:64-72, 136-140, 224-228',
        },
      },
    ],
    edges: [
      { from: 'route', to: 'fork', label: 'fork实验开', tone: 'main', hover: '缺省 subagent_type + 实验开启 → FORK_AGENT' },
      { from: 'route', to: 'worktree', label: '隔离选项', tone: 'main', hover: "isolation:'worktree' 与四条路由正交，AgentTool 自建临时 worktree" },
      { from: 'route', to: 'runagent', label: '常规/后台', tone: 'main', hover: 'shouldRunAsync 决定同步或后台异步' },
      { from: 'route', to: 'remote', label: 'remote', tone: 'muted', hover: "isolation:'remote' → CCR 远程会话；ant-only" },
      { from: 'route', to: 'backend', label: 'teammate', tone: 'main', hover: 'team_name 可解析且带 name → spawnTeammate' },
      { from: 'fork', to: 'runagent', label: '同一执行体', tone: 'main' },
      { from: 'worktree', to: 'runagent', label: '注入提示', tone: 'main', hover: 'fork+worktree 时注入路径翻译提示' },
      { from: 'backend', to: 'pane', label: '探测命中', tone: 'main' },
      { from: 'backend', to: 'inproc', label: '回退', tone: 'fallback', hover: 'auto 模式探测失败静默回退并 markInProcessFallback' },
      { from: 'pane', to: 'mailbox', label: '跨进程', tone: 'main' },
      { from: 'inproc', to: 'mailbox', label: '500ms轮询', tone: 'main' },
      { from: 'mailbox', to: 'permsync', label: '权限请求', tone: 'main' },
      { from: 'runagent', to: 'sendmsg', label: 'name注册', tone: 'main', hover: '带 name 的异步 agent 写 agentNameRegistry 供 SendMessage 路由' },
      { from: 'sendmsg', to: 'runagent', label: '停即resume', tone: 'fallback', hover: '任务停了自动 resumeAgentBackground 续跑；被驱逐则从磁盘 transcript 恢复' },
      { from: 'coordinator', to: 'route', label: '强制异步', tone: 'muted', hover: 'isCoordinator 进 shouldRunAsync；与 fork 实验互斥' },
      { from: 'teamcreate', to: 'mailbox', label: '建队', tone: 'muted' },
    ],
  },
  why: {
    problem:
      '子代理需要独立上下文避免污染主会话，但全隔离意味着每个 worker 重读文件、重建上下文，成本翻倍；全共享又会锚定错误上下文、击穿缓存、泄漏权限。多 Agent 的每个决策点都是这笔账：消息历史、readFileState、allow 规则、thinking、通信通道、worktree——代码里每一处选择都附了量化理由或具体 bug 编号。',
    tradeoffs: [
      {
        choice: 'fork 缓存共享 + 占位 tool_result',
        gaveUp: '运行时工具裁剪强制隔离',
        reason:
          'fork 子代理产出字节级相同的 API 前缀命中 prompt 缓存，工具池与父代理完全一致；「不许再 fork」只能靠 boilerplate 提示词加 isInForkChild 运行时拒绝双保险——提示词工程替代了工具裁剪，缓存一致性优先于强制力。',
      },
      {
        choice: 'mailbox 文件做跨进程通信',
        gaveUp: '共享内存消息队列',
        reason:
          'teammate 是独立进程或协程，跨进程唯一可行通道是文件系统：inbox 文件三原语构成全部通信，权限代理协议也建在其上；代价是轮询延迟与磁盘 IO，in-process 形态用 leaderPermissionBridge 模块级桥抄近道直进 leader 确认队列。',
      },
      {
        choice: 'allowedTools 整体替换 session 规则',
        gaveUp: '父批准自动继承',
        reason:
          'agentGetAppState 包一层状态访问：allowedTools 存在时整体替换 allow 规则，注释写明 parent approvals don\'t leak through，只保留 cliArg 显式授权；代价是 SDK 场景要重新声明权限，父会话里批过的「总是允许」对子代理不生效。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { id: 's1', title: '路由分发', note: 'teammate/fork/remote/常规', anchor: 'routing' },
      { id: 's2', title: '隔离执行', note: 'runAgent 独立上下文循环', anchor: 'runagent-core' },
      { id: 's3', title: '三种形态', note: 'tmux/iTerm2/in-process', anchor: 'teammate-forms' },
      { id: 's4', title: '文件通信', note: 'mailbox + 权限代理协议' },
      { id: 's5', title: '编排降级', note: 'coordinator 只留编排工具', anchor: 'coordinator-mode' },
    ],
  },
  how: [
    {
      id: 'routing',
      title: 'AgentTool：一个入口四条路由',
      explanation:
        'AgentTool（1397 行）是对模型暴露的统一入口，多 Agent 字段通过 .omit() 按 feature gate 动态裁剪，不把不可用参数暴露给模型。call() 内部一条 if 链分四条路：team_name 可解析且带 name 转 spawnTeammate；subagent_type 缺省且 fork 实验开启走 FORK_AGENT；isolation:remote 走 CCR 远程会话（ant-only，外部构建死码消除）；其余由 shouldRunAsync 决定同步或后台异步，run_in_background、background:true、coordinator 模式、fork 实验或 proactive 任一为真即异步。路由前的两条护栏本身就是拓扑约束的陈述：teammate 不能再派生 teammate（花名册扁平），in-process teammate 不能派生后台 agent（生命周期绑在 leader 进程上）。',
      code: {
        file: 'src/tools/AgentTool/AgentTool.tsx',
        lines: [272, 280],
        snippet: `    if (isTeammate() && teamName && name) {
      throw new Error('Teammates cannot spawn other teammates — the team roster is flat. To spawn a subagent instead, omit the \`name\` parameter.');
    }
    // In-process teammates cannot spawn background agents (their lifecycle is
    // tied to the leader's process). Tmux teammates are separate processes and
    // can manage their own background agents.
    if (isInProcessTeammate() && teamName && run_in_background === true) {
      throw new Error('In-process teammates cannot spawn background agents. Use run_in_background=false for synchronous subagents.');
    }`,
      },
    },
    {
      id: 'runagent-core',
      title: 'runAgent：隔离上下文的四个层面',
      explanation:
        'runAgent（973 行）是所有子代理真正的执行体，一个 AsyncGenerator，核心是给 query() 喂一套独立构造的上下文。隔离体现在四层：上下文构造上 fork 继承父消息（先 filterIncompleteToolCalls 防残缺 tool_use 触发 API 错误）、普通路径只有一条用户消息，readFileState 对 fork 克隆父缓存、对普通子代理全新空缓存；上下文瘦身只针对只读 agent——Explore/Plan 被剥掉 CLAUDE.md 与 gitStatus，注释量化理由：每周 34M+ 次派生省 5-15 Gtok；权限由 agentGetAppState 包一层，allowedTools 存在时整体替换 session 级 allow 规则；控制面 abort controller 分三支——override 优先、异步独立（ESC 不杀后台 agent）、同步共享父 controller。普通子代理 thinking 强制 disabled 控成本，fork 继承父配置命中缓存。',
      code: {
        file: 'src/tools/AgentTool/runAgent.ts',
        lines: [697, 714],
        snippet: `  // Create subagent context using shared helper
  // - Sync agents share setAppState, setResponseLength, abortController with parent
  // - Async agents are fully isolated (but with explicit unlinked abortController)
  const agentToolUseContext = createSubagentContext(toolUseContext, {
    options: agentOptions,
    agentId,
    agentType: agentDefinition.agentType,
    messages: initialMessages,
    readFileState: agentReadFileState,
    abortController: agentAbortController,
    getAppState: agentGetAppState,
    // Sync agents share these callbacks with parent
    shareSetAppState: !isAsync,
    shareSetResponseLength: true, // Both sync and async contribute to response metrics
    criticalSystemReminder_EXPERIMENTAL:
      agentDefinition.criticalSystemReminder_EXPERIMENTAL,
    contentReplacementState,
  })`,
      },
    },
    {
      id: 'fork-cache',
      title: 'fork：字节级前缀换缓存命中',
      explanation:
        'forkSubagent 回答「子代理需要父代理全部上下文时怎么避免重付一遍 token」：buildForkedMessages 克隆父 assistant 消息的全部 tool_use 块，为每个块生成内容完全一致的占位 tool_result，唯一差异是末尾追加的 per-child 指令——所有 fork 子代理因此产出字节级相同的 API 请求前缀，命中 prompt 缓存。FORK_AGENT 定义 tools:[\'*\'] 配合 useExactTools，系统提示词直接复用父代理已渲染字节而不重算（注释：重算会因 GrowthBook 冷温状态不同炸缓存）。行为约束靠写死的 boilerplate 提示词：「STOP. READ THIS FIRST」十条规则，报告 ≤500 词、Scope/Result/Key files/Files changed/Issues 五标签结构；「不许再 fork」由提示词加 isInForkChild 运行时拒绝双保险。',
      code: {
        file: 'src/tools/AgentTool/forkSubagent.ts',
        lines: [91, 93],
        snippet: `/** Placeholder text used for all tool_result blocks in the fork prefix.
 * Must be identical across all fork children for prompt cache sharing. */
const FORK_PLACEHOLDER_RESULT = 'Fork started — processing in background'`,
      },
    },
    {
      id: 'teammate-forms',
      title: 'teammate 三种形态与 mailbox',
      explanation:
        'spawnTeammate 只做转发，handleSpawn 分派：in-process 开关开则同进程起另一个 runAgent 循环；否则 detectAndGetBackend 探测 pane 后端——tmux 内永远 tmux、有 it2 用 iTerm2、否则 tmux 外部 session，auto 模式探测失败静默回退 in-process。in-process 派生时把 toolUseContext.messages 置空再传：teammate 自己用 allMessages 建历史，传父会话全文会把整段对话 pin 在内存里，/clear 和 autocompact 都释放不掉。teammate 之间不共享内存，共享文件系统：mailbox 是 teams 目录下的 per-agent inbox 文件，writeToMailbox/readUnreadMessages/markMessagesAsRead 三原语构成全部通信；权限代理协议建在其上，worker 写 pending/、leader 批准落 resolved/、worker 轮询拿走，in-process 形态用 leaderPermissionBridge 直进 leader 确认队列跳过 mailbox。',
      code: {
        file: 'src/tools/shared/spawnMultiAgent.ts',
        lines: [927, 931],
        snippet: `      // Strip messages: the teammate never reads toolUseContext.messages
      // (it builds its own history via allMessages in inProcessRunner).
      // Passing the parent's full conversation here would pin it for the
      // teammate's lifetime, surviving /clear and auto-compact.
      toolUseContext: { ...context, messages: [] },`,
      },
    },
    {
      id: 'coordinator-mode',
      title: 'coordinatorMode：纯调度者',
      explanation:
        'coordinator 模式（CLAUDE_CODE_COORDINATOR_MODE）把主 Agent 工具池砍到只剩编排工具：TeamCreate/TeamDelete/SendMessage/SyntheticOutput 从 worker 可用集中剔除，团队管理与消息成为编排者专属。258 行系统提示词接近一份多 Agent 工程手册：worker 结果以 <task-notification> XML 的 user-role 消息回来、「Workers can\'t see your conversation」所以每个 prompt 必须自包含、continue vs. spawn 按上下文重叠度决策、验证代码的 worker 必须新开 fresh eyes。与 swarm 对比很说明问题：swarm leader 自己还是完整 agent，瓶颈是 leader 上下文；coordinator 被抽掉执行工具只能派 worker、发消息、收通知，瓶颈变成消息协议带宽，所以提示词反复强调 synthesize、不要把理解外包给 worker——在为带宽不足做人工补偿。',
      code: {
        file: 'src/coordinator/coordinatorMode.ts',
        lines: [29, 34],
        snippet: `const INTERNAL_WORKER_TOOLS = new Set([
  TEAM_CREATE_TOOL_NAME,
  TEAM_DELETE_TOOL_NAME,
  SEND_MESSAGE_TOOL_NAME,
  SYNTHETIC_OUTPUT_TOOL_NAME,
])`,
      },
    },
  ],
}

export default subsystem
