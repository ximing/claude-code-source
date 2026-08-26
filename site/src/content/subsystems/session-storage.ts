import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'session-storage',
  title: '会话持久化',
  tagline: '会话存哪、怎么恢复？一个 JSONL 只追加，读时重建一切',
  summary:
    '一个 append-only JSONL 承载全部会话状态：三级缓冲写入、读时沿 parentUuid 重建、stat 优先列表、git bundle 跨机迁移',
  articleRef: { index: 17, file: '17-session-storage-and-resume.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'write', title: '写入落盘' },
      { id: 'read', title: '读回重建' },
      { id: 'list', title: '会话列表' },
      { id: 'move', title: '迁移·并发', muted: true },
    ],
    nodes: [
      {
        id: 'buffer',
        kind: 'mechanism',
        lane: 'write',
        label: '三级缓冲',
        badge: '100ms批写',
        loss: 0,
        hover: {
          what: 'sessionFile 未建先进 pendingEntries；写队列 100ms 批量 drain。',
          why: 'Project 单例只是写优化，崩溃不丢已落盘数据。',
          numbers: [
            '首条 user/assistant 消息才 materializeSessionFile——只 /rename 不产生空会话文件',
            '单 chunk 上限 100MB',
          ],
          source: 'sessionStorage.ts:559-568, 976-991',
        },
        anchor: 'write-path',
      },
      {
        id: 'sidechain',
        kind: 'decision',
        lane: 'write',
        label: '子代理?',
        hover: {
          what: '按 isSidechain 路由：主会话写 session 文件，子代理写 agent-<id>.jsonl。',
          why: 'fork 继承消息共享 UUID，对主集合去重会让恢复的 fork 只剩 10KB 而非 85KB。',
          source: 'sessionStorage.ts:1224-1245, 1408',
        },
      },
      {
        id: 'jsonl',
        kind: 'stage',
        lane: 'write',
        label: 'JSONL 追加',
        badge: '0o600',
        hover: {
          what: '每条记录一行，append-only 不改写；环境戳盖在 spread 之后。',
          numbers: [
            '戳字段必须在 spread 后：fork 旧消息若带旧 sessionId，content-replacement 查找全部落空',
            '目录名 sanitize：非字母数字替换为 -，超长截断加 hash 后缀',
          ],
          source: 'sessionStorage.ts:1039-1064, 634-643',
        },
        anchor: 'write-path',
      },
      {
        id: 'metadata',
        kind: 'mechanism',
        lane: 'write',
        label: '元数据补尾',
        badge: '64KB窗',
        loss: 1,
        hover: {
          what: '轻量读取只看文件尾 64KB；退出时 cleanup 先 flush 再把标题/标签重写追加到末尾。',
          numbers: [
            '读侧永远优先 customTitle——用户改名赢过 AI 标题，与追加顺序无关',
            'AI 标题：Haiku 取对话尾部 1000 字符生成 3-7 词标题',
          ],
          source: 'sessionStorage.ts:449-462, 2617-2673；sessionTitle.ts:56-68',
        },
        anchor: 'metadata',
      },
      {
        id: 'tombstone',
        kind: 'mechanism',
        lane: 'write',
        label: '墓碑删除',
        badge: '50MB上限',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10 }],
          after: [
            { kind: 'keep', size: 9 },
            { kind: 'drop', size: 1, label: '截断' },
          ],
        },
        hover: {
          what: '快路径在尾 64KB 窗口字节级搜 uuid，命中即 ftruncate 截断补写。',
          tradeoff: '慢路径整文件重写 ⇄ 超 50MB 直接跳过防 OOM',
          source: 'sessionStorage.ts:121-123, 871-951',
        },
        anchor: 'metadata',
      },
      {
        id: 'skip',
        kind: 'decision',
        lane: 'read',
        label: '>5MB?',
        hover: {
          what: '超 5MB 阈值不全文解析：fd 层前向读，compact boundary 前字节直接截掉。',
          numbers: [
            '动机：151MB 会话 84% 是过期 attribution-snapshot，RSS 316MB→约 155MB',
            'boundary 前的会话级元数据用字节级扫描补回',
          ],
          source: 'sessionStorage.ts:3521-3555',
        },
        anchor: 'chain',
      },
      {
        id: 'walk',
        kind: 'mechanism',
        lane: 'read',
        label: '反向走链',
        loss: 0,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '全文件' }],
          after: [
            { kind: 'keep', size: 4, label: '链上行' },
            { kind: 'drop', size: 6, label: '死分支' },
          ],
        },
        hover: {
          what: '解析前从文件尾部字节扫描找最新叶子，沿 parentUuid 字节层反走，只放行链上行。',
          numbers: ['preservedSegment 的 boundary 例外：须全量解析后内存接回，预解析走链会当孤儿丢掉'],
          source: 'sessionStorage.ts:3306, 3561-3579',
        },
        anchor: 'chain',
      },
      {
        id: 'orphan',
        kind: 'mechanism',
        lane: 'read',
        label: '孤儿接回',
        loss: 0,
        hover: {
          what: '并行 tool_use 的多条 assistant 共享 message.id，单链遍历丢兄弟分支，此 pass 接回。',
          source: 'sessionStorage.ts:2096-2122',
        },
      },
      {
        id: 'adopt',
        kind: 'terminal',
        lane: 'read',
        label: '接管就绪',
        hover: {
          what: '按序 switchSession、restore 元数据与 worktree，最后 adopt 旧会话文件。',
          numbers: ['adopt 直接指向旧文件而非惰性重建：-c -n foo 后直接退出会丢标题'],
          source: 'sessionRestore.ts:409-488；sessionStorage.ts:1509-1534',
        },
        anchor: 'chain',
      },
      {
        id: 'logs',
        kind: 'mechanism',
        lane: 'list',
        label: '渐进富化',
        badge: '前50条',
        loss: 0,
        bars: {
          before: [{ kind: 'stub', size: 10, label: 'stat' }],
          after: [
            { kind: 'keep', size: 5, label: '富化50' },
            { kind: 'stub', size: 5 },
          ],
        },
        hover: {
          what: '先纯 stat 按 mtime 降序，只富化前 50 条，滚动到底再取下一批；富化只读头尾各 64KB。',
          numbers: [
            'SDK 预算：1000 会话 ≈ 1000 次 stat + 约 20 次内容读',
            'firstPrompt 提取跳过 XML 标签开头与中断标记',
          ],
          source: 'sessionStorage.ts:4086-4108, 4577；listSessionsImpl.ts:79-149, 439-454',
        },
        anchor: 'resume-list',
      },
      {
        id: 'pick',
        kind: 'decision',
        lane: 'list',
        label: '怎么命中?',
        hover: {
          what: '无参数弹选择器；合法 UUID 按 mtime 取最新；查不到退到文件名找；最后按自定义标题精确匹配，多命中报错。',
          numbers: ['选择器排除 sidechain 与当前会话自身'],
          source: 'resume.tsx:191-193, 222-273',
        },
      },
      {
        id: 'teleport',
        kind: 'mechanism',
        lane: 'move',
        label: 'git bundle',
        badge: '三级降级',
        loss: 2,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '--all' }],
          after: [
            { kind: 'keep', size: 5, label: '快照' },
            { kind: 'drop', size: 5, label: '历史' },
          ],
        },
        hover: {
          what: 'stash create 把未提交改动变可达对象，bundle --all 上传，远程从 bundle clone。',
          numbers: ['降级链：--all 超 100MB 退 HEAD，再大 squash 成无父单提交树快照——丢历史保内容'],
          source: 'gitBundle.ts:46-104, 152-292',
        },
        anchor: 'teleport',
      },
      {
        id: 'xproj',
        kind: 'decision',
        lane: 'move',
        label: '跨项目?',
        hover: {
          what: '同 repo worktree 直接恢复；异项目生成 cd + claude --resume 命令到剪贴板。',
          why: 'sessionless 推论：会话与 cwd 强绑定，跨项目靠换进程，不在进程内搬状态。',
          source: 'crossProjectResume.ts:30-75',
        },
      },
      {
        id: 'pid',
        kind: 'mechanism',
        lane: 'move',
        label: 'PID 注册表',
        badge: '探活清扫',
        loss: 0,
        hover: {
          what: '每个顶层会话注册 sessions/<pid>.json，退出删除；遍历探活，死进程残留清扫。',
          numbers: [
            'WSL 跳过清扫：跨 Windows/WSL 共享配置目录时 PID 探测会误杀活会话',
            '--resume 切 sessionId 时经 onSessionSwitch 同步改 PID 文件',
          ],
          source: 'concurrentSessions.ts:59-109, 168-204',
        },
      },
    ],
    edges: [
      { from: 'buffer', to: 'sidechain', label: '写消息', tone: 'main' },
      { from: 'sidechain', to: 'jsonl', label: '按路由分文件', tone: 'main', hover: '主会话进 session 文件，子代理进 subagents/ 下独立 JSONL' },
      { from: 'jsonl', to: 'metadata', label: '退出补尾', tone: 'main', hover: '防止标题行被顶出尾 64KB 读取窗口' },
      { from: 'jsonl', to: 'tombstone', label: '删消息', tone: 'muted', hover: 'append-only 文件里唯一的"改写"操作：尾部字节截断' },
      { from: 'jsonl', to: 'skip', label: '恢复读取', tone: 'main' },
      { from: 'skip', to: 'walk', label: '是·截前段', tone: 'main', hover: 'compact boundary 前的字节不进入解析器' },
      { from: 'skip', to: 'walk', label: '否·全文读', tone: 'main' },
      { from: 'walk', to: 'orphan', label: '修补孤儿', tone: 'main' },
      { from: 'orphan', to: 'adopt', label: '链就绪', tone: 'main' },
      { from: 'logs', to: 'pick', label: '选会话', tone: 'main' },
      { from: 'pick', to: 'adopt', label: '同一流程', tone: 'main', hover: '交互恢复与 CLI 恢复走同一套 switchSession/restore/adopt' },
      { from: 'teleport', to: 'jsonl', label: '落成JSONL', tone: 'muted', hover: 'hydrateRemoteSession 把远程日志整体写成本地 JSONL，之后增量双写' },
      { from: 'xproj', to: 'adopt', label: '换进程', tone: 'muted', hover: '不同项目生成 cd + --resume 命令，新目录起新进程' },
      { from: 'pid', to: 'adopt', label: '切换同步', tone: 'muted', hover: 'onSessionSwitch 把 PID 文件里的 sessionId 一并改掉，否则 claude ps 读错' },
    ],
  },
  why: {
    problem:
      '会话状态存哪、进程挂了怎么办？Claude Code 没有会话数据库，也没有 checkpoint 快照服务：一个会话的全部状态（消息、工具结果、文件历史、标题、标签、worktree）都落在本地一个 JSONL 里，每行一条记录，只追加不改写。进程本身不持有任何不可重建的状态，--resume、--continue、teleport 都是同一个文件的三种读法。难点在于文件会变大变乱——大文件、fork 死分支、并行 tool_use 孤儿、压缩边界——读取侧必须在不解析全文的前提下重建唯一正确的消息链。',
    tradeoffs: [
      {
        choice: 'append-only JSONL 单文件',
        gaveUp: '会话数据库与快照服务',
        reason:
          '文件是唯一事实来源，进程随时可弃，恢复不依赖任何服务，并发协调用 PID 文件加探活就够；代价是"删除/修改"这类需要改写历史的操作只能绕路——tombstone 靠尾部 64KB 窗口内的字节截断，元数据靠退出时重写追加到尾窗，都是为绕过不可改写性设计的补丁。',
      },
      {
        choice: '惰性建文件 + 批量写队列',
        gaveUp: '每条消息即时落盘',
        reason:
          'pendingEntries 等第一条 user/assistant 消息才物化文件，纯元数据操作（只执行 /rename）不产生空会话；100ms 定时器批量 drain 控制写放大；代价是崩溃窗口内可能丢掉最近一批缓冲写入——Project 单例只是写优化，不是事实来源。',
      },
      {
        choice: '读时重建 + 跳过大文件',
        gaveUp: '加载即全量解析',
        reason:
          '>5MB 的文件在 fd 层截掉 compact boundary 前的字节，解析前再沿 parentUuid 字节层反走链只留链上行——151MB 会话 RSS 从 316MB 降到约 155MB；代价是读取逻辑复杂度：preservedSegment 接回、并行 tool_use 孤儿修补、legacy progress 桥接，每个都是专门的修补 pass。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { title: '消息缓冲', note: 'pendingEntries 等首条消息', anchor: 'write-path' },
      { title: '追加 JSONL', note: '100ms 批写，0o600 权限', anchor: 'write-path' },
      { title: '读回走链', note: '大文件截前段，字节层反走', anchor: 'chain' },
      { title: '修补接管', note: '接回孤儿，switchSession 恢复', anchor: 'chain' },
      { title: '列表迁移', note: 'stat 排序富化，bundle 跨机', anchor: 'resume-list' },
    ],
  },
  how: [
    {
      id: 'write-path',
      title: '写路径：三级缓冲与惰性建文件',
      explanation:
        '写入由进程级 Project 单例管理，三级缓冲：sessionFile 为 null 时记录先进 pendingEntries 内存，第一条 user/assistant 消息触发 materializeSessionFile() 才落盘——只执行 /rename 这类纯元数据操作不会产生空会话文件；之后进每文件写队列 writeQueues，100ms 定时器批量 drain，单 chunk 上限 100MB；appendToFile 用 fsAppendFile 以 0o600 权限追加。每条 TranscriptMessage 盖环境戳（sessionId/cwd/gitBranch/version/userType/entrypoint），注释强调戳字段必须放在 spread 之后：--fork-session 复制旧消息时若带着旧 sessionId，content-replacement 记录按新 sessionId 查找会全部落空。主会话与子代理写不同文件，sidechain 写入跳过主集合的去重——fork 继承的父消息与主 transcript 共享 UUID，若去重，恢复的 fork 只剩 10KB 而非完整的 85KB 继承上下文。',
      code: {
        file: 'src/utils/sessionStorage.ts',
        lines: [559, 568],
        snippet: `  // Per-file write queues. Each entry carries a resolve callback so
  // callers of enqueueWrite can optionally await their specific write.
  private writeQueues = new Map<
    string,
    Array<{ entry: Entry; resolve: () => void }>
  >()
  private flushTimer: ReturnType<typeof setTimeout> | null = null
  private activeDrain: Promise<void> | null = null
  private FLUSH_INTERVAL_MS = 100
  private readonly MAX_CHUNK_BYTES = 100 * 1024 * 1024`,
      },
    },
    {
      id: 'chain',
      title: '恢复：从 JSONL 反向走链',
      explanation:
        '恢复入口 loadTranscriptFile。文件超 5MB（SKIP_PRECOMPACT_THRESHOLD）不走全文解析：readTranscriptForLoad 在 fd 层单次前向分块读，compact boundary 之前的字节直接截掉，boundary 前的会话级元数据再用字节级扫描补回——注释给的动机是一个 151MB、84% 是过期 attribution-snapshot 的会话，旧路径 RSS 卡在 316MB，新路径约 155MB。解析前 walkChainBeforeParse 还从文件尾部字节扫描找最新非 sidechain 叶子，沿 parentUuid 在字节层反向走链，只放行链上的行进解析器；带 preservedSegment 的 boundary 例外，须全量解析后由 applyPreservedSegmentRelinks 在内存接回。解析后 buildConversationChain 反走到根，recoverOrphanedParallelToolResults 把流式并行 tool_use 产生的孤儿 tool_result 接回兄弟分支。最后 processResumedConversation 按序接管：switchSession、resetSessionFilePointer、restore 元数据与 worktree、adoptResumedSessionFile 直接指向旧文件——否则 -c -n foo 之后直接退出会丢掉标题。',
      code: {
        file: 'src/utils/sessionStorage.ts',
        lines: [3572, 3579],
        snippet: `    if (
      !opts?.keepAllLeaves &&
      !hasPreservedSegment &&
      !isEnvTruthy(process.env.CLAUDE_CODE_DISABLE_PRECOMPACT_SKIP) &&
      buf.length > SKIP_PRECOMPACT_THRESHOLD
    ) {
      buf = walkChainBeforeParse(buf)
    }`,
      },
    },
    {
      id: 'resume-list',
      title: '/resume 列表：stat 优先，渐进富化',
      explanation:
        '/resume 的列表不能为每个会话解析整个 JSONL。loadSameRepoMessageLogsProgressive 先对所有 .jsonl 纯 stat 按 mtime 降序排，enrichLogs 只富化前 50 条（INITIAL_ENRICH_COUNT），滚动到底再取下一批；富化本身也只读头尾各 64KB（LITE_READ_BUF_SIZE），从头部提 firstPrompt，从尾部提 customTitle、lastPrompt、gitBranch。firstPrompt 的提取要跳过无意义首条：以小写 XML 标签开头的消息（IDE 上下文、hook 输出、任务通知）和中断标记由一个通用正则过滤，避免维护永远落后于新通知类型的白名单。SDK 侧 listSessionsImpl 写明预算：带 limit 时先做 stat-only 排序，1000 个会话的目录只需约 1000 次 stat + 约 20 次内容读。/resume 命中分三路：无参数弹选择器、UUID 按 mtime 取最新、自定义标题精确匹配（多命中报错）；选择器排除 sidechain 与当前会话自身。',
      code: {
        file: 'src/utils/listSessionsImpl.ts',
        lines: [439, 454],
        snippet: `export async function listSessionsImpl(
  options?: ListSessionsOptions,
): Promise<SessionInfo[]> {
  const { dir, limit, offset, includeWorktrees } = options ?? {}
  const off = offset ?? 0
  // Only stat when we need to sort before reading (won't read all anyway).
  // limit: 0 means "no limit" (see applySortAndLimit), so treat it as unset.
  const doStat = (limit !== undefined && limit > 0) || off > 0

  const candidates = dir
    ? await gatherProjectCandidates(dir, includeWorktrees ?? true, doStat)
    : await gatherAllCandidates(doStat)

  if (!doStat) return readAllAndSort(candidates)
  return applySortAndLimit(candidates, limit, off)
}`,
      },
    },
    {
      id: 'metadata',
      title: '元数据尾窗与 tombstone',
      explanation:
        '元数据记录（custom-title、ai-title、tag、worktree-state 等）各自一行、后者覆盖前者，但 readLiteMetadata 这类轻量读取只看文件末尾 64KB：/rename 之后若又追加大量消息，custom-title 行会被顶出窗口。解法是退出时的 cleanup handler 先 flush 写队列，再 reAppendSessionMetadata() 把缓存的标题、标签重新追加到文件末尾，保证它们总落在尾窗口内。读侧永远优先 customTitle——无论追加顺序如何，用户改名都赢过 AI 标题；AI 标题由 generateSessionTitle 调 Haiku 生成，取对话尾部 1000 字符，JSON schema 约束输出 3-7 词的 sentence-case 标题。删除走 removeMessageByUuid 的 tombstone：快路径只在尾 64KB 窗口里字节级搜 uuid，命中即 ftruncate 截断再补写尾部；慢路径整文件重写，但文件超 50MB 直接跳过防 OOM。',
    },
    {
      id: 'teleport',
      title: 'teleport 与并发：git bundle 与 PID 文件',
      explanation:
        'teleport 的关键不是搬 transcript，而是搬 git 状态。本地到远程：createAndUploadGitBundle 先 git stash create + update-ref refs/seed/stash 把未提交改动变成可达对象，再 git bundle create --all 打包上传，远程容器从 bundle clone 而非 GitHub，拿到调用者的精确本地状态；bundle 有三级降级——--all 超 100MB 退到 HEAD，再大就 squash 成单个无父提交的树快照，丢掉历史但保住内容。远程到本地：先校验 OAuth token 与当前目录是否该 repo 的 checkout，teleportFromSessionsAPI 拉远程 transcript、checkout 远程分支，hydrateRemoteSession 把远程日志整体写成本地 JSONL，之后增量写入同时走本地文件和远程同步。并发会话另走 ~/.claude/sessions/<pid>.json：每个顶层会话注册一行，退出删除，countConcurrentSessions 探活并清扫死进程残留——但 WSL 上跳过清扫，跨 Windows/WSL 共享配置目录时 PID 探测会误杀活会话。跨项目恢复则生成 cd + claude --resume 命令复制到剪贴板，靠换进程完成，不在进程内搬状态。',
      code: {
        file: 'src/utils/teleport/gitBundle.ts',
        lines: [46, 58],
        snippet: `// Bundle --all → HEAD → squashed-root. HEAD drops side branches/tags but
// keeps full current-branch history. Squashed-root is a single parentless
// commit of HEAD's tree (or the stash tree if WIP exists) — no history,
// just the snapshot. Receiver needs refs/seed/root handling for that tier.
async function _bundleWithFallback(
  gitRoot: string,
  bundlePath: string,
  maxBytes: number,
  hasStash: boolean,
  signal: AbortSignal | undefined,
): Promise<BundleCreateResult> {
  // --all picks up refs/seed/stash; HEAD needs it explicit.
  const extra = hasStash ? ['refs/seed/stash'] : []`,
      },
    },
  ],
}

export default subsystem
