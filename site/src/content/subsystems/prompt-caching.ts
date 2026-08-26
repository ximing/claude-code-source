import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'prompt-caching',
  title: '缓存与成本',
  tagline: '每次请求烧多少钱？稳住缓存键，按真实 usage 计费',
  summary:
    '一条从断点放置、TTL 闩锁到失效归因、三层计量、五量计费的完整成本链：缓存键的每个组成部分都按稳定性约束管理，成本参与请求构造而非事后统计',
  articleRef: { index: 8, file: '08-prompt-caching-and-cost.md' },
  hero: {
    kind: 'heroFlow',
    gauge: {
      max: 15,
      unit: '$/Mtok',
      caption: 'Sonnet 档：命中缓存省 90%',
      hover:
        '会话经济学=重算多少前缀×按什么价计费。缓存读价是输入价的 0.1 倍——命中一次省 90% 重算费，所以缓存键稳定性被当作稳定性约束管理。（modelCost.ts:36-87, 131-142）',
      marks: [
        {
          at: 0.3,
          label: '读 $0.3',
          hover:
            'cache read 单价恒为输入价的 0.1 倍——缓存的定价结构就是把"省下的重算"折成 90% 的折扣。（modelCost.ts:36-87, 131-142）',
        },
        {
          at: 3,
          label: '输入 $3',
          hover:
            'Sonnet 档 $3/Mtok；Opus 4/4.1 $15、Opus 4.5 $5、Opus 4.6 fast $30、Haiku 4.5 $1，定价硬编码成常量表。（modelCost.ts:36-87）',
        },
        {
          at: 3.75,
          label: '写 $3.75',
          hover:
            'cache write 单价恒为输入价的 1.25 倍：写缓存比新输入略贵，换来后续每轮 0.1 倍的读取价。（modelCost.ts:36-87）',
        },
        {
          at: 15,
          label: '输出 $15',
          hover:
            '输出永远最贵：Sonnet $15/Mtok，是输入价 5 倍——tokenBudget 拿输出量拉轮次不是巧合。（modelCost.ts:36-87；query/tokenBudget.ts:45-93）',
        },
      ],
    },
    lanes: [
      { id: 'build', title: '请求构造' },
      { id: 'detect', title: '失效归因' },
      { id: 'count', title: '计量估算' },
      { id: 'bill', title: '计费累计' },
    ],
    nodes: [
      {
        id: 'breakpoint',
        kind: 'mechanism',
        lane: 'build',
        label: '断点放置',
        badge: '恰好1个',
        loss: 0,
        hover: {
          what: '每个请求恰好一个消息级 cache_control，落在最后一条消息的最后内容块。',
          why: 'Mycro 轮次淘汰会释放不在保护边界上的 KV 页——两个标记纯属浪费。',
          numbers: [
            'skipCacheWrite（fire-and-forget 分支）标记前移到倒数第二条，写入变 no-op 合并',
            'assistant 消息跳过 thinking/redacted_thinking 块——不参与跨轮复用',
          ],
          source: 'claude.ts:3078-3106, 594-620, 653-666',
        },
        anchor: 'breakpoint',
      },
      {
        id: 'sysprompt',
        kind: 'mechanism',
        lane: 'build',
        label: '系统提示切块',
        badge: 'global',
        loss: 0,
        bars: {
          before: [
            { kind: 'keep', size: 6, label: '静态段' },
            { kind: 'keep', size: 4, label: '动态段' },
          ],
          after: [
            { kind: 'keep', size: 6, label: '静态·缓存' },
            { kind: 'drop', size: 4, label: '动态' },
          ],
        },
        hover: {
          what: '系统提示按计费头/CLI前缀/静态段/动态段切块，边界前静态内容打 global scope 缓存标记。',
          tradeoff: 'global 跨组织共享 ⇄ 不能再加缓存块，否则 400',
          numbers: [
            'SYSTEM_PROMPT_DYNAMIC_BOUNDARY 分界；3P provider 或边界缺失退化为 org scope',
          ],
          source: 'claude.ts:3213-3237；api.ts:321-360',
        },
        anchor: 'breakpoint',
      },
      {
        id: 'ordering',
        kind: 'mechanism',
        lane: 'build',
        label: '易变后置',
        loss: 0,
        hover: {
          what: 'advisor 工具 schema 追加在 toolSchemas 之后：切换 /advisor 只扰动小后缀。',
          why: '原则：易变的东西往请求尾部放，或者移出缓存键。',
          numbers: [
            'deferred tools 改走持久化 attachment——prepend 进对话头会"每次工具池变化都打爆缓存"',
            'Chrome 搜索指令同理：连接晚导致每请求追加系统提示曾打爆缓存',
          ],
          source: 'claude.ts:1386-1389, 1327-1355',
        },
        anchor: 'breakpoint',
      },
      {
        id: 'ttl-latch',
        kind: 'mechanism',
        lane: 'build',
        label: '1h TTL闩锁',
        badge: '~20K/次',
        loss: 0,
        hover: {
          what: '1h 资格取决于"订阅且未超额"，首次求值即闩进 bootstrap state，会话内不变。',
          why: '中途翻转会让 TTL 从 1h 变回 5m，cache_control 内容改变直接打爆服务端缓存。',
          numbers: [
            '每次翻转约打爆 20K token（注释量化）',
            'thinking 清理同样闩锁：距上次 API 完成超 1h 才闩住',
            '标记体：type ephemeral，条件附加 ttl 1h 与 scope global',
          ],
          source: 'claude.ts:358-374, 403-424, 1446-1455',
        },
        anchor: 'ttl-latch',
      },
      {
        id: 'snapshot',
        kind: 'mechanism',
        lane: 'detect',
        label: '请求前快照',
        badge: '哈希',
        loss: 0,
        hover: {
          what: 'recordPromptState 对一切可能影响缓存键的输入算哈希，与上份快照逐项比对。',
          numbers: [
            '哈希：Bun 用 Bun.hash，Node 退 djb2',
            '工具列表先滤掉 defer_loading——API 会剥掉，留着会假阳性',
            '快照 map 上限 10 条：每条约 300KB 可 diff 内容',
            '按 querySource 分键：compact 归并 repl_main_thread，subagent 按 agentId 隔离',
          ],
          source: 'promptCacheBreakDetection.ts:103-107, 149-158, 170-179, 267-294',
        },
        anchor: 'detect',
      },
      {
        id: 'break-judge',
        kind: 'decision',
        lane: 'detect',
        label: '缓存失效?',
        badge: '>5%且>2K',
        hover: {
          what: 'cache read 相对跌幅超 5% 且绝对跌幅超 2000 token 才判定失效，小波动不报警。',
          numbers: [
            'MIN_CACHE_MISS_TOKENS = 2,000',
            'Haiku 整体排除——缓存行为不同',
            '未确认前 pendingChanges 只记录不发事件',
          ],
          source: 'promptCacheBreakDetection.ts:120, 129-131, 483-492',
        },
        anchor: 'detect',
      },
      {
        id: 'attribute',
        kind: 'mechanism',
        lane: 'detect',
        label: '归因上报',
        badge: '90%服务端',
        loss: 0,
        hover: {
          what: '客户端有变更按标志位拼原因串；无变更按时间间隔落 TTL 假设。',
          why: 'BQ 分析：客户端标志全假且间隔小于 TTL 时约 90% 是服务端路由/淘汰。',
          numbers: [
            '间隔 >1h 记 possible 1h TTL expiry；>5min 记 5min；<5min 标 likely server-side',
            '发 tengu_prompt_cache_break；MCP 工具名脱敏折叠为 mcp',
            '豁免：notifyCacheDeletion / notifyCompaction 重置基线',
          ],
          source: 'promptCacheBreakDetection.ts:494-563, 573-588, 649-660, 673-698',
        },
        anchor: 'detect',
      },
      {
        id: 'usage-base',
        kind: 'mechanism',
        lane: 'count',
        label: 'usage基准',
        badge: '权威',
        loss: 0,
        hover: {
          what: '从消息尾部找最近带真实 usage 的 assistant 消息，四项求和做窗口基准。',
          numbers: [
            'input + cache_creation + cache_read + output 四项求和',
            '合成消息（SYNTHETIC_MESSAGES/SYNTHETIC_MODEL）不算数',
            '并行 tool_use 同 message.id 多条：向前走到首条兄弟再切估算区间',
            '反对另两种口径：累计求和会重复计数，只取 output 不是窗口大小',
          ],
          source: 'tokens.ts:7-20, 46-53, 208-213, 235-252',
        },
        anchor: 'count',
      },
      {
        id: 'estimate',
        kind: 'mechanism',
        lane: 'count',
        label: '分块粗估',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: 'PDF原文' }],
          after: [
            { kind: 'stub', size: 1, label: '2000' },
            { kind: 'drop', size: 9 },
          ],
        },
        hover: {
          what: '无 tokenizer：文本 length/4、JSON 2字节/token，图片文档按常量 2000。',
          tradeoff: '零成本粗估 ⇄ 有误差，不能当精确值用',
          numbers: [
            '1MB PDF base64 约 133 万字符会估出 32.5 万 token，API 实收约 2000',
            'tool_use：name+input 序列化后按 4 字节/token',
          ],
          source: 'tokenEstimation.ts:203-224, 391-435',
        },
        anchor: 'count',
      },
      {
        id: 'count-api',
        kind: 'mechanism',
        lane: 'count',
        label: '精确计数',
        badge: '按需',
        loss: 0,
        hover: {
          what: '要精确值就走 countTokens API；模型不可用退 Haiku 发 max_tokens:1 换 usage。',
          tradeoff: '精确 ⇄ 一次额外 API 调用',
          numbers: [
            'Bedrock 无 SDK 支持：动态加载约 279KB AWS SDK 走 CountTokensCommand',
            'Vertex 按允许列表过滤 beta 头，否则某些端点直接 400',
            '含 thinking 块必须带 budget_tokens:1024，否则参数不合法',
          ],
          source: 'tokenEstimation.ts:30-33, 167-186, 251-325, 437-495',
        },
        anchor: 'count',
      },
      {
        id: 'calc-cost',
        kind: 'mechanism',
        lane: 'bill',
        label: '五量计费',
        badge: '五量加权',
        loss: 0,
        hover: {
          what: '输入/输出/cache读/写按 Mtok 价折算，web search 每次 $0.01。',
          numbers: [
            'cache write 恒为输入价 1.25 倍，cache read 恒为 0.1 倍',
            'Sonnet $3/$15；Opus 4.5 $5/$25；Opus 4.6 fast $30/$150；Haiku 4.5 $1/$5',
            '未知模型发 tengu_unknown_model_cost，回退默认定价再退 COST_TIER_5_25',
            'Opus 4.6 按 usage.speed 在 fast 档与普通档间切换',
          ],
          source: 'modelCost.ts:36-87, 131-173',
        },
        anchor: 'cost',
      },
      {
        id: 'otel',
        kind: 'mechanism',
        lane: 'bill',
        label: '累计导出',
        badge: 'OTel双计数器',
        loss: 0,
        hover: {
          what: 'ModelUsage 按模型累加进 STATE，再喂 cost/token 两个 OTel 计数器。',
          numbers: [
            '计数器：claude_code.cost.usage 与 claude_code.token.usage',
            'fast mode 属性加 speed:fast——Opus 4.6 快慢档单价不同',
            'advisor 嵌套 usage 递归累加，单独发 tengu_advisor_tool_token_usage',
            '会话成本落盘项目配置，恢复时按 sessionId 读回',
            '金额分级取整：>$0.5 两位小数，否则四位',
          ],
          source: 'cost-tracker.ts:143-179, 278-321；state.ts:557-564, 968-973',
        },
        anchor: 'cost',
      },
      {
        id: 'budget',
        kind: 'decision',
        lane: 'bill',
        label: '输出预算?',
        badge: '<90%续推',
        loss: 1,
        hover: {
          what: 'feature TOKEN_BUDGET：每轮结束检查输出预算，未达 90% 注入 meta 消息推模型继续。',
          numbers: [
            'parseTokenBudget 支持 +500k 简写与 "use 2M tokens" 自然语言',
            '轮次输出=全局累计减轮次起点快照差',
            '反失控阀：连续续推 3 次且最近两增量 <500 token 判收益递减',
            'subagent 不参与预算续推，直接停',
          ],
          source: 'query/tokenBudget.ts:45-93；utils/tokenBudget.ts:3-73；state.ts:724-737',
        },
        anchor: 'cost',
      },
      {
        id: 'done',
        kind: 'terminal',
        lane: 'bill',
        label: '完成·/cost',
        hover: {
          what: 'formatTotalCost 拼接总成本、API 时长、墙钟时长、代码行数与分模型用量。',
          numbers: [
            '用过未知模型附"成本可能不准"提示',
            '按 canonical 短名聚合分模型用量',
          ],
          source: 'cost-tracker.ts:181-244',
        },
      },
    ],
    edges: [
      { from: 'breakpoint', to: 'sysprompt', label: '系统提示级', tone: 'main' },
      { from: 'sysprompt', to: 'ordering', label: '同纪律', tone: 'main', hover: '同一原则：易变内容后置或移出缓存键' },
      { from: 'ordering', to: 'ttl-latch', label: '进缓存键', tone: 'main', hover: '凡进缓存键的东西都必须会话稳定' },
      { from: 'ttl-latch', to: 'snapshot', label: '请求前哈希', tone: 'main' },
      { from: 'snapshot', to: 'break-judge', label: '响应回来', tone: 'main' },
      { from: 'break-judge', to: 'attribute', label: '确认失效', tone: 'main', hover: '双阈值滤噪：相对跌>5% 且绝对跌>2000 token' },
      { from: 'break-judge', to: 'usage-base', label: '正常', tone: 'main' },
      { from: 'attribute', to: 'usage-base', label: '上报后继续', tone: 'muted', hover: '上报不阻塞主链，计量计费照常' },
      { from: 'usage-base', to: 'estimate', label: '增量粗估', tone: 'main' },
      { from: 'estimate', to: 'count-api', label: '需精确', tone: 'fallback', hover: '粗估不够时换精确值，代价是一次额外 API 调用' },
      { from: 'count-api', to: 'calc-cost', label: '换usage', tone: 'fallback', hover: '精确计数请求换来的 usage 回流计量计费链' },
      { from: 'usage-base', to: 'calc-cost', label: '真实usage', tone: 'main', hover: '算钱只用真实 usage，不用估算值' },
      { from: 'calc-cost', to: 'otel', label: '五量累计', tone: 'main' },
      { from: 'otel', to: 'budget', label: '每轮结束', tone: 'main' },
      { from: 'budget', to: 'usage-base', label: '推回继续', tone: 'fallback', hover: '未达90%注入meta消息续推；连续3次且增量<500判收益递减' },
      { from: 'budget', to: 'done', label: '达标/递减', tone: 'main' },
    ],
  },
  why: {
    problem:
      'Agent 会话的成本由两个数字决定：每次请求重算多少前缀 token、这些 token 按什么价计费。缓存读价是输入价的 0.1 倍，命中一次省九成重算费——但缓存键的任何组成部分（断点位置、TTL、scope、beta 头、effort）变动都会让整个前缀失效，而 CLI 没有 tokenizer，窗口大小还要靠 usage 反推。成本在这里不是事后统计，而是参与请求构造的输入。',
    tradeoffs: [
      {
        choice: '恰好一个断点',
        gaveUp: '多断点更细的恢复点',
        reason:
          '服务端 Mycro 的轮次淘汰会释放不在保护边界上的 KV 页：两个标记让倒数第二位置的局部注意力页多活一轮，但没有任何后续请求从那里恢复，纯属浪费；skipCacheWrite 的分支查询把标记前移一位，写入变 no-op 合并，分支不把自己的尾巴留在缓存里。',
      },
      {
        choice: '会话内闩锁 1h 资格',
        gaveUp: 'live 读取计费状态',
        reason:
          '超额状态中途翻转会把 TTL 从 1h 变回 5m，cache_control 内容一变服务端缓存键即失效，注释量化每次翻转约打爆 20K token；资格与 GrowthBook allowlist 都在首次求值时闩进 bootstrap state——代价是用户会话中途升级或进入超额，本会话内不生效。',
      },
      {
        choice: '三层 token 计数',
        gaveUp: '内置 tokenizer',
        reason:
          'CLI 不打包 tokenizer：流式 usage 做权威基准、字节比例做增量粗估（JSON 2B/token、图片文档常量 2000）、countTokens API 做按需精确值；代价是粗估有误差，精确值要多发一次 API 调用，Bedrock 还得动态加载约 279KB 的 AWS SDK。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { title: '构造请求', note: '断点+TTL+摆放，稳住缓存键', anchor: 'breakpoint' },
      { title: '失效归因', note: '快照比对，双阈值判定', anchor: 'detect' },
      { title: 'token计量', note: 'usage基准+粗估+精确API', anchor: 'count' },
      { title: '计费累计', note: '五量加权，OTel双计数器', anchor: 'cost' },
      { title: '预算续推', note: '未达90%推回，递减止损', anchor: 'cost' },
    ],
  },
  how: [
    {
      id: 'breakpoint',
      title: '断点放置与缓存键纪律',
      explanation:
        'addCacheBreakpoints 的核心约束是每个请求恰好放一个消息级 cache_control，标记落在最后一条消息的最后内容块：user 字符串包成单块加标记，块数组只标最后一块；assistant 跳过 thinking 与 redacted_thinking 块。注释解释了为什么不是两个——Mycro 的轮次淘汰会释放不在保护边界上的 KV 页，两个标记纯属浪费。skipCacheWrite 的 fire-and-forget 分支把标记前移到倒数第二条，写入变 no-op 合并。同一纪律贯穿请求构造：系统提示按 SYSTEM_PROMPT_DYNAMIC_BOUNDARY 切静态/动态段分配 global/org scope；advisor 工具 schema 追加在 toolSchemas 之后；deferred tools 与 Chrome 指令改走 attachment 通道——易变的东西一律往请求尾部放或移出缓存键。',
      code: {
        file: 'src/services/api/claude.ts',
        lines: [3089, 3106],
        snippet: `  const markerIndex = skipCacheWrite ? messages.length - 2 : messages.length - 1
  const result = messages.map((msg, index) => {
    const addCache = index === markerIndex
    if (msg.type === 'user') {
      return userMessageToMessageParam(
        msg,
        addCache,
        enablePromptCaching,
        querySource,
      )
    }
    return assistantMessageToMessageParam(
      msg,
      addCache,
      enablePromptCaching,
      querySource,
    )
  })`,
      },
    },
    {
      id: 'ttl-latch',
      title: '1 小时 TTL 的闩锁',
      explanation:
        'getCacheControl 的标记体很小：type ephemeral，条件性附加 ttl 1h 与 scope global。是否启用 1h 由 should1hCacheTTL 决定，而用户的资格取决于"订阅且未进入超额计费"——这个状态可能在会话中途翻转，live 读取会让 TTL 从 1h 变回 5m，cache_control 内容改变直接使服务端缓存键失效，注释量化了代价：每次翻转约打爆 20K token。解法是把资格与 GrowthBook allowlist 都在首次求值时闩进 bootstrap state，会话内不变。同样的闩锁出现在 thinking 清理上：距上次 API 完成超过 CACHE_TTL_1HOUR_MS 才闩住清理行为。原则不变：凡是会进缓存键的东西，都必须是会话稳定的。',
      code: {
        file: 'src/services/api/claude.ts',
        lines: [403, 412],
        snippet: `  // Latch eligibility in bootstrap state for session stability — prevents
  // mid-session overage flips from changing the cache_control TTL, which
  // would bust the server-side prompt cache (~20K tokens per flip).
  let userEligible = getPromptCache1hEligible()
  if (userEligible === null) {
    userEligible =
      process.env.USER_TYPE === 'ant' ||
      (isClaudeAISubscriber() && !currentLimits.isUsingOverage)
    setPromptCache1hEligible(userEligible)
  }`,
      },
    },
    {
      id: 'detect',
      title: '缓存失效的两阶段归因',
      explanation:
        'promptCacheBreakDetection.ts（727 行）回答"这次没命中是客户端改了什么，还是服务端自己的事"。第一阶段 recordPromptState 在请求前对一切影响缓存键的输入算哈希（strip cache_control 的系统提示与工具、带 cache_control 的系统提示、模型、beta 头、effort 等），与上份快照逐项比对记入 pendingChanges，但此刻不发事件；参与哈希的工具先滤掉 defer_loading，避免 MCP 重连产生假阳性。第二阶段 checkResponseForCacheBreak 用真实 cache read token 判定：相对跌幅超 5% 且绝对超 2000 才算失效。确认后归因：客户端有变更按标志位拼原因串；无变更按距上条 assistant 消息的时间间隔落 TTL 假设，间隔小于 TTL 时约 90% 是服务端路由/淘汰。',
      code: {
        file: 'src/services/api/promptCacheBreakDetection.ts',
        lines: [483, 492],
        snippet: `    // Detect a cache break: cache read dropped >5% from previous AND
    // the absolute drop exceeds the minimum threshold.
    const tokenDrop = prevCacheRead - cacheReadTokens
    if (
      cacheReadTokens >= prevCacheRead * 0.95 ||
      tokenDrop < MIN_CACHE_MISS_TOKENS
    ) {
      state.pendingChanges = null
      return
    }`,
      },
    },
    {
      id: 'count',
      title: '没有 tokenizer 的三层计数',
      explanation:
        'CLI 不内置 tokenizer，上下文计量分三层。权威基准是流式 usage：从消息尾部找最近一条带真实 usage 的 assistant 消息，input+cache_creation+cache_read+output 四项求和；合成消息不算数，并行 tool_use 的同 message.id 多条记录要向前走到首条兄弟再切估算区间。增量粗估按块类型分治：文本 length/4，JSON 收紧到 2 字节/token，image 与 document 不按 base64 长度估——1MB PDF 会估出 32.5 万 token 而 API 实收约 2000，直接返回常量 2000。需要精确值走 countTokens API，主循环模型不可用时退化到 Haiku 发 max_tokens:1 的真实请求换 usage；Bedrock 要动态加载约 279KB 的 AWS SDK，含 thinking 块的请求必须带 budget_tokens:1024。',
      code: {
        file: 'src/utils/tokens.ts',
        lines: [46, 53],
        snippet: `export function getTokenCountFromUsage(usage: Usage): number {
  return (
    usage.input_tokens +
    (usage.cache_creation_input_tokens ?? 0) +
    (usage.cache_read_input_tokens ?? 0) +
    usage.output_tokens
  )
}`,
      },
    },
    {
      id: 'cost',
      title: '五量计费与预算续推',
      explanation:
        '响应流结束时 usage 进 calculateUSDCost：输入、输出、cache read、cache write 按每 Mtok 单价折算，web search 每次 $0.01。定价硬编码成档：cache write 恒为输入价 1.25 倍、cache read 恒为 0.1 倍——缓存定价就是把省下的重算折成 90% 折扣。addToTotalSessionCost 按模型累加 ModelUsage 写全局 STATE，再喂 claude_code.cost.usage 与 claude_code.token.usage 两个 OTel 计数器；未知模型发事件并回退默认定价。feature TOKEN_BUDGET 开启后每轮检查输出预算：未达 90% 注入 meta 消息把模型推回去继续，但连续续推 3 次且最近两增量都低于 500 token 判收益递减、停止续推；subagent 不参与预算续推。',
      code: {
        file: 'src/cost-tracker.ts',
        lines: [291, 301],
        snippet: `  getCostCounter()?.add(cost, attrs)
  getTokenCounter()?.add(usage.input_tokens, { ...attrs, type: 'input' })
  getTokenCounter()?.add(usage.output_tokens, { ...attrs, type: 'output' })
  getTokenCounter()?.add(usage.cache_read_input_tokens ?? 0, {
    ...attrs,
    type: 'cacheRead',
  })
  getTokenCounter()?.add(usage.cache_creation_input_tokens ?? 0, {
    ...attrs,
    type: 'cacheCreation',
  })`,
      },
    },
  ],
}

export default subsystem
