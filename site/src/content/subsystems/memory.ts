import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'memory',
  title: 'memory 记忆系统',
  tagline: '记忆怎么跨会话留住？Markdown 文件加多个后台代理分工',
  summary:
    'Markdown 文件即记忆：MEMORY.md 索引常驻上下文，Sonnet 选择器按需召回，extractMemories / autoDream / teamMemorySync 分头负责写入、整理与共享',
  articleRef: { index: 10, file: '10-memory-system.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'store', title: '存储' },
      { id: 'recall', title: '召回' },
      { id: 'write', title: '写入' },
      { id: 'dream', title: '整理' },
      { id: 'team', title: '共享', muted: true },
    ],
    nodes: [
      {
        id: 'memdir',
        kind: 'stage',
        lane: 'store',
        label: '记忆目录',
        hover: {
          what: '默认落在 projects/<git根>/memory/，支持环境变量与可信 settings 覆盖。',
          why: '项目级 settings 被刻意排除——防恶意仓库把记忆目录指向 ~/.ssh。',
          numbers: [
            '三级覆盖：环境变量 → autoMemoryDirectory（仅可信来源）→ git 根推导',
            'validateMemoryPath 拒绝相对/根/UNC/含 null 字节路径',
            '记忆目录同时充当文件写入工具的豁免白名单根',
          ],
          source: 'paths.ts:109-150, 223-235',
        },
      },
      {
        id: 'index-md',
        kind: 'mechanism',
        lane: 'store',
        label: 'MEMORY.md',
        badge: '200行25K',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '索引全量' }],
          after: [
            { kind: 'keep', size: 8, label: '≤200行' },
            { kind: 'drop', size: 2 },
          ],
        },
        hover: {
          what: '无条件注入系统提示词的索引文件，超 200 行或 25KB 被截断并附 WARNING。',
          why: '200 行×约 125 字符是 p97 分位；字节上限专抓"行数没超但单行超长"的索引。',
          tradeoff: '常驻上下文换 O(1) 索引 ⇄ 每条一行、约 150 字符以内',
          numbers: [
            '格式：- [Title](file.md) — one-line hook',
            'p100 曾观察到 197KB 但不足 200 行的索引',
            '截断 WARNING 指引模型把细节挪进 topic 文件',
          ],
          source: 'memdir.ts:34-38, 57-103',
        },
        anchor: 'memdir-index',
      },
      {
        id: 'types4',
        kind: 'mechanism',
        lane: 'store',
        label: '四类记忆',
        badge: '封闭集',
        hover: {
          what: 'user/feedback/project/reference 封闭四类；description 供未来召回判断相关性。',
          why: 'WHAT_NOT_TO_SAVE 排除可从项目状态推导的内容：代码模式、git 历史等。',
          numbers: [
            'feedback/project 正文结构：规则 + **Why:** + **How to apply:**',
            'TRUSTING_RECALL：记忆说 X 存在 ≠ X 现在存在，先验证',
          ],
          source: 'memoryTypes.ts:14-19, 183-195',
        },
        anchor: 'memdir-index',
      },
      {
        id: 'scan',
        kind: 'mechanism',
        lane: 'recall',
        label: '扫描清单',
        badge: '≤200个',
        hover: {
          what: '扫描目录所有 .md 的 frontmatter（排除 MEMORY.md），最多 200 个、按 mtime 倒序。',
          source: 'memoryScan.ts:35-77',
        },
      },
      {
        id: 'select',
        kind: 'mechanism',
        lane: 'recall',
        label: 'Sonnet 选择',
        badge: '挑≤5个',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '候选清单' }],
          after: [
            { kind: 'keep', size: 4, label: '≤5个' },
            { kind: 'drop', size: 6 },
          ],
        },
        hover: {
          what: 'side query 让 Sonnet 从清单挑最多 5 个"明确有用"的文件，结果再按真实文件名过滤。',
          why: '拿不准就不选；在用工具的纯文档不选，但警告坑点恰恰此时最重要。',
          tradeoff: '小模型选相关性 ⇄ 拿不准时宁可漏召回',
          numbers: [
            'validFilenames 过滤，防模型幻觉出不存在的文件',
            '预取与主流程并行，没就绪就跳过、下一轮再试',
          ],
          source: 'findRelevantMemories.ts:39-75, 129-130',
        },
        anchor: 'recall',
      },
      {
        id: 'age',
        kind: 'mechanism',
        lane: 'recall',
        label: '陈旧度警告',
        hover: {
          what: 'mtime 转成 "N days ago"；超一天的记忆附警告：断言前先对当前代码验证。',
          why: '模型不擅长日期算术，原始 ISO 时间戳不会触发陈旧度推理。',
          source: 'memoryAge.ts:15-20, 33-42',
        },
      },
      {
        id: 'inject',
        kind: 'terminal',
        lane: 'recall',
        label: '附件注入',
        hover: {
          what: '以 relevant_memories 附件注入；同轮已展示的文件被 alreadySurfaced 过滤。',
          source: 'attachments.ts:2231-2234, 2327-2332',
        },
      },
      {
        id: 'mutex',
        kind: 'decision',
        lane: 'write',
        label: '主代理写过？',
        hover: {
          what: '本轮 assistant 消息里有指向 auto-mem 路径的 Write/Edit tool_use 吗？',
          why: '主代理与后台提取代理在每轮上互斥，避免双写。',
          source: 'extractMemories.ts:121-148',
        },
        anchor: 'extract',
      },
      {
        id: 'fork',
        kind: 'mechanism',
        lane: 'write',
        label: 'fork 提取',
        badge: '≤5轮',
        loss: 1,
        hover: {
          what: '每轮结束 fire-and-forget 触发 forked agent，共享父对话 prompt cache。',
          why: '提示词配合轮次预算：第一轮并行发所有 Read、第二轮并行发所有 Write/Edit。',
          tradeoff: '每轮兜底不漏记 ⇄ 权限收窄到只读一切、只写记忆目录',
          numbers: [
            '成功才推游标，失败保持不动、下轮重新考虑这批消息',
            '游标被压缩移除时回退统计全部可见消息，否则提取永久禁用',
            'print 模式 60 秒软超时等待在途提取完成',
          ],
          source: 'extractMemories.ts:415-435, 171-222',
        },
        anchor: 'extract',
      },
      {
        id: 'skip',
        kind: 'terminal',
        lane: 'write',
        label: '整轮跳过',
        hover: {
          what: '主代理本轮自己写过记忆文件，后台提取跳过并把游标推过该区间。',
        },
      },
      {
        id: 'gates',
        kind: 'decision',
        lane: 'dream',
        label: '三道门？',
        badge: '24h·5会话',
        hover: {
          what: '时间门（距上次 ≥24h，一次 stat）→ 会话门（≥5 个新会话）→ 锁，从便宜到贵。',
          source: 'autoDream.ts:5-9',
        },
        anchor: 'dream',
      },
      {
        id: 'lock',
        kind: 'mechanism',
        lane: 'dream',
        label: 'mtime 锁',
        hover: {
          what: '锁文件 mtime 本身就是"上次整理时间"，内容是持有者 PID；写入 PID 即获锁。',
          why: '崩溃回收：PID 已死则回收；超 1 小时即使活着也视为过期，防 PID 复用。',
          numbers: ['失败回滚：用 utimes 把 mtime 拨回获取前的值'],
          source: 'consolidationLock.ts:1-23, 46-84',
        },
        anchor: 'dream',
      },
      {
        id: 'dream',
        kind: 'mechanism',
        lane: 'dream',
        label: '四阶段做梦',
        badge: '4阶段',
        loss: 2,
        bars: {
          before: [
            { kind: 'keep', size: 6, label: '旧记忆' },
            { kind: 'keep', size: 4, label: '新信号' },
          ],
          after: [
            { kind: 'summary', size: 8, label: '合并' },
            { kind: 'drop', size: 2 },
          ],
        },
        hover: {
          what: '子代理按四阶段整理：Orient→Gather→Consolidate→Prune。',
          why: '合并新信号进已有 topic、相对日期转绝对、删除被证伪的事实。',
          tradeoff: '定期对抗腐化 ⇄ 复用同一权限收窄：Bash 只读、写入仅限记忆目录',
          numbers: [
            '进度 watcher 收集 Edit/Write 的 file_path，汇报 "Improved N memories"',
            'KAIROS 常驻模式走 append-only 日志 + 每夜 /dream 另一套范式',
          ],
          source: 'consolidationPrompt.ts:26-61；autoDream.ts:227, 281-313',
        },
        anchor: 'dream',
      },
      {
        id: 'sync',
        kind: 'mechanism',
        lane: 'team',
        label: '团队同步',
        badge: 'hash增量',
        loss: 1,
        hover: {
          what: 'pull 以服务端为准按 key 覆盖；push 只传 hash 不同的 key；删除不传播。',
          why: '本地删文件不会删服务端，下次 pull 会恢复。',
          tradeoff: '团队共享 ⇄ 上传前过 gitleaks 子集扫密钥，命中不上传',
          numbers: [
            '体积闸门：单文件 250KB、单请求 200KB，超限拆多个顺序 PUT',
            '条目数上限从服务端结构化 413 的 max_entries 学习',
            '无 OAuth 设备曾 2.5 天发 16.7 万次 push——永久失败停试',
          ],
          source: 'teamMemorySync/index.ts:14-20, 75-89；watcher.ts:45-73',
        },
        anchor: 'team-sync',
      },
    ],
    edges: [
      { from: 'memdir', to: 'index-md', label: '注入提示词', tone: 'main', hover: 'MEMORY.md 无条件注入系统提示词，索引必须有硬上限' },
      { from: 'index-md', to: 'types4', label: '四类约束', tone: 'main' },
      { from: 'memdir', to: 'scan', label: '每轮扫描', tone: 'main', hover: '扫描最多 200 个 .md 的 frontmatter，按 mtime 倒序' },
      { from: 'scan', to: 'select', label: '候选清单', tone: 'main' },
      { from: 'select', to: 'age', label: '≤5个', tone: 'main', hover: '拿不准就不选；在用工具的文档不选，警告坑点要选' },
      { from: 'age', to: 'inject', label: '带警告注入', tone: 'main', hover: '预取与主流程并行；到收集点没就绪就跳过，下一轮再试' },
      { from: 'index-md', to: 'select', label: '常驻索引', tone: 'muted', hover: 'MEMORY.md 常驻上下文换 O(1) 索引，topic 文件按需召回' },
      { from: 'mutex', to: 'fork', label: '否·后台提取', tone: 'main', hover: 'fork 共享父对话 prompt cache；权限被 createAutoMemCanUseTool 收窄' },
      { from: 'mutex', to: 'skip', label: '是·互斥', tone: 'fallback', hover: '游标推过这段区间：主代理与后台代理在每轮上互斥' },
      { from: 'gates', to: 'lock', label: '全过', tone: 'main' },
      { from: 'lock', to: 'dream', label: '获锁做梦', tone: 'main', hover: 'mtime 即上次整理时间；崩溃进程靠 isProcessRunning 回收' },
      { from: 'dream', to: 'index-md', label: '修剪索引', tone: 'muted', hover: 'Phase 4 修剪到 200 行/25KB；超 200 字符的索引行下沉到 topic 文件' },
      { from: 'fork', to: 'memdir', label: '只写此目录', tone: 'muted', hover: 'Edit/Write 仅限 auto-mem 目录内；Bash 只放行 isReadOnly 命令' },
      { from: 'memdir', to: 'sync', label: 'team 子目录', tone: 'muted', hover: 'team/ 子目录按 git remote 在组织内共享；开关 tengu_herring_clock' },
    ],
  },
  why: {
    problem:
      '记忆不是向量数据库也不是 KV 存储，而是 Markdown 文件目录——但"存起来再说"不够：主代理会忘记存，索引会膨胀腐化，召回会带进过时断言，团队共享会泄露密钥。于是每条链路都有专门兜底：后台 fork 代理每轮自动提取并与主代理按轮互斥，mtime 锁加四阶段提示词定期整理，小模型读 frontmatter 清单做召回，hash 增量同步加密钥扫描做共享。',
    tradeoffs: [
      {
        choice: '纯文件 + 小模型选相关性',
        gaveUp: '向量数据库 / embedding 检索',
        reason:
          '长期记忆是纯 Markdown，MEMORY.md 索引常驻上下文换 O(1) 的"知道有什么"，相关性靠 Sonnet 读 frontmatter 清单挑 ≤5 个；代价是召回质量依赖 description 写得具体，且提示词明确"拿不准就不要选"——宁可漏召回也不带进噪音。',
      },
      {
        choice: '主代理与后台代理按轮互斥',
        gaveUp: '并发写记忆',
        reason:
          'extractMemories 检测到主代理本轮写过记忆文件就整轮跳过、把游标推过该区间，避免双写；代价是后台提取可能整轮不做，靠"游标成功才推进、失败保持不动"兜底，下轮重新考虑这批消息。',
      },
      {
        choice: 'mtime 当锁、提示词当流程',
        gaveUp: '专门的整理调度器与数据库',
        reason:
          'autoDream 锁文件 mtime 即上次整理时间、PID 为主体，超 1 小时视为过期防 PID 复用；四阶段整理全靠提示词组织；代价是流程不变量散落在提示词文案里，靠 eval 驱动迭代（某个 bullet 放哪个小节是 0/3 到 3/3 的通过率差异）维持。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { title: '记忆目录', note: 'Markdown 文件即记忆，MEMORY.md 常驻索引', anchor: 'memdir-index' },
      { title: '查询时召回', note: 'Sonnet 从 frontmatter 清单挑 ≤5 个', anchor: 'recall' },
      { title: '每轮提取', note: 'forked agent 兜底，与主代理互斥', anchor: 'extract' },
      { title: '做梦整理', note: '三道门后四阶段合并修剪', anchor: 'dream' },
      { title: '团队共享', note: 'hash 增量同步，删除不传播', anchor: 'team-sync' },
    ],
  },
  how: [
    {
      id: 'memdir-index',
      title: 'MEMORY.md 索引与双硬上限',
      explanation:
        '记忆默认落在 ~/.claude/projects/<sanitized-git-root>/memory/，三级覆盖：CLAUDE_COWORK_MEMORY_PATH_OVERRIDE 环境变量、settings.json 的 autoMemoryDirectory（仅限 policy/local/user 等可信来源，项目级被刻意排除，防恶意仓库把记忆目录指向 ~/.ssh）、默认 git 根推导。validateMemoryPath 拒绝相对路径、根路径、UNC 路径和含 null 字节的路径——记忆目录同时充当文件写入工具的豁免白名单根。目录内 MEMORY.md 是固定入口，无条件注入系统提示词，因此有双硬上限：200 行与 25KB。注释写明依据：200 行×约 125 字符是 p97 分位，字节上限专抓"行数没超但单行超长"的索引（p100 曾观察到 197KB 不足 200 行）。truncateEntrypointContent 先按行截、再按字节在最后一个换行处截，附 WARNING 指引模型把细节挪进 topic 文件。',
      code: {
        file: 'src/memdir/memdir.ts',
        lines: [34, 38],
        snippet: `export const ENTRYPOINT_NAME = 'MEMORY.md'
export const MAX_ENTRYPOINT_LINES = 200
// ~125 chars/line at 200 lines. At p97 today; catches long-line indexes that
// slip past the line cap (p100 observed: 197KB under 200 lines).
export const MAX_ENTRYPOINT_BYTES = 25_000`,
      },
    },
    {
      id: 'recall',
      title: '查询时召回：Sonnet 选择器',
      explanation:
        'MEMORY.md 常驻上下文换 O(1) 的"知道有什么"，topic 文件按需召回。findRelevantMemories 每轮用户输入时跑一次：扫描目录所有 .md 的 frontmatter（排除 MEMORY.md，最多 200 个、按 mtime 倒序），把文件名+类型+时间戳+description 拼成清单，发 side query 给 Sonnet 挑最多 5 个"明确有用"的文件。提示词有两条反噪音规则：拿不准就不要选；正在使用的工具的纯使用文档不选，但关于该工具的警告、坑点仍要选——"正在使用时恰恰是这些最重要的时候"。选择结果用 JSON schema 结构化输出，返回的文件名再按 validFilenames 集合过滤，防模型幻觉出不存在的文件。召回结果以 relevant_memories 附件注入：mtime 被格式化成 "N days ago"（模型不擅长日期算术），超一天的记忆附陈旧度警告。选择器在每轮开始时预取、与主流程并行，到收集点没就绪就跳过、下轮再试，不阻塞当前轮。',
      code: {
        file: 'src/memdir/findRelevantMemories.ts',
        lines: [39, 51],
        snippet: `export async function findRelevantMemories(
  query: string,
  memoryDir: string,
  signal: AbortSignal,
  recentTools: readonly string[] = [],
  alreadySurfaced: ReadonlySet<string> = new Set(),
): Promise<RelevantMemory[]> {
  const memories = (await scanMemoryFiles(memoryDir, signal)).filter(
    m => !alreadySurfaced.has(m.filePath),
  )
  if (memories.length === 0) {
    return []
  }`,
      },
    },
    {
      id: 'extract',
      title: '每轮自动提取与互斥',
      explanation:
        'MEMORY.md 提示词给了主代理完整的保存指令，但主代理经常忙着干活忘了存，extractMemories 是兜底：每次查询循环结束时从 stopHooks 以 fire-and-forget 触发 forked agent（runForkedAgent，共享父对话 prompt cache）。互斥逻辑在 hasMemoryWritesSince：主代理本轮自己写过记忆文件（assistant 消息里有指向 auto-mem 路径的 Write/Edit tool_use），后台提取整轮跳过并把游标推过这段区间——两者在每轮上互斥。提取代理的权限被 createAutoMemCanUseTool 收紧：Read/Grep/Glob 不限，Bash 只放行 isReadOnly 命令，Edit/Write 仅限记忆目录内路径，maxTurns 硬上限 5；提示词配合预算：第一轮并行发所有 Read、第二轮并行发所有 Write/Edit。游标成功才推进、失败保持不动下轮重来；游标指向的消息被压缩移除时回退统计全部可见消息，否则提取会在会话剩余时间里被永久禁用。',
      code: {
        file: 'src/services/extractMemories/extractMemories.ts',
        lines: [121, 148],
        snippet: `function hasMemoryWritesSince(
  messages: Message[],
  sinceUuid: string | undefined,
): boolean {
  let foundStart = sinceUuid === undefined
  for (const message of messages) {
    if (!foundStart) {
      if (message.uuid === sinceUuid) {
        foundStart = true
      }
      continue
    }
    if (message.type !== 'assistant') {
      continue
    }
    const content = (message as AssistantMessage).message.content
    if (!Array.isArray(content)) {
      continue
    }
    for (const block of content) {
      const filePath = getWrittenFilePath(block)
      if (filePath !== undefined && isAutoMemPath(filePath)) {
        return true
      }
    }
  }
  return false
}`,
      },
    },
    {
      id: 'dream',
      title: 'autoDream：三道门与四阶段做梦',
      explanation:
        '单轮提取解决"别漏记"，但记忆文件会随时间腐化：重复、矛盾、索引膨胀。autoDream 是定期后台整理，三道门从便宜到贵依次检查：时间门（距上次整理 ≥ minHours，默认 24 小时，只需一次 stat）、会话门（mtime 晚于上次整理的会话 ≥ minSessions，默认 5 个）、锁（没有其他进程正在整理）。锁设计很经济：锁文件 .consolidate-lock 的 mtime 本身就是"上次整理时间"，内容是持有者 PID；写入自己的 PID 即获锁，失败用 utimes 把 mtime 拨回获取前的值回滚，进程崩溃靠 isProcessRunning 回收，超过 1 小时即使 PID 活着也视为过期（防 PID 复用）。门全过后 fork 子代理按四阶段"做梦"：Orient（ls 目录、读 MEMORY.md）→ Gather（daily logs、与代码现状矛盾的旧记忆、必要时窄关键词 grep 转录）→ Consolidate（合并新信号、相对日期转绝对、删被证伪的事实）→ Prune（修剪 MEMORY.md 到 200 行/25KB）。',
      code: {
        file: 'src/services/autoDream/autoDream.ts',
        lines: [5, 10],
        snippet: `// Gate order (cheapest first):
//   1. Time: hours since lastConsolidatedAt >= minHours (one stat)
//   2. Sessions: transcript count with mtime > lastConsolidatedAt >= minSessions
//   3. Lock: no other process mid-consolidation
//
// State is closure-scoped inside initAutoDream() rather than module-level`,
      },
    },
    {
      id: 'team-sync',
      title: '团队记忆：hash 增量同步',
      explanation:
        '团队记忆是 auto-mem 目录下的 team/ 子目录，按 git remote 标识的 repo 维度在组织内共享，开启需 auto memory 已开再叠加 GrowthBook 的 tengu_herring_clock 开关。同步语义写在文件头注释：pull 以服务端为准按 key 覆盖本地；push 只上传内容 hash（sha256）与 serverChecksums 不同的 key，服务端 upsert；删除不传播——本地删文件不会删服务端，下次 pull 会恢复。上传有两道体积闸门：单文件 250KB、单个 PUT 请求体 200KB（躲开网关 256~512KB 的非结构化 413），超限拆成多个顺序 PUT；条目数上限不写死，从服务端结构化 413 的 max_entries 学习。安全两层：sanitizePathKey 拒绝 null 字节、URL 编码穿越、NFKC Unicode 归一化穿越；上传前过 gitleaks 高置信规则子集扫密钥，命中的文件直接不上传。本地 watcher 去抖 2 秒触发 push；永久性失败置 pushSuppressedReason 彻底停试——一台无 OAuth 的设备曾在 2.5 天内发出 16.7 万次 push 事件。',
      code: {
        file: 'src/services/teamMemorySync/index.ts',
        lines: [14, 20],
        snippet: ` * Sync semantics:
 *   - Pull overwrites local files with server content (server wins per-key).
 *   - Push uploads only keys whose content hash differs from serverChecksums
 *     (delta upload). Server uses upsert: keys not in the PUT are preserved.
 *   - File deletions do NOT propagate: deleting a local file won't remove it
 *     from the server, and the next pull will restore it locally.
 *`,
      },
    },
  ],
}

export default subsystem
