# 重做提案：hero-flow —— 一图叙事流

- 日期：2026-08-26
- key：hero-flow
- 范围：可视化导览站 5 个子系统页 + 首页联动方式
- 标杆验收页：上下文压缩（compaction）

## 1. 设计哲学

**每页只有一张大流程图，这张图就是叙事本身。** 读者不读任何段落，顺着图的主干从左到右走一遍，就完整经历了这个子系统的一次生命周期。所有"为什么"不写在图外，而是长在图上：决策点画成菱形，hover 出原因；权衡直接标注在承载它的那条边上，hover 边出完整取舍；数字阈值画成标尺刻度而不是写在句子里。图下方的全部文字——源码摘录、深度解释、Tradeoff——折叠成附录，默认不可见，只服务想深挖的人。

一句话：把"图是文字的插图"彻底反转为"文字是图的脚注"。

### 三条不可妥协的规矩

1. **主干即叙事**：每页有一条视觉上加粗的主干（main spine），从"进入"到"离开"。读者 10 秒内能指出主干在哪、起点终点是什么。
2. **常驻文字只有 label**：节点上只留 ≤10 字的名称 + 可选 ≤8 字的数字徽章；边上只留 ≤8 字的条件词（yes / 超阈值 / 回退）。一切解释、原因、权衡、出处都在 hover。
3. **why 画在结构里，不写在段落里**："为什么压缩"不靠开篇 160 字段落，靠图顶部的窗口标尺（200K 硬顶 + 三条触发线）自己说话；"为什么多层并存"靠主干上五个阶段按粒度由细到粗排布自己说话。

## 2. 页面结构（自上而下）

```
┌─────────────────────────────────────────────────┐
│ 页头：面包屑 · H1 · 一句 takeaway（≤25 字）        │  ← 常驻
├─────────────────────────────────────────────────┤
│ Hero 图（占满首屏，目标 100vh 内主干完整可见）      │  ← 常驻
│  ├ 标尺带（可选，如 token 水位标尺）               │
│  ├ 主干 + 菱形决策 + 旁支/回退边                   │
│  └ 图例一行：■ 阶段 ◇ 决策 ─ 主干 ┄ 回退 · hover 看原因 │
├─────────────────────────────────────────────────┤
│ 节点索引条：节点名 chip 横排，点击→图上闪烁定位      │  ← 常驻（≤40 字）
├─────────────────────────────────────────────────┤
│ 附录（<details> 默认折叠，三节）：                 │  ← 默认不可见
│  ├ A. 源码深读：每节点一节，explanation + CodeBlock │
│  ├ B. 设计权衡：现 TradeoffCard 内容原样迁入       │
│  └ C. 延伸阅读 + 涉及源码文件清单                  │
└─────────────────────────────────────────────────┘
```

- **左侧大纲 nav 取消**，改为图上锚点：附录每节标题旁有"在图中定位"按钮，反向滚动到图并高亮该节点；hover 节点时附录对应节标题在折叠摘要里预热高亮。双向联动，但主导方向是图。
- 现状的 Why(problem 段落 + TradeoffCard) 与 How(H3+段落+CodeBlock) 两个区块**整节降格进附录**，字段结构不变（`why`/`how` 原样喂附录），只是渲染位置与默认可见性变了。这是本次重做能低成本落地的关键：数据层零迁移，只换页面骨架。

## 3. 压缩页完整图面设计（标杆页）

### 3.1 读者第一眼看到什么

首屏 = 顶部一条 token 水位标尺 + 下方一条五段主干。不读任何字也能说出："上下文有个 200K 的硬顶，越接近顶手段越狠；系统从写入那一刻起就在一层层拦，最后兜不住才全文摘要。"hover 任意菱形/边能看到原因和数字。这就是验收标准里"几种方式、为什么压缩、怎么权衡"的一眼答案。

### 3.2 标尺带（gauge，回答 why）

