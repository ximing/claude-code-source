import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'file-tools',
  title: '文件与搜索工具',
  tagline: '代码搜索为什么不用向量索引？grep 直扫，零索引可验证',
  summary:
    '六个工具与两个支撑模块：Read/Edit/Write 管文件，Grep/Glob 组装 ripgrep 进程，LSP 补语义层，手写模糊匹配服务 @-mention——全仓库没有一个向量索引。',
  articleRef: { index: 6, file: '06-file-and-search-tools.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'read', title: '读取' },
      { id: 'edit', title: '改文件' },
      { id: 'search', title: '搜索' },
      { id: 'semantic', title: '语义·补全' },
    ],
    nodes: [
      {
        id: 'read-schema',
        kind: 'decision',
        lane: 'read',
        label: '什么类型？',
        hover: {
          what: '输入只有 file_path/offset/limit/pages 四字段，输出是六元判别联合。',
          numbers: ['text / image / notebook / pdf / parts / file_unchanged 六种输出'],
          source: 'FileReadTool.ts:227-243, 257-331',
        },
        anchor: 'read-pipeline',
      },
      {
        id: 'read-limits',
        kind: 'mechanism',
        lane: 'read',
        label: '双层限额',
        badge: '256K/25K',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '25K内容' }],
          after: [
            { kind: 'stub', size: 1, label: '错误' },
            { kind: 'drop', size: 9 },
          ],
        },
        hover: {
          what: 'maxSizeBytes 256KB 一次 stat 读取前拦截；maxTokens 25000 读完后拦截。',
          why: '截断实验（#21841）被回滚：错误率降了，但 100 字节错误提示变成 25K token 内容。',
          tradeoff: '拦截超读 ⇄ 模型得自行 offset/limit 分段',
          numbers: ['两段式校验：估计值低于限额 1/4 直接放行，超过才调 API 精确计数'],
          source: 'limits.ts:2-16; FileReadTool.ts:755-772',
        },
        anchor: 'read-pipeline',
      },
      {
        id: 'read-dedup',
        kind: 'mechanism',
        lane: 'read',
        label: '重复读去重',
        badge: '18%碰撞',
        loss: 1,
        bars: {
          before: [
            { kind: 'keep', size: 5 },
            { kind: 'keep', size: 5 },
          ],
          after: [
            { kind: 'keep', size: 5 },
            { kind: 'stub', size: 1, label: 'stub' },
            { kind: 'drop', size: 4 },
          ],
        },
        hover: {
          what: '同文件、同 offset/limit 且 mtime 未变的重复读取，只返回 stub 占位。',
          why: 'BQ 观测约 18% 的 Read 调用是同文件碰撞，灰度两小时命中 1734 次去重。',
          numbers: ['Edit/Write 写入的缓存项 offset 为 undefined 不参与去重——会错指编辑前旧内容'],
          source: 'FileReadTool.ts:525-572',
        },
        anchor: 'read-pipeline',
      },
      {
        id: 'read-branch',
        kind: 'mechanism',
        lane: 'read',
        label: '非文本分支',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '原图' }],
          after: [
            { kind: 'stub', size: 2, label: '400px' },
            { kind: 'drop', size: 8 },
          ],
        },
        hover: {
          what: 'ipynb 解析成 cells、图片按预算压缩、PDF 按页抽图块、设备文件黑名单。',
          numbers: [
            '图片兜底：sharp 缩到 400x400、质量 20 的 JPEG',
            'ipynb 超限的错误信息直接教模型用 jq 分段读',
            '/dev/zero、/dev/random 等设备文件会 hang 住进程，硬编码黑名单',
          ],
          source: 'FileReadTool.ts:98-115, 822-955, 1097-1182',
        },
        anchor: 'read-pipeline',
      },
      {
        id: 'write-gate',
        kind: 'decision',
        lane: 'edit',
        label: '读过才准写？',
        hover: {
          what: '目标已存在但 readFileState 无读取记录（或 isPartialView），拒绝写入。',
          why: '缓存 100 项/25MB，offset/limit 是「模型看过哪部分」的证据。',
          numbers: ['报错 "File has not been read yet"', 'mtime 晚于读取时间同样拒绝'],
          source: 'FileWriteTool.ts:198-219; fileStateCache.ts:4-39',
        },
        anchor: 'read-before-write',
      },
      {
        id: 'edit-unique',
        kind: 'decision',
        lane: 'edit',
        label: '唯一匹配？',
        hover: {
          what: 'split 统计匹配数，>1 且非 replace_all 即拒绝，要求提供更多上下文。',
          numbers: [
            'old_string 与 new_string 相同直接拒绝（errorCode 1）',
            '目标文件超 1 GiB 拒绝：V8 字符串上限约 2^30 字符，防 OOM',
            'BOM 探测 UTF-16LE，CRLF 归一化为 LF 再参与匹配',
          ],
          source: 'FileEditTool.ts:79-84, 148-156, 202-221, 329-343',
        },
      },
      {
        id: 'edit-match',
        kind: 'mechanism',
        lane: 'edit',
        label: '匹配引擎',
        badge: '775行',
        loss: 0,
        hover: {
          what: '模型给的 old_string 与磁盘字节存在系统性偏差，三层纠偏后再替换。',
          numbers: [
            '花引号归一化：常量定义，注释 "Claude can\'t output curly quotes"',
            'DESANITIZATIONS：上下文里 <function_results> 被洗成 <fnr>，匹配前还原',
            'old_string 是已应用 new_string 的子串即抛错，防连环编辑自踩踏',
            '命中后 preserveQuoteStyle 把 new_string 重新弯化，保持文件排版',
          ],
          source: 'utils.ts:18-24, 73-93, 104-199, 297-311, 531-550',
        },
        anchor: 'edit-engine',
      },
      {
        id: 'write-atomic',
        kind: 'mechanism',
        lane: 'edit',
        label: '临界区写入',
        badge: '零yield',
        loss: 0,
        hover: {
          what: '写入前的临界区内同步读重新比对时间戳，通过才落盘。',
          why: 'yield 会让并发编辑插队，mkdir、fileHistory 全部挪到临界区外。',
          numbers: [
            'mtime 误报回退内容比对：Windows 云同步/杀毒会改时间戳',
            '写成功立即用新 mtime 更新缓存，下一次写基于新基准',
            '行尾固定 LF：旧实现采样仓库行尾曾静默引入 \\r',
          ],
          source: 'FileWriteTool.ts:249-305, 332-337',
        },
        anchor: 'read-before-write',
      },
      {
        id: 'rg-fallback',
        kind: 'mechanism',
        lane: 'search',
        label: 'rg 三级回退',
        badge: '20s超时',
        loss: 0,
        hover: {
          what: '系统 rg → bundled argv0=rg 自举静态 bun → 平台 vendor 二进制。',
          why: '系统 rg 只用命令名解析，防当前目录恶意 rg.exe 的 PATH 劫持。',
          numbers: [
            '超时 20s（WSL 60s）抛 RipgrepTimeoutError 而非返回空',
            '让模型知道搜索没完成，而不是误以为没有匹配',
          ],
          source: 'ripgrep.ts:40-65, 94-133',
        },
      },
      {
        id: 'grep-assemble',
        kind: 'mechanism',
        lane: 'search',
        label: 'rg 参数组装',
        loss: 0,
        hover: {
          what: 'call() 是 ripgrep 命令行组装器，入参几乎逐字段映射 rg 参数。',
          numbers: [
            '固定注入 --hidden，排除 .git/.svn/.hg/.bzr/.jj/.sl 六个 VCS 目录',
            '--max-columns 500 防 base64 与压缩文件刷屏',
            '权限系统的 ignore 模式翻译成 rg 的 !**/pattern 追加',
            'multiline 对应 -U --multiline-dotall',
          ],
          source: 'GrepTool.ts:33-90, 329-427',
        },
        anchor: 'grep',
      },
      {
        id: 'grep-budget',
        kind: 'mechanism',
        lane: 'search',
        label: '输出预算',
        badge: '250条',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10 }],
          after: [
            { kind: 'keep', size: 3, label: '250条' },
            { kind: 'drop', size: 7 },
          ],
        },
        hover: {
          what: '默认 head_limit 250；head_limit=0 才是显式的无限逃生门。',
          why: '无上限 content 模式 grep 可填满 20KB 持久化阈值，烧 6-24K token。',
          numbers: [
            'files_with_matches 按 mtime 降序：最近改动的文件排前面做相关性启发',
            '返回模型的绝对路径全部相对化省 token',
          ],
          source: 'GrepTool.ts:104-128, 456-465, 529-553',
        },
        anchor: 'grep',
      },
      {
        id: 'glob',
        kind: 'stage',
        lane: 'search',
        label: 'Glob',
        badge: '100上限',
        hover: {
          what: '同样走 ripGrep，参数换成 --files 加 glob 过滤，上限 100 个结果。',
          source: 'GlobTool.ts:154-176; glob.ts:100-119',
        },
      },
      {
        id: 'lsp',
        kind: 'mechanism',
        lane: 'semantic',
        label: 'LSP 九操作',
        badge: 'deferred',
        loss: 0,
        hover: {
          what: '定义/引用/hover/调用层级等九操作，补 grep 答不了的语义层。',
          why: 'Grep 给候选面，LSP 给语义确定性；索引在语言服务器里，不用自建。',
          numbers: [
            'shouldDefer + isLspConnected 门控：服务器没起来不出现在工具列表',
            '多数服务器要求先 didOpen，未打开则读入（上限 10MB）',
            'callHierarchy 两步协议：先 prepare 再发第二次请求',
            'findReferences 等位置类结果过滤 gitignore 文件',
          ],
          source: 'LSPTool.ts:61-72, 136-139, 261-374',
        },
      },
      {
        id: 'fuzzy',
        kind: 'mechanism',
        lane: 'semantic',
        label: '模糊匹配器',
        badge: '纯TS',
        loss: 0,
        hover: {
          what: 'nucleo 模糊匹配的纯 TS 移植，服务 @-mention 文件补全。',
          why: '去掉 NAPI 依赖：bundled 单文件分发、无原生模块的环境也能跑。',
          numbers: [
            'a-z 位图 O(1) 拒绝：宽查询 10%+ 收益，稀有字符 90%+ 拒绝率',
            '融合 indexOf 扫描吃 SIMD，循环内累计 gap 惩罚免二次扫描',
            'top-k 维护免全排序；scoreCeiling 上界打不过阈值连边界打分都跳过',
            '打分近似 fzf-v2：匹配16/边界8/camel6/连续4；含 test 路径吃 1.05 倍罚',
            '270k+ 路径按 4ms 时间片分块构建，首块完成即开放查询、边建边搜',
          ],
          source: 'file-index/index.ts:1-30, 153-241, 276-290',
        },
        anchor: 'fuzzy',
      },
    ],
    edges: [
      { from: 'read-schema', to: 'read-limits', label: '文本', tone: 'main' },
      { from: 'read-schema', to: 'read-branch', label: '非文本', tone: 'main' },
      { from: 'read-limits', to: 'read-dedup', label: '重复读', tone: 'main' },
      { from: 'read-dedup', to: 'write-gate', label: '读过证据', tone: 'main', hover: 'FileStateCache 记录模型看过哪部分，是写路径的权限依据' },
      { from: 'write-gate', to: 'edit-unique', label: '编辑', tone: 'main' },
      { from: 'write-gate', to: 'write-atomic', label: '直接写', tone: 'main' },
      { from: 'edit-unique', to: 'edit-match', label: '纠偏', tone: 'main' },
      { from: 'edit-match', to: 'write-atomic', label: '落盘', tone: 'main', hover: 'Edit 与 Write 同一临界区：同步读比对时间戳后才落盘' },
      { from: 'rg-fallback', to: 'grep-assemble', label: '定位rg', tone: 'main' },
      { from: 'grep-assemble', to: 'grep-budget', label: '限额输出', tone: 'main' },
      { from: 'rg-fallback', to: 'glob', label: '--files', tone: 'muted' },
      { from: 'grep-budget', to: 'lsp', label: '精确化', tone: 'main', hover: 'Grep 给候选面，LSP 给语义确定性——搜索的精确化分支' },
      { from: 'glob', to: 'fuzzy', label: '文件列表', tone: 'muted', hover: 'git ls-files + ripgrep 未跟踪文件，喂给 file-index 做 @-mention 补全' },
    ],
  },
  why: {
    problem:
      'RAG 盛行的年代，不少 Coding Agent 选了「embedding + 向量检索」的路线，Claude Code 源码里没有任何向量索引模块。向量索引要离线建库、随编辑增量更新、在仓库切换与 worktree 场景维持多份索引；grep 路线的索引成本为零、时效性是实时的——rg 扫的就是此刻磁盘上的字节，且结果可验证：行号加原文，模型可以立刻 Read 复核，而向量检索返回相关性排序的片段，错误是软性的、模型难以自查。Agent 的搜索大多是「那个符号/字符串在哪」的精确问题而非相似性问题。代价是每次搜索都付全量扫描的 CPU，靠 250 条 head_limit 与 20 秒超时把最坏情况钉死。',
    tradeoffs: [
      {
        choice: 'grep 直扫磁盘',
        gaveUp: '向量索引 / RAG 检索',
        reason:
          '零索引成本、实时性（扫的就是此刻的字节）、结果可验证（行号加原文可 Read 复核）；代价是每次搜索付出全量扫描的 CPU，但 ripgrep 本身就是为全量扫描优化的工具，250 条 head_limit 与 20 秒超时钉死最坏情况——而 Agent 的搜索大多是精确问题，与 grep 的能力正好匹配。',
      },
      {
        choice: '超限抛错而非截断',
        gaveUp: '更低的工具错误率',
        reason:
          '#21841 实验被回滚：把超限行为从抛错改成截断后，工具错误率下降但平均 token 消耗上升——抛错路径产出约 100 字节的错误提示，截断路径产出顶到限额的约 25K token 内容。错误信息写成模型能自我纠正的形式，比沉默地塞满上下文更便宜。',
      },
      {
        choice: '读过才准写 + 临界区二次校验',
        gaveUp: '写入路径的简单直接',
        reason:
          'FileStateCache 用 offset/limit 记录「模型看过文件哪部分」作为写的权限依据，写入前临界区内同步读再比对一次时间戳，所有异步操作挪出临界区防并发插队；代价是缓存项的 offset 语义成了隐性契约——Edit/Write 写入的缓存项 offset 为 undefined，不能参与读取去重，新增写入方必须维持这个约定。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { title: '读', note: '六元输出 · 双层限额 · 去重', anchor: 'read-pipeline' },
      { title: '改', note: '三层纠偏 · 唯一性校验', anchor: 'edit-engine' },
      { title: '写', note: '读过才准写 · 临界区', anchor: 'read-before-write' },
      { title: '搜', note: 'ripgrep 组装 · 250条上限', anchor: 'grep' },
      { title: '语义', note: 'LSP 九操作 · 模糊匹配', anchor: 'fuzzy' },
    ],
  },
  how: [
    {
      id: 'read-pipeline',
      title: 'FileRead：六元输出与双层限额',
      explanation:
        'FileReadTool.ts 有 1183 行，远超「打开文件返回内容」的直觉。入口 schema 只有 file_path、offset、limit、pages 四个字段，输出却是六元判别联合：text、image、notebook、pdf、parts、file_unchanged。读取内容之前先过两层限额：maxSizeBytes 默认 256KB，用一次 stat 在读取前拦截；maxTokens 默认 25000，读完后按实际 token 数拦截——limits.ts 头部注释把这场权衡写成表格，并记录了 #21841 回滚实验：超限改截断后错误率下降但平均 token 上升。token 校验本身两段式：粗估低于限额四分之一直接放行，超过才调 API 精确计数。非文本分支各自独立：ipynb 解析成 cells、图片按预算逐级压缩（兜底 sharp 400x400 质量 20 的 JPEG）、PDF 按页抽图块；/dev/zero 等设备文件硬编码黑名单防 hang。file_unchanged 是重复读去重：同文件同 offset/limit 且 mtime 未变只回 stub，BQ 观测约 18% 的 Read 调用是同文件碰撞，灰度两小时命中 1734 次。',
      code: {
        file: 'src/tools/FileReadTool/limits.ts',
        lines: [1, 14],
        snippet: `/**
 * Read tool output limits.  Two caps apply to text reads:
 *
 *   | limit         | default | checks                    | cost          | on overflow     |
 *   |---------------|---------|---------------------------|---------------|-----------------|
 *   | maxSizeBytes  | 256 KB  | TOTAL FILE SIZE (not out) | 1 stat        | throws pre-read |
 *   | maxTokens     | 25000   | actual output tokens      | API roundtrip | throws post-read|
 *
 * Known mismatch: maxSizeBytes gates on total file size, not the slice.
 * Tested truncating instead of throwing for explicit-limit reads that
 * exceed the byte cap (#21841, Mar 2026).  Reverted: tool error rate
 * dropped but mean tokens rose — the throw path yields a ~100-byte error
 * tool-result while truncation yields ~25K tokens of content at the cap.
 */`,
      },
    },
    {
      id: 'edit-engine',
      title: 'FileEdit：775 行匹配引擎的三层纠偏',
      explanation:
        'FileEditTool 的核心在 utils.ts 这个 775 行的匹配引擎，它要解决的问题是：模型生成的 old_string 与磁盘上的真实字节永远存在系统性偏差。第一层是引号：模型输出不了花引号（源码用常量定义，注释写明 "Claude can\'t output curly quotes"），findActualString 先精确匹配，失败后把搜索串与文件内容同时做花引号归一化再匹配，命中后按归一化前的坐标从原文件截取真实子串；匹配成功还有逆向操作 preserveQuoteStyle，把 new_string 重新弯化以保持文件排版，字母间的撇号（don\'t）特判为右单引号。第二层是 API 侧内容消毒：DESANITIZATIONS 表维护映射——模型在上下文里看到的 <function_results> 被洗成 <fnr>，它生成的编辑串自然带短标签，匹配前必须还原，同样的替换镜像应用到 new_string。第三层是编辑序列冲突检测：getPatchForEdits 检查当前 old_string 是否是某条已应用 new_string 的子串，命中即抛错；任何编辑应用后文件内容没变也抛错。整套流程是「精确替换为主、归一化兜底、失败给可操作错误」的回退链。',
      code: {
        file: 'src/tools/FileEditTool/utils.ts',
        lines: [73, 93],
        snippet: `export function findActualString(
  fileContent: string,
  searchString: string,
): string | null {
  // First try exact match
  if (fileContent.includes(searchString)) {
    return searchString
  }

  // Try with normalized quotes
  const normalizedSearch = normalizeQuotes(searchString)
  const normalizedFile = normalizeQuotes(fileContent)

  const searchIndex = normalizedFile.indexOf(normalizedSearch)
  if (searchIndex !== -1) {
    // Find the actual string in the file that matches
    return fileContent.substring(searchIndex, searchIndex + searchString.length)
  }

  return null
}`,
      },
    },
    {
      id: 'read-before-write',
      title: 'fileStateCache：读过才准写与临界区',
      explanation:
        '写路径的权限依据是挂在 ToolUseContext 上的 FileStateCache：带路径归一化的 LRU，默认 100 项、25MB，每项记录 content、timestamp、offset、limit——后两个字段不是读取参数的回显，而是「模型看过文件哪一部分」的证据。FileWriteTool.validateInput 的核心规则：目标文件已存在但缓存里没有读取记录（或记录被标记 isPartialView，即 CLAUDE.md 自动注入时被裁剪过的部分视图），拒绝写入报 "File has not been read yet"；读过之后再比 mtime，磁盘修改时间晚于读取时间同样拒绝。但这只是提前拦截：call() 内部写入前的临界区里用同步读重新加载文件、再次比对时间戳，mkdir、fileHistoryTrackEdit 等所有异步操作被刻意挪到临界区外——注释写明 "a yield between the staleness check and writeTextContent lets concurrent edits interleave"。mtime 判过期但当时是全文读时回退内容比对，防 Windows 云同步、杀毒软件改时间戳造成的误报；写成功立即用新 mtime 更新缓存，使下一次写基于新基准。',
      code: {
        file: 'src/tools/FileWriteTool/FileWriteTool.ts',
        lines: [266, 295],
        snippet: `    // Load current state and confirm no changes since last read.
    // Please avoid async operations between here and writing to disk to preserve atomicity.
    let meta: ReturnType<typeof readFileSyncWithMetadata> | null
    try {
      meta = readFileSyncWithMetadata(fullFilePath)
    } catch (e) {
      if (isENOENT(e)) {
        meta = null
      } else {
        throw e
      }
    }

    if (meta !== null) {
      const lastWriteTime = getFileModificationTime(fullFilePath)
      const lastRead = readFileState.get(fullFilePath)
      if (!lastRead || lastWriteTime > lastRead.timestamp) {
        // Timestamp indicates modification, but on Windows timestamps can change
        // without content changes (cloud sync, antivirus, etc.). For full reads,
        // compare content as a fallback to avoid false positives.
        const isFullRead =
          lastRead &&
          lastRead.offset === undefined &&
          lastRead.limit === undefined
        // meta.content is CRLF-normalized — matches readFileState's normalized form.
        if (!isFullRead || meta.content !== lastRead.content) {
          throw new Error(FILE_UNEXPECTEDLY_MODIFIED_ERROR)
        }
      }
    }`,
      },
    },
    {
      id: 'grep',
      title: 'Grep/Glob：ripgrep 组装器与输出预算',
      explanation:
        'GrepTool 的 call() 是一个 ripgrep 命令行组装器：入参 schema 几乎逐字段映射 rg 参数（-A/-B/-C/-n/-i、--type、--glob，multiline 对应 -U --multiline-dotall）；组装时固定注入 --hidden、排除 .git/.svn/.hg/.bzr/.jj/.sl 六个 VCS 目录、--max-columns 500 防 base64 与压缩文件刷屏，再把权限系统的 ignore 模式翻译成 rg 的 !**/pattern 追加。输出控制围绕上下文预算：默认 head_limit 250——注释写明无上限 content 模式 grep 可填满 20KB 持久化阈值、grep 密集会话烧掉 6-24K token；head_limit=0 是显式的无限逃生门。files_with_matches 按文件 mtime 降序给相关性启发，返回模型的绝对路径全部相对化省 token。rg 二进制本身三级回退：系统 rg（只用命令名解析防 PATH 劫持）→ bundled 模式 argv0=rg 自举的静态 bun → 平台 vendor 二进制；超时 20 秒（WSL 60 秒）抛 RipgrepTimeoutError 而非返回空。GlobTool 更薄：同走 ripGrep，参数换 --files 加 glob 过滤，上限 100 个结果。',
      code: {
        file: 'src/tools/GrepTool/GrepTool.ts',
        lines: [104, 128],
        snippet: `// Default cap on grep results when head_limit is unspecified. Unbounded content-mode
// greps can fill up to the 20KB persist threshold (~6-24K tokens/grep-heavy session).
// 250 is generous enough for exploratory searches while preventing context bloat.
// Pass head_limit=0 explicitly for unlimited.
const DEFAULT_HEAD_LIMIT = 250

function applyHeadLimit<T>(
  items: T[],
  limit: number | undefined,
  offset: number = 0,
): { items: T[]; appliedLimit: number | undefined } {
  // Explicit 0 = unlimited escape hatch
  if (limit === 0) {
    return { items: items.slice(offset), appliedLimit: undefined }
  }
  const effectiveLimit = limit ?? DEFAULT_HEAD_LIMIT
  const sliced = items.slice(offset, offset + effectiveLimit)
  // Only report appliedLimit when truncation actually occurred, so the model
  // knows there may be more results and can paginate with offset.
  const wasTruncated = items.length - offset > effectiveLimit
  return {
    items: sliced,
    appliedLimit: wasTruncated ? effectiveLimit : undefined,
  }
}`,
      },
    },
    {
      id: 'fuzzy',
      title: '手写模糊匹配：位图拒绝与 top-k',
      explanation:
        'native-ts/file-index 是 vendor 下 Rust NAPI 模块（包装 helix-editor 的 nucleo 模糊匹配库）的纯 TypeScript 移植，API 与打分语义保持一致，370 行无第三方依赖，服务 @-mention 文件补全；消费方 fileSuggestions 用 git ls-files 取跟踪文件、ripgrep 补未跟踪文件喂给索引。核心优化两处：索引阶段为每个路径预计算小写串、a-z 字母位图和长度，搜索第一阶段用位图做 O(1) 拒绝——路径缺少查询串中任何一个字母就直接跳过，宽查询下仍有 10%+ 拒绝收益、稀有字符可达 90%+；通过位图的候选走融合 indexOf 扫描，利用 JSC/V8 的 SIMD 加速定位每个字符的最早位置，循环内累计 gap 惩罚与连续奖励，避免第二次扫描。top-k 只保留 limit 个最优结果、免 O(n log n) 全排序，scoreCeiling 给出「假设全部拿到边界奖励」的分数上界，上界减去已知 gap 惩罚仍低于当前阈值时连边界打分都跳过。打分常数近似 fzf-v2/nucleo：匹配 16、边界 8、camelCase 6、连续 4；270k+ 路径按 4ms 时间片分块构建，首块完成即开放查询、边建边搜。',
      code: {
        file: 'src/native-ts/file-index/index.ts',
        lines: [201, 232],
        snippet: `    // Top-k: maintain a sorted-ascending array of the best \`limit\` matches.
    // Avoids O(n log n) sort of all matches when we only need \`limit\` of them.
    const topK: { path: string; fuzzScore: number }[] = []
    let threshold = -Infinity

    const { paths, lowerPaths, charBits, pathLens, readyCount } = this

    outer: for (let i = 0; i < readyCount; i++) {
      // O(1) bitmap reject: path must contain every letter in the needle
      if ((charBits[i]! & needleBitmap) !== needleBitmap) continue

      const haystack = caseSensitive ? paths[i]! : lowerPaths[i]!

      // Fused indexOf scan: find positions (SIMD-accelerated in JSC/V8) AND
      // accumulate gap/consecutive terms inline. The greedy-earliest positions
      // found here are identical to what the charCodeAt scorer would find, so
      // we score directly from them — no second scan.
      let pos = haystack.indexOf(needleChars[0]!)
      if (pos === -1) continue
      posBuf[0] = pos
      let gapPenalty = 0
      let consecBonus = 0
      let prev = pos
      for (let j = 1; j < nLen; j++) {
        pos = haystack.indexOf(needleChars[j]!, prev + 1)
        if (pos === -1) continue outer
        posBuf[j] = pos
        const gap = pos - prev - 1
        if (gap === 0) consecBonus += BONUS_CONSECUTIVE
        else gapPenalty += PENALTY_GAP_START + gap * PENALTY_GAP_EXTENSION
        prev = pos
      }`,
      },
    },
  ],
}

export default subsystem
