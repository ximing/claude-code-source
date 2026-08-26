import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'tasks',
  title: '任务系统',
  tagline: '任务如何脱离对话独立运行？统一 Task 框架加一族异步工具',
  summary:
    '统一 TaskState 框架承载三类后台任务，配 Task 工具族、cron 调度、计划模式与文件邮箱，让工作脱离当前对话轮次独立运行',
  articleRef: { index: 19, file: '19-tasks-and-automation.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'run', title: '后台运行' },
      { id: 'done', title: '完成读取' },
      { id: 'tools', title: '模型工具' },
      { id: 'time', title: '时间触发' },
      { id: 'edge', title: '边界·团队', muted: true },
    ],
    nodes: [
      {
        id: 'shell-task',
        kind: 'mechanism',
        lane: 'run',
        label: '后台shell',
        badge: '看门狗',
        hover: {
          what: '注册后 shellCommand.background 转后台，输出自动落盘，退出码翻成终态并发通知。',
          why: '前后台共用同一条完成路径，只是 isBackgrounded 初始标志不同。',
          numbers: [
            '看门狗：每 5 秒 stat 输出文件，45 秒无增长后 tail 末 1024 字节匹配提示符正则',
            '命中后发无 <status> 标签的通知——未知 status 会被 print.ts 当成 completed',
            'Ctrl+B 可把前台命令升级后台，补挂看门狗与结果处理器',
          ],
          source: 'LocalShellTask.tsx:32, 218-293',
        },
        anchor: 'shell-watchdog',
      },
      {
        id: 'agent-task',
        kind: 'mechanism',
        lane: 'run',
        label: '本地agent',
        badge: '进度追踪',
        hover: {
          what: 'registerAsyncAgent 注册：输出文件是指向 transcript 的 symlink，父中止级联到子。',
          why: '增量汇报游标加 pendingMessages 队列在工具轮边界排空，支撑回合中途投递。',
          numbers: [
            'token 记账：input_tokens 取最新回合值，output_tokens 逐回合累加',
            '环形窗口保留最近 5 条工具活动供 UI 展示',
            '进度摘要经 emitTaskProgress 推给 SDK，仅显式开启时发送',
          ],
          source: 'LocalAgentTask.tsx:116, 483-486',
        },
        anchor: 'task-framework',
      },
      {
        id: 'remote-task',
        kind: 'mechanism',
        lane: 'run',
        label: '远程agent',
        badge: '1s轮询',
        hover: {
          what: 'CCR 云端会话，生命周期跨进程：注册写 sidecar，--resume 时重建状态并重启 1 秒轮询。',
          why: '工具回合间会短暂翻 idle，连续 5 次无日志增长且 idle 才认定稳定。',
          numbers: [
            '404 会话清理 sidecar，401 视为可恢复',
            'ultraplan/autofix-pr 每回合发 result 事件，不能驱动完成判定，显式跳过',
            '远程 review 以 <remote-review> 标签为完成信号，只扫增量保持 O(new)',
          ],
          source: 'RemoteAgentTask.tsx:442-545',
        },
      },
      {
        id: 'notify',
        kind: 'mechanism',
        lane: 'done',
        label: '完成通知',
        badge: '原子置位',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '完整记录' }],
          after: [
            { kind: 'stub', size: 3, label: '摘要' },
            { kind: 'drop', size: 7 },
          ],
        },
        hover: {
          what: '完成通知用"原子置位+条件入队"防重复：notified 已置位直接返回，否则置位后入队。',
          why: '正文是 <task-notification> XML，带 taskId、输出路径、status、摘要与 usage。',
          tradeoff: '模型先拿摘要省 token ⇄ 要看全文得再读输出文件',
          numbers: ['kill 只中止 running，置 evictAfter 给 UI 留展示宽限期'],
          source: 'LocalAgentTask.tsx:227-294',
        },
      },
      {
        id: 'output',
        kind: 'mechanism',
        lane: 'done',
        label: '阻塞读取',
        badge: '≤600s',
        loss: 1,
        hover: {
          what: 'TaskOutput 阻塞读取：每 100ms 查一次状态，任务离开 running/pending 即返回。',
          why: '已标 Deprecated，推荐直接 Read 输出文件，但阻塞实现保留。',
          numbers: [
            '参数：block 默认 true，timeout 默认 30 秒、上限 600 秒',
            'tool_result 是结构化 XML：<retrieval_status> 加 exit_code/output 等标签',
            'output 经 formatTaskOutput 截断压缩',
          ],
          source: 'TaskOutputTool.tsx:30, 121',
        },
      },
      {
        id: 'next-turn',
        kind: 'terminal',
        lane: 'done',
        label: '注入对话',
        hover: {
          what: '通知经 enqueuePendingNotification 进消息队列，下一轮注入模型上下文。',
        },
      },
      {
        id: 'v1v2-gate',
        kind: 'decision',
        lane: 'tools',
        label: 'V2开关？',
        hover: {
          what: 'TodoWrite 与 TaskCreate 互斥开启，由 isTodoV2Enabled() 一正一反门控。',
          numbers: [
            'V1=会话内 todo 清单；V2=带 owner、blocks/blockedBy 依赖和 hook 的任务系统',
          ],
          source: 'TodoWriteTool.ts:53; TaskCreateTool.ts:69',
        },
      },
      {
        id: 'task-create',
        kind: 'mechanism',
        lane: 'tools',
        label: 'V2落库',
        badge: 'hook回滚',
        hover: {
          what: '落库后执行创建 hooks，任一返回 blockingError 就 deleteTask 回滚抛错。',
          why: '回滚方式是 deleteTask 删除刚建的任务并抛错；创建成功自动展开 tasks 视图。',
          numbers: ['hook 入口 executeTaskCreatedHooks，在 createTask 落库后执行'],
          source: 'TaskCreateTool.ts:104, 116',
        },
      },
      {
        id: 'todo-v1',
        kind: 'mechanism',
        lane: 'tools',
        label: 'V1清单',
        badge: '覆盖写',
        hover: {
          what: 'call 只有一步：整个 todos 数组覆盖写入 appState.todos[todoKey]。',
          why: '主线程一次关闭 3+ 任务且无验证步骤时，结果尾部追加提醒 spawn 验证 agent。',
          numbers: [
            'key 是 agentId 或 sessionId',
            '提醒触发点选在"最后一个任务关闭、循环即将退出"',
          ],
          source: 'TodoWriteTool.ts:67, 76',
        },
      },
      {
        id: 'cron-gate',
        kind: 'decision',
        lane: 'time',
        label: '三层门控？',
        hover: {
          what: 'isKairosCronEnabled 叠三层：构建期死码消除、GrowthBook 门控、本地环境变量覆盖。',
          why: 'GrowthBook 默认 true 是有意的：拿不到配置的用户默认 false 会打断已 GA 的 /loop。',
          numbers: [
            'GB 门控 tengu_kairos_cron，5 分钟刷新窗口',
            'CLAUDE_CODE_DISABLE_CRON 本地覆盖优先',
          ],
          source: 'ScheduleCronTool/prompt.ts:36',
        },
      },
      {
        id: 'cron-create',
        kind: 'mechanism',
        lane: 'time',
        label: '定时任务',
        badge: '≤50个',
        hover: {
          what: 'validateInput 四道校验：表达式可解析、一年内有匹配、总数不超 50、teammate 禁 durable。',
          tradeoff: '避整点防机群同打 API ⇄ 用户点名整点时不可挪',
          numbers: [
            'durable 写 .claude/scheduled_tasks.json；门控关闭时静默降级会话内，不改 schema',
            '调度抖动：周期任务最晚 10%（上限 15 分钟），整点一次性最多提前 90 秒',
            '周期任务 7 天后自动过期，最后一次触发后删除',
          ],
          source: 'CronCreateTool.ts:82-133; prompt.ts:105-118',
        },
        anchor: 'cron',
      },
      {
        id: 'plan-mode',
        kind: 'mechanism',
        lane: 'edge',
        label: '计划模式',
        badge: '模式切换',
        hover: {
          what: 'EnterPlanMode 无参数：拒绝 agent 上下文调用，把权限模式切到 plan 并附行为指令。',
          why: '--channels 激活时审批对话框会挂死，入口出口一起禁用防模型进入出不来。',
          numbers: [
            'teammate 退出：plan_approval_request 写入 leader 邮箱异步批复',
            '退出恢复原模式；auto 熔断器已关则降级 default，防借退出绕过熔断',
          ],
          source: 'EnterPlanModeTool.ts:78-118; ExitPlanModeV2Tool.ts:287',
        },
        anchor: 'plan-mode',
      },
      {
        id: 'worktree',
        kind: 'mechanism',
        lane: 'edge',
        label: 'Worktree隔离',
        badge: '64字符',
        hover: {
          what: '会话中途建树隔离：先解析主仓库根 chdir 过去，嵌套 worktree 里也能正确建树。',
          why: '建好后清三类缓存：系统 prompt 段落、memory 缓存、plans 目录缓存。',
          numbers: [
            '已在 worktree 会话中直接抛错',
            'slug 校验：每段只允许字母数字点下划线短横线，总长 64 字符',
          ],
          source: 'EnterWorktreeTool.ts:79-99',
        },
      },
      {
        id: 'mailbox',
        kind: 'mechanism',
        lane: 'edge',
        label: '文件邮箱',
        badge: '1s轮询',
        hover: {
          what: '每成员一个 JSON 收件箱加同名 .lock 互斥；useInboxPoller 每秒轮询未读消息。',
          why: 'markMessagesAsRead 放在投递之后：崩溃后下轮重读，不静默丢消息。',
          tradeoff: '文件邮箱跨进程可靠 ⇄ 1 秒轮询延迟与磁盘 IO',
          numbers: [
            '权限请求桥接成完整 ToolUseConfirm 塞进 leader 队列，带 workerBadge',
            '计划审批只接受 from === team-lead，防 teammate 伪造审批',
            '去重靠 toolUseID：重读已在队列里的消息直接跳过',
          ],
          source: 'useInboxPoller.ts:107, 162-340',
        },
        anchor: 'mailbox',
      },
    ],
    edges: [
      { from: 'shell-task', to: 'notify', label: '进程结束', tone: 'main', hover: 'result promise 里先停看门狗，再按退出码翻状态、发通知、驱逐磁盘输出' },
      { from: 'agent-task', to: 'notify', label: '完成', tone: 'main' },
      { from: 'remote-task', to: 'notify', label: '稳定idle', tone: 'main', hover: '单次 idle 是工具回合间隙的假信号，连续 5 次轮询无增长才当真' },
      { from: 'notify', to: 'next-turn', label: '入队', tone: 'main', hover: 'XML 通知进消息队列，下一轮注入模型上下文' },
      { from: 'output', to: 'notify', label: '抑制通知', tone: 'muted', hover: '阻塞读到终态顺手置位 notified，抑制后续重复完成通知' },
      { from: 'agent-task', to: 'shell-task', label: '退出清扫', tone: 'fallback', hover: 'agent 退出时 killShellTasksForAgent 清扫遗留后台进程，防僵尸脚本跑十天' },
      { from: 'v1v2-gate', to: 'task-create', label: 'V2开', tone: 'main' },
      { from: 'v1v2-gate', to: 'todo-v1', label: 'V1', tone: 'main', hover: '两套清单互斥开启，由 isTodoV2Enabled 切换' },
      { from: 'cron-gate', to: 'cron-create', label: '通过', tone: 'main' },
      { from: 'cron-create', to: 'next-turn', label: '到点触发', tone: 'main', hover: 'REPL 空闲时才触发；整点任务加抖动错峰' },
      { from: 'mailbox', to: 'next-turn', label: '空闲直投', tone: 'muted', hover: '空闲且无对话框时直接作为新回合提交；忙时入 AppState.inbox 队列补投' },
      { from: 'plan-mode', to: 'mailbox', label: '计划审批', tone: 'muted', hover: 'teammate 退出计划模式把审批请求写进 leader 邮箱，异步批复' },
    ],
  },
  why: {
    problem:
      '单轮对话装不下真实工作：长构建要后台跑、子 agent 要异步汇报、定时任务要脱离会话触发、团队要跨进程通信。难点不在起个后台进程，而在生命周期管理——状态机、完成通知防重复、僵尸进程清扫、远程会话跨进程恢复，以及模型读取结果时的阻塞与截断，每一环都有会咬人的边角。',
    tradeoffs: [
      {
        choice: '统一 TaskState 联合类型',
        gaveUp: '每类任务各自一套状态',
        reason:
          '7 种后台执行体共用一个联合类型与单一 isBackgroundTask 谓词，前台/后台靠 isBackgrounded 标志区分、共用同一条完成路径；代价是联合类型字段不断膨胀（LocalAgentTaskState 字段最多），类型守卫散落各处，新增任务种类要过一遍所有分派点。',
      },
      {
        choice: '通知原子置位 + 全文落盘',
        gaveUp: '完成后直接把全文塞回上下文',
        reason:
          '通知只带摘要与输出路径，全文留磁盘，模型要看再 Read——省 token 且天然防重复通知；代价是多一次读取往返，且 notified 标志要靠"原子置位+条件入队"维护，TaskOutput 读到终态也得顺手置位，状态一致性靠纪律而非事务。',
      },
      {
        choice: 'cron 三层门控 + 静默降级',
        gaveUp: '单一开关硬校验',
        reason:
          'AGENT_TRIGGERS 构建期死码消除、GrowthBook 默认 true（照顾拿不到配置的 Bedrock/Vertex 用户）、本地环境变量兜底；durable 门控关闭时静默降级会话内而不改 schema，模型不会因门控中途翻转看到校验错误；代价是开关语义分散在三处，排查"为什么没触发"要按层往下查。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { title: '注册任务', note: '三类后台任务统一注册为 TaskState', anchor: 'task-framework' },
      { title: '后台运行', note: '输出落盘，看门狗盯停滞，远程 1 秒轮询', anchor: 'shell-watchdog' },
      { title: '完成通知', note: '原子置位防重复，XML 通知下轮注入', anchor: 'task-framework' },
      { title: '阻塞读取', note: 'TaskOutput 100ms 轮询等终态' },
      { title: '异步触发', note: 'cron 定时、邮箱消息注入新回合', anchor: 'cron' },
    ],
  },
  how: [
    {
      id: 'task-framework',
      title: '统一任务框架与后台判定',
      explanation:
        '所有后台执行体抽象为 TaskState 联合类型，共 7 种：本地 shell、本地 agent、远程 agent、进程内 teammate、本地 workflow、MCP monitor、Dream 任务。是否计入后台任务指示器由单一谓词 isBackgroundTask 判定：status 必须是 running 或 pending，且 isBackgrounded 不为 false——前台运行中的任务即使 running 也不进后台 pill，这个标志把前台执行与后台执行区分开。三类主要任务共用同一套生命周期：注册（本地 agent 走 registerAsyncAgent，把输出文件初始化成指向 transcript 的 symlink，父 abort controller 级联中止子 agent）、运行期进度统计（ProgressTracker 区分 input/output token 记账，环形窗口保留最近 5 条工具活动）、完成通知（原子置位防重复）。远程任务额外有 sidecar 持久化，--resume 时重建状态并重启轮询。',
      code: {
        file: 'src/tasks/types.ts',
        lines: [31, 46],
        snippet: `/**
 * Check if a task should be shown in the background tasks indicator.
 * A task is considered a background task if:
 * 1. It is running or pending
 * 2. It has been explicitly backgrounded (not a foreground task)
 */
export function isBackgroundTask(task: TaskState): task is BackgroundTaskState {
  if (task.status !== 'running' && task.status !== 'pending') {
    return false
  }
  // Foreground tasks (isBackgrounded === false) are not yet "background tasks"
  if ('isBackgrounded' in task && task.isBackgrounded === false) {
    return false
  }
  return true
}`,
      },
    },
    {
      id: 'shell-watchdog',
      title: '停滞看门狗与前后台同构',
      explanation:
        '后台命令慢不是事（长构建、git log -S），卡在交互式提示符上等键盘输入才需要告诉模型。看门狗每 5 秒 stat 一次输出文件，45 秒无增长后 tail 最后 1024 字节，用一组正则匹配末行。命中后发的通知刻意不带 <status> 标签——print.ts 把 <status> 当终态信号，未知值会落到 completed，会错误关闭 SDK 消费者眼中的任务。通知里直接附修复建议：kill 掉改用管道输入（echo y | command），诊断和修复写在同一条里。前台命令按 Ctrl+B 升级后台时补挂看门狗与结果处理器，前后台共用同一条完成路径，只是 isBackgrounded 初始值不同。',
      code: {
        file: 'src/tasks/LocalShellTask/LocalShellTask.tsx',
        lines: [32, 38],
        snippet: `const PROMPT_PATTERNS = [/\\(y\\/n\\)/i,
// (Y/n), (y/N)
/\\[y\\/n\\]/i,
// [Y/n], [y/N]
/\\(yes\\/no\\)/i, /\\b(?:Do you|Would you|Shall I|Are you sure|Ready to)\\b.*\\? *$/i,
// directed questions
/Press (any key|Enter)/i, /Continue\\?/i, /Overwrite\\?/i];`,
      },
    },
    {
      id: 'cron',
      title: '三层门控与机群调度纪律',
      explanation:
        'cron 总开关 isKairosCronEnabled 叠三层：构建期 feature(AGENT_TRIGGERS) 死码消除、运行时 GrowthBook tengu_kairos_cron（5 分钟刷新）、本地 CLAUDE_CODE_DISABLE_CRON 覆盖。GrowthBook 默认 true 是有意的：Bedrock/Vertex 和禁遥测用户拿不到 GB 配置，默认 false 会直接打断已 GA 的 /loop。validateInput 做四道校验：表达式可解析、未来一年内有匹配、总数不超 50、teammate 禁 durable（teammate 不跨会话，durable cron 重启后成孤儿）；durable 门控关闭时静默降级为会话内任务而不改 schema，模型不会看到校验错误。prompt 里还有面向机群的引导：避开 :00/:30 整点防全球用户同时打 API；调度器自身加确定性抖动，周期任务 7 天后自动过期。',
      code: {
        file: 'src/tools/ScheduleCronTool/prompt.ts',
        lines: [36, 45],
        snippet: `export function isKairosCronEnabled(): boolean {
  return feature('AGENT_TRIGGERS')
    ? !isEnvTruthy(process.env.CLAUDE_CODE_DISABLE_CRON) &&
        getFeatureValue_CACHED_WITH_REFRESH(
          'tengu_kairos_cron',
          true,
          KAIROS_CRON_REFRESH_MS,
        )
    : false
}`,
      },
    },
    {
      id: 'plan-mode',
      title: '计划模式的状态切换',
      explanation:
        'EnterPlanMode 没有输入参数，call 做两件事：拒绝 agent 上下文调用（子 agent 不能自行进入计划模式），然后把权限模式切到 plan；prepareContextForPlanMode 处理用户默认模式为 auto 时的分类器激活副作用，工具结果里直接附行为指令 DO NOT write or edit any files yet。两个工具的 isEnabled 都有一道 channels 门：--channels 激活时用户在 Telegram/Discord 上，审批对话框会挂死，入口出口一起禁用，防模型进入出不来。退出路径分三类：teammate 把 plan_approval_request 写入 leader 邮箱异步批复；普通用户 checkPermissions 返回 ask 弹确认框；主流程恢复进入前的 prePlanMode——若原模式是 auto 但分类器熔断器已关，降级回 default 并弹通知，防止借退出计划模式绕过熔断器。',
      code: {
        file: 'src/tools/EnterPlanModeTool/EnterPlanModeTool.ts',
        lines: [88, 94],
        snippet: `    context.setAppState(prev => ({
      ...prev,
      toolPermissionContext: applyPermissionUpdate(
        prepareContextForPlanMode(prev.toolPermissionContext),
        { type: 'setMode', mode: 'plan', destination: 'session' },
      ),
    }))`,
      },
    },
    {
      id: 'mailbox',
      title: '文件邮箱与权限桥接',
      explanation:
        '多 agent 团队的异步通信走文件邮箱：每成员一个 JSON 收件箱（~/.claude/teams/{team}/inboxes/{agent}.json），写入侧用同名 .lock 文件互斥。useInboxPoller 每秒轮询未读消息，轮询身份由 getAgentNameToPoll 决定——进程内 teammate 返回 undefined（走自己的共享上下文，双轮询会路由错乱）。读到消息后按类型分桶，权限请求不是转发文本，而是构造完整 ToolUseConfirm 塞进 leader 的确认队列（带 workerBadge），让 tmux 里的 worker 得到和进程内 teammate 完全相同的权限 UI；allow/reject/abort 经邮箱回写请求方。计划审批响应只接受 from === team-lead，防 teammate 伪造审批。markMessagesAsRead 刻意放在投递或可靠入队之后：崩溃则下轮重读，不静默丢消息。',
      code: {
        file: 'src/hooks/useInboxPoller.ts',
        lines: [860, 864],
        snippet: `    // Mark messages as read only after they have been successfully delivered
    // or reliably queued in AppState. This prevents permanent message loss
    // when the session is busy — if we crash before this point, the messages
    // will be re-read on the next poll cycle instead of being silently dropped.
    markRead()`,
      },
    },
  ],
}

export default subsystem