横向刻度条，0 → 200K（`[1m]` 模型 1M，hover 注明 context.ts:9），四个刻度标记：

| 刻度 | 常驻 label | hover 内容 |
|---|---|---|
| 180K | `API 清理 180K` | 服务端 context management 触发线：`clear_tool_uses_20250919` 策略，清到保留 40K（clear_at_least = trigger − target）。零客户端成本，ant-only。apiMicrocompact.ts:16-32 |
| −20K | `警告线 −20K` | UI 黄色警告。与触发线之间约 7K 缓冲带，用户看到警告后还有几个回合可主动 /compact 干预。autoCompact.ts:62-65, 93-145 |
| −13K | `自动压缩 −13K` | 触发线 = 有效窗口 − 13,000；有效窗口 = 窗口 − 摘要预留（封顶 20,000，按线上 p99.99 摘要输出 17,387 tokens 反推的工程常量）。autoCompact.ts:29, 33 |
| −3K | `手动阻塞线 −3K` | autoCompact 关闭时，留给手动 /compact 的最后余量。autoCompact.ts:62-65 |

标尺右端底色渐变到红，直观传达"必然填满"。hover 标尺本体：「200K 窗口注定被长任务填满；每次压缩都在省 token 与缓存失效之间取舍，所以压缩时机要与缓存生命周期对齐。」——这一句替代原 why.problem 整段。

### 3.3 主干（spine）：一次请求生命周期中的五道闸

主干自左向右，五个阶段节点用粗边串联；每阶段下挂机制节点；菱形为决策点；回退/实验用虚线边。坐标按 5 条泳道（lane）排布，泳道标题常驻：写入时刻 → 请求前 → 阈值判定 → 压缩执行 → 兜底与手动。

#### 节点清单（label 常驻，其余全进 hover）

**Lane 1 · 写入时刻**

- **A1 `工具结果落盘`**（mechanism，badge `>阈值`）
  - hover.what：单条工具结果超阈值，或同一条消息内结果聚合预算超限（tengu_hawthorn_steeple），整条落盘到 tool-results/，上下文只留 2KB 预览 + 路径。
  - hover.why：在写入那一刻就拦截，是粒度最细、损失最早可知的一层。
  - hover.tradeoff：省 token ⇄ 模型需要时得重新 Read 回读。
  - hover.numbers：预览 2KB；`maxResultSizeChars: Infinity`（如 Read）硬性不持久化——写盘再让模型读回等于循环；空结果替换为 `(xxx completed with no output)`（inc-4586：尾部空 tool_result 会让某些模型匹配到回合停止符）。
  - hover.source：toolResultStorage.ts:272-334, 769-909

**Lane 2 · 请求前（每次请求都过）**

- **B0 ◇ `闲置 >60min？`**（decision）
  - hover.why：服务端提示缓存 TTL 1 小时。距上条 assistant 消息超 60min（GrowthBook tengu_slate_heron）说明缓存已冷、前缀反正要全量重写，此时清理不付出任何额外缓存代价——清得越多重写量越小。
- **B1 `time-based 微压缩`**（mechanism，badge `留 5 条`）
  - hover.what：白名单工具（FileRead/Shell/Grep/Glob/WebSearch/WebFetch/FileEdit/FileWrite）的旧结果替换为 `[Old tool result content cleared]`，保留最近 5 条、下限钳制 1 条（slice(-0) 会保留全部；清空全部会让模型失去工作上下文）。
  - hover.source：microCompact.ts:253, 446-529
- **B2 `cached 微压缩`**（mechanism，badge `ant-only`）
  - hover.what：不改本地消息，注册工具结果、按计数阈值选出待删工具，生成 cache_edits 交 API 层做缓存编辑删除。
  - hover.why：只对主线程启用——防止 forked agent 把自己的工具结果注册进全局状态。
  - hover.source：microCompact.ts:305-399
- **B3 `API 服务端清理`**（mechanism，badge `180K→40K`）
  - hover.what：服务端原生 context management：180K input token 触发，清工具调用/结果到 40K；thinking 块单独走 clear_thinking 策略，空闲 >1h（缓存必然 miss）只留最近 1 个 turn。
  - hover.tradeoff：零客户端成本 ⇄ ant-only，外部用户不生效。
  - hover.source：apiMicrocompact.ts:16-32, 82-87

**Lane 3 · 阈值判定**

- **C0 ◇ `≥ 有效窗口 −13K？`**（decision，主干的总闸门）
  - hover.what：有效窗口 = 模型窗口 − 摘要预留（封顶 20K，p99.99 = 17,387 反推）。触发先查递归守卫：querySource 为 session_memory / compact / marble_origami 直接返回 false——压缩本身是 fork 出来的 agent，内部再触发会死锁。
  - hover.numbers：熔断：连续 3 次压缩失败放弃本回合（2026-03-10 当天 1,279 个会话 50+ 连失败，全局每天浪费约 25 万次 API 调用）。
  - hover.source：autoCompact.ts:160-183, 260-265

**Lane 4 · 压缩执行**

- **D0 ◇ `session memory 可用？`**（decision）
  - hover.what：双标志 tengu_session_memory + tengu_sm_compact 门控的实验路径，autoCompact 触发时优先尝试。
  - hover.why：会话记忆本就在持续抽取要点，直接拿来当摘要，省掉一次摘要 API 调用。
- **D1 `会话记忆压缩`**（mechanism，badge `10K–40K`）
  - hover.what：已有 session memory 当摘要 + 保留近期原文（≥10K token、≥5 条含文本消息、上限 40K）。保留后仍超阈值则返回 null，回退传统摘要。
  - hover.tradeoff：省一次摘要 API 调用 ⇄ 摘要质量依赖记忆抽取质量。
  - hover.source：sessionMemoryCompact.ts:57-61, 324-397
- **D2 `摘要压缩 compactConversation`**（mechanism，badge `9 节摘要`，主干上视觉最重的节点）
  - hover.what：调模型生成 9 节固定结构摘要（剥掉 <analysis> 草稿块），重建消息列表：边界消息 → 摘要 → 保留消息 → 附件（≤5 文件 / 总 50K / 单文件 5K / 技能 25K）。图片文档块替换为 `[image]` 标记。
  - hover.tradeoff：信息损失最大 ⇄ 但它是兜底，什么都能压。
  - hover.why：摘要请求首选 forked agent 缓存共享路径——与主对话完全相同的 cache-key 参数发起，命中主线程提示缓存；实验记录 false 路径缓存命中率仅 2%。注释禁止在此路径设 maxOutputTokens（会钳制 thinking budget 导致缓存失配）。
  - hover.source：compact.ts:387, 1188-1200；prompt.ts:61-143
- **D3 ◇ `摘要请求自身 PTL？`**（decision，挂在 D2 下方的重试环）
  - hover.what：待摘要的内容本身就超窗时，truncateHeadForPTLRetry 按 API-round 分组从头丢最旧消息组：解析得出缺口按缺口丢，解析不出丢 20%，最多重试 3 次（CC-1180：宁可有损丢最老上下文，也不让用户卡死）。
  - hover.source：compact.ts:227-291, 450-491

**Lane 5 · 兜底与手动（虚线泳道，视觉降权）**

- **E1 `手动 /compact`**（mechanism，badge `阻塞线前`）
  - hover.what：用户在 −3K 阻塞线前手动触发，走同一 compactConversation；支持 partialCompact 以选中消息为轴做方向性压缩。
  - hover.tradeoff：方向换缓存：'from' 摘要选中点之后、保留前缀（前缀缓存保留）；'up_to' 反向（前缀缓存失效，且必须先剥掉旧压缩边界，否则加载器反向扫描被旧边界截获、丢掉新摘要）。
  - hover.source：compact.ts:765-800；prompt.ts:206-267
- **E2 `实验层（互斥）`**（mechanism，badge `门控`）
  - hover.what：reactiveCompact（放弃阈值判定，等 API prompt-too-long 兜底）；snipCompact（消息级裁剪，需 snipTokensFreed 补偿估算——存活 assistant 的 usage 仍反映裁剪前上下文，估算器看不到省量）；contextCollapse（90% 提交 / 95% 阻塞线，抑制 autoCompact）。
  - hover.why：互斥而非叠加：autoCompact 触发线约 93%，正好卡在 collapse 的 90%/95% 之间，会和 collapse 抢跑、炸掉它正要保存的细粒度上下文。外部构建中实现被 feature() 死码消除，契约留在门控代码注释里。
  - hover.source：autoCompact.ts:189-225

#### 边清单（label 常驻 ≤8 字，hover 出权衡）

| from → to | label | tone | hover |
|---|---|---|---|
| A1 → B0 | `每次请求` | main | 整形链入口：每次调模型前按固定顺序过微压缩 →（实验：collapse 投影）→ 阈值判定 |
| B0 → B1 | `是` | main | 缓存已冷，清理零缓存代价——专挑缓存已失效的时刻动手 |
| B0 → B2 | `否` | main | 缓存还热，改用不动前缀的 cache_edits 删除 |
| B2 → B3 | `ant-only` | main | 两条互补：客户端注册、服务端执行 |
| B1/B2/B3 → C0 | `到判定` | main | 微压缩省得动就不进摘要 |
| C0 → D0 | `超阈值` | main | 先查递归守卫与熔断（hover C0） |
| C0 → 循环出口 | `继续` | main | 低于阈值，本回合不压缩 |
| D0 → D1 | `可用` | main | 省一次摘要 API 调用 ⇄ 依赖记忆质量 |
| D0 → D2 | `回退` | fallback | 记忆不可用或保留后仍超阈值（返回 null）→ 传统摘要 |
| D1 → D2 | `仍超` | fallback | sessionMemoryCompact 返回 null 的兜底路径 |
| D2 → D3 | `生成摘要` | main | fork 共享主线程缓存：cache-key 参数逐字对齐 |
| D3 → D2 | `丢 20% 重试` | fallback | 从头丢最旧消息组，最多 3 次；3 次连败触发熔断 |
| D2 → 循环出口 | `重建消息` | main | 边界消息→摘要→保留→附件；本迭代即用压缩后消息继续 |
| 标尺 −3K → E1 | `手动` | muted | 用户主动介入的最后窗口 |
| E2 ⤏ C0 | `抑制` | muted | collapse/reactive 开启时 shouldAutoCompact 直接 false——抢跑会毁掉细粒度上下文 |

#### 级联高亮

hover 任一节点：相邻边与对端节点提亮，其余降透明度 40%。hover 边：两端节点提亮。这让"回退路径"（D0→D2、D3→D2 两条 fallback 边）在不画更多文字的前提下可读。

### 3.4 附录（默认折叠）

- A 节"源码深读"：现有 `how` 四节（threshold / compact-main / micro / experimental）原样迁入，每节标题旁加"在图中定位"（→ C0 / D2 / B0 / E2 闪烁）。explanation 段落一个字不改——它们是 hover 装不下的深水区，但默认不占首屏。
- B 节"设计权衡"：三张 TradeoffCard 原样迁入。
- C 节"延伸阅读"：文章链接 + 涉及的 10 个源码文件清单。

## 4. 新增 DiagramSpec 草案

types.ts 新增一个 kind，其余四种保留（附录与旧图仍可用）：

```ts
// ---- heroFlow：一图叙事 ----
export interface HeroHover {
  what: string                 // 这是什么，≤60 字，必填
  why?: string                 // 为什么这样做（原因/动机）
  tradeoff?: string            // 权衡，统一格式「得到 ⇄ 代价」
  numbers?: string[]           // 关键数字/阈值清单，每条 ≤30 字
  source?: string              // file:line，渲染为 CodeChip
}

export type HeroNodeKind = 'stage' | 'decision' | 'mechanism' | 'terminal'

export interface HeroNode {
  id: string
  kind: HeroNodeKind           // decision 渲染菱形，stage 是主干粗节点
  lane: string                 // 所属泳道 id
  label: string                // 常驻，≤10 字
  badge?: string               // 常驻小徽章（数字/门控标记），≤8 字
  hover: HeroHover
  anchor?: string              // 对应附录 how[].id，双向定位
}

export interface HeroEdge {
  from: string
  to: string
  label?: string               // 常驻条件词，≤8 字（yes/超阈值/回退）
  hover?: string               // 边上的权衡说明（≤80 字）
  tone?: 'main' | 'fallback' | 'muted'  // 主干粗实线 / 回退虚线 / 实验灰虚线
}

export interface HeroLane { id: string; title: string; muted?: boolean }

export interface GaugeMark { at: number; label: string; hover: string }
export interface HeroGauge { max: number; unit: string; marks: GaugeMark[]; caption: string }

export type DiagramSpec =
  | ... // 现有四种保留
  | {
      kind: 'heroFlow'
      gauge?: HeroGauge          // 可选标尺带（压缩页用它回答 why）
      lanes: HeroLane[]          // 自左向右的泳道
      nodes: HeroNode[]
      edges: HeroEdge[]
    }
```

布局算法（不引图库）：lane = 列，列内节点纵向均分；主干取 `tone: 'main'` 边构成的最长路径自动加粗；decision 菱形尺寸由 label 长度决定；边用正交折线（lane 间水平、lane 内垂直），fallback 边自动绕行主干下方。每页数据文件只给拓扑与文案，不给坐标——这是把推广成本从"每页手绘坐标"降到"每页填一张表"的关键。

新增渲染组件：

| 组件 | 职责 | 复用自 |
|---|---|---|
| `HeroFlowDiagram` | heroFlow 渲染器：布局、泳道底色、边路由、级联高亮 | StateMachineDiagram 的绝对定位 + SVG 边经验 |
| `GaugeBar` | 顶部标尺带：刻度、渐变、mark hover | 新建，纯 SVG |
| `RichPopover` | 富文本浮层：what/why/tradeoff/numbers/source 分区，max-width 360px，hover 与 focus 双触发，触屏 tap 切换 | Tooltip 的 CSS 定位 + OverviewMap 的 map-tip 自绘定位模式 |
| `EdgeHitArea` | 边的隐形加粗 stroke（12px）做 hover 命中区 | Edge（现未被使用，直接改造） |
| `AppendixPanel` | <details> 折叠附录，三节结构，"在图中定位"按钮 | 现有 how/why 渲染逻辑迁入 |
| `NodeIndexBar` | 节点名 chip 横排，点击→滚动到图+节点闪烁 | anchor + scrollToId 联动机制 |

`NodeCard` 复用但砍掉常驻 note（heroFlow 里 label 即全部）；`CodeChip`、`CodeBlock`、Tradeoff 数据结构、tone 配色原样复用。

## 5. 其余 4 页怎么套用

**启动（bootstrap）**：主干 = 冷启动时间轴，泳道为「进程入口 → flag 分发 → 会话初始化 → REPL 就绪」。C0 式总闸门是 cli.tsx 的分发菱形「什么命令？」，各快路径（--version 零额外 import、print 模式、交互会话才加载 4683 行 main.tsx）挂为 mechanism 节点；MDM/keychain/网络预热画成从主干分出的 muted 旁支，边 label「挪出关键路径」，hover 放 tradeoff（极致快路径 ⇄ 分发与初始化逻辑分居两处）。gauge 不需要。

**Agent 主循环（agent-loop）**：天然闭环——主干是单轮 5 阶段（收集输入 → 调模型 → 执行工具 → 组装结果 → continue）画成环形，7 个 continue 点画成从各阶段回到环入口的 fallback 回边，每条回边 label 即 transition.reason，hover 解释该恢复场景的不变量。State 10 字段整体替换做成环心一个 terminal 节点，hover 放"整体替换 ⇄ 冗长"的权衡。这一页证明 heroFlow 能表达状态机，不止线性流程。

**工具系统（tool-system）**：主干 = 一次 tool_use 的生命周期，泳道「模型输出 → 路由 → 执行 → 结果回写」。路由菱形「哪个工具？」是视觉中心，各工具挂为 mechanism 节点群（badge 标并发/只读属性），边 hover 放统一接口的权衡（统一调度 ⇄ 每工具自管 schema、权限声明、并发策略）。

**权限（permission）**：主干 = 判定管道，泳道即优先级「deny 规则 → ask 规则 → allow 规则 → 兜底提示」。每一级是菱形「命中？」，命中边直接通向 terminal（允许/拒绝/询问），label「命中即短路」；每级 hover 放规则来源（用户/项目/本地设置的优先级次序）与为什么这个次序。这一页验证 heroFlow 对"纯决策链"的适配：没有阶段只有闸门，lane 退化为优先级带。

## 6. 文字预算

**常驻可见文字，整页 ≤ 260 字**（不含代码与图例符号）：

| 位置 | 预算 | 说明 |
|---|---|---|
| 页头 H1 + takeaway | ≤35 字 | 一句说清"这页讲什么" |
| 标尺带 labels | ≤30 字 | 4 个刻度 + 单位 |
| 泳道标题 | ≤20 字 | 5 条，每条 ≤5 字 |
| 节点 label + badge | ≤90 字 | 压缩页 13 节点，label ≤10 字、badge ≤8 字 |
| 边 label | ≤50 字 | 14 条边，每条 ≤8 字 |
| 图例 + 节点索引条 | ≤35 字 | 一行图例 + chip 文字 |

对照现状：仅 compaction.ts 的常驻 explanation+problem+note 就约 6.6K 字符，新方案常驻量约为其 4%。hover 文字单条上限 120 字（what 60 + why/tradeoff 60），全页 hover 总量不设限但不追求读完——它是按需取用的脚注。附录文字不限。

## 7. 风险（诚实清单）

1. **"全藏进 hover"可能藏过头**。最重风险：用户不 hover 就拿不到 why。缓解：takeaway 句 + 标尺 + 边 label 构成无 hover 的保底叙事；图例第一行明示"hover 节点看原因"；上线前找 2 个没读过源码的人做 10 秒测试。
2. **触屏无 hover**。tap 第一次展开 Popover、第二次跳转附录；窄屏（<768px）主干从横向改竖向重排（lane 变行），标尺带改竖条放左侧。这套降级逻辑是 HeroFlowDiagram 里实打实的布局分支，工作量不小。
3. **手写布局算法的边路由质量**。不引图库意味着正交折线+避让自己写，节点一多（agent-loop 的 7 条回边）容易交叉混乱。兜底：允许数据文件给 `hint?: { row?: number; bend?: 'up'|'down' }` 手工微调，但不允许全量手写坐标（否则推广成本失控）。
4. **5 页叙事骨架不齐**。压缩/bootstrap 是时序，agent-loop 是环，permission 是决策链——heroFlow 的 lane+拓扑模型都能装，但"一条主干走一遍就懂"对权限页不成立（它是短路判定而非流程）。接受这个差异：硬目标只要求 10 秒说出"这页讲什么、重点是什么"，决策链图同样能做到。
5. **旧四种 DiagramSpec 与 heroFlow 并存**的维护面。缓解：附录保留旧组件渲染，主页 OverviewMap 不动；heroFlow 先只在压缩页落地，验收通过再逐页迁移，每页迁移=填一份 nodes/edges 数据表。
