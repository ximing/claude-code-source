# 重做提案：layered-zoom 分层缩放

日期：2026-08-26
状态：提案
范围：site/ 全部 5 个子系统页 + 首页

## 0. 一句话

把站点当成一张可缩放的地图：L1 全站总图 → L2 子系统机制图 → L3 单机制放大。文字预算逐层收紧，常驻文字只允许是「标签」（节点标题、边标签、标尺刻度），一切解释、原因、权衡全部搬进 hover 浮层与点击放大面板。

## 1. 设计哲学

**图是地形，文字是地名。**

读者打开任何一页，看到的不是一篇文章配图，而是一张图配极少量地名。10 秒测试的通过标准：第一眼看到的是形状（几个节点、几条边、一根标尺），不是段落。why / what / how 不再对应页面的三个文字区块，而是对应三种交互：

- why → hover 节点/边/刻度时浮出的一两句话
- what → 图本身的形状（有几种机制、什么顺序、谁回退谁）
- how → 点击节点放大到 L3 面板里的解释 + 源码摘录

层间导航是这个哲学的核心：任何时候读者都要知道「我在哪一层、上面是什么、怎么回去」。这由一个常驻的 ZoomBar（缩放面包屑）承担，并且路由直接编码缩放层级——缩放状态可分享、可后退。

## 2. 三层模型

| 层 | 页面 | 内容 | 常驻文字预算 | 交互 |
|---|---|---|---|---|
| L1 | 首页 | 5 个子系统节点 + 关系边 | ≤90 字 | hover 出「一句话为什么」；点击进入 L2 |
| L2 | 子系统页 | 机制全图（泳道/标尺/状态机） | ≤220 字 | hover 出 why/tradeoff；点击进入 L3 |
| L3 | 子系统页内面板 | 单机制放大：解释 + 代码 + 权衡 | 面板内 explanation ≤200 字/节 | 关闭/切换节点/看源码 |

文字预算递减式收紧：L1 每节点 4–8 字标题，L2 每节点 ≤12 字标题 + ≤6 字徽章，hover 浮层单条 ≤80 字。hover 文字不计入常驻预算，但设单条上限防回潮。

### 2.1 路由编码缩放层（HashRouter 兼容）

```
#/                          → L1 总图
#/s/compaction              → L2 压缩机制图
#/s/compaction/n/microcompact → L2 图 + L3 面板打开在「微压缩」节点
```

L3 不是独立页面，是 L2 图上滑出的详情面板（drawer），但占用路由层级：浏览器后退 = 关面板 = zoom out，天然符合直觉。GitHub Pages 静态站不受影响（全是 hash）。

### 2.2 ZoomBar（空间感的来源）

页面顶部常驻一条细条：

```
◤ 总图  ›  上下文压缩  ›  微压缩          L3 · 单机制
```

- 每一段可点击：点「总图」回 L1，点「上下文压缩」关面板回 L2。
- 右端显示当前层级徽标（L1/L2/L3），hover 徽标解释这一层看什么。
- L2 图上每个节点也是「进入 L3」的入口，节点 hover 态出现一个 ⊕ 角标暗示可放大。
- L1→L2 用图内点击；L2→L1 用 ZoomBar。两个方向都有明确出口，不会迷路。

## 3. 页面结构（自上而下）

### 3.1 子系统页（新 SubsystemPage）

1. **ZoomBar**（常驻，~32px 高）
2. **页头**：H1 标题 + 一句话 summary（≤40 字，现有 summary 字段截紧复用）
3. **标尺条（可选，按页数据决定）**：如压缩页的 200K token 阈值标尺。无刻度类页面的子系统（如工具系统）省略此条
4. **L2 主图**：占首屏 ≥70%，整页的视觉主体
5. **L3 详情面板**（默认收起）：从右侧滑出，宽度 ~480px，内含 explanation + CodeBlock + Tradeoff 列表 + CodeChip；可同时与一个节点关联，切节点面板内容切换不收起
6. **页底一行**：`完整拆解见 articles/09-context-compaction.md` + 「↑ 回到总图」

**删除的常驻区块**：Why 段落（进标尺/节点的 hover）、TradeoffCard 列表（进各节点 hover 与 L3 面板）、How 常驻 explanation 列表（进 L3 面板）、左侧常驻大纲 nav（被 ZoomBar 取代——大纲本来就是导航，ZoomBar 是更好的导航）。

### 3.2 首页（L1 总图重做）

现有 OverviewMap 是 20 节点 × 7 层——信息密度本身违背了 10 秒原则。L1 只画**5 个已完成的子系统**：

```
        启动链路
            │ 装载
            ▼
      Agent 主循环 ──调度──► 工具系统 ──每次调用过闸──► 权限管线
            │ 每轮请求前整形
            ▼
        上下文压缩
```

- 5 个节点各带一句 ≤10 字定位语（复用现有 overviewNodes.why 截紧）
- 4 条关系边带 ≤8 字标签（装载/调度/过闸/整形）
- 15 个待补主题不画进图，收成图下方一行小字「另有 15 篇待补拆解 →」链到文章列表
- hover 节点浮层：一句话 why + 「进入 L2 →」

## 4. 压缩页完整图面设计（标杆页）

### 4.1 读者第一眼（0–10 秒）看到什么

自上而下三个形状，无任何段落文字：

1. **一根横标尺**：标着 `200K 窗口`，上面三个刻度 `−20K 警告` `−13K 自动触发` `−3K 手动阻塞`，触发线到右端的部分用渐红底色。读者立刻知道：这页和「快满了怎么办」有关。
2. **一条从左到右的主链**：四个泳道（阶段）——`写入时 → 请求前 → 阈值触发 → 溢出兜底`，像一条时间轴。读者立刻知道：有几种方式，按「什么时候动手」排队。
3. **链上 5 个实心节点 + 3 个虚线节点**，节点间有虚线回退边。读者立刻知道：主路径之外有兜底和降级。

10 秒结论：「这页讲上下文快满时的 5+ 种压缩手段，按触发时机排列，阈值到了先试一个、失败回退另一个。」——测试通过。

### 4.2 标尺（Gauge）

水平条，左 0 右 200K（`[1m]` 模型 1M 写进 hover）。刻度：

| 刻度 | 常驻标签 | hover 内容 |
|---|---|---|
| −20K | `警告线` | UI 变黄警告；与触发线之间约 7K 缓冲带，用户看到警告后还有几个回合主动干预。autoCompact.ts:28-65 |
| −13K | `自动触发` | 有效窗口（=模型窗口−摘要预留封顶 20K，p99.99 摘要 17,387 tokens 反推）再减 13K 即自动压缩。可用 CLAUDE_CODE_AUTO_COMPACT_WINDOW 压低窗口。autoCompact.ts:28-65 |
| −3K | `手动阻塞` | 自动压缩关闭时，距有效窗口 3K 处阻塞，必须先手动 /compact。autoCompact.ts:28-65 |
| 右端 | `200K 窗口` | 窗口必然被长任务填满（context.ts:9）；压缩的本质张力：每次都在「省 token」与「缓存失效」之间取舍。`[1m]` 模型窗口 1M |

标尺本身 hover（无刻度处）出「为什么压缩」：cache_creation 成本 + 缓存生命周期对齐——压缩时机要和缓存 TTL 对齐才划算。

### 4.3 主图：四泳道决策链

布局：横向 4 个泳道（lane），每道一个阶段标题（常驻 4–6 字），道内节点纵向排列；主链用实线箭头从左贯穿到右。

**泳道 A：写入时**

- 节点 `工具结果落盘`（徽章 `>阈值`）
  - hover what：单条结果超阈值、或按消息聚合预算超限（tengu_hawthorn_steeple）时，整条结果落盘，上下文只留 2KB 预览 + 路径。
  - hover tradeoff：省 token；代价是模型要用时得重新 Read 回读。Read 设 maxResultSizeChars: Infinity 的不持久化。
  - source：toolResultStorage.ts:272-334, 769-909

**泳道 B：请求前**（每次调模型前的整形链，边上标 `每轮`）

- 节点 `微压缩`（徽章 `>60min`）
  - hover what：距上条 assistant 消息超 60 分钟（缓存 TTL 已过期）时，清白名单工具（FileRead/Shell/Grep/Glob/WebSearch/WebFetch/FileEdit/FileWrite）的旧结果，留最近 5 条（下限 1 条），替换为 `[Old tool result content cleared]`。
  - hover why：趁缓存已冷时清，不额外失效缓存（GrowthBook tengu_slate_heron 门控）。
  - hover tradeoff：丢历史工具输出，换每轮请求更瘦。
  - source：microCompact.ts:253, 446-529
- 节点 `API 服务端清理`（徽章 `180K→40K`）
  - hover what：180K input token 触发，服务端清工具调用/结果到 40K（clear_tool_uses_20250919）；thinking 空闲 >1h 只留最近 1 turn。
  - hover tradeoff：零客户端成本；代价是 ant-only，外部构建不可用。
  - source：apiMicrocompact.ts:16-32, 82-87

**泳道 C：阈值触发**

- 节点 `会话记忆压缩`（徽章 `先试`）
  - hover what：autoCompact 触发时优先尝试：拿持续抽取的 session memory 当摘要 + 近期原文（≥10K token、≥5 条含文本消息，上限 40K）。双标志门控 tengu_session_memory + tengu_sm_compact。
  - hover tradeoff：省掉一次摘要 API 调用；代价是依赖记忆质量——超阈值返回 null，回退传统摘要。
  - source：sessionMemoryCompact.ts:57-61, 324-397
- 节点 `摘要压缩`（徽章 `兜底`）
  - hover what：丢全部历史 + 图片/文档块（换 `[image]` 标记），留 9 节固定结构摘要（剥掉 `<analysis>` 草稿）、边界消息、≤5 文件/总 50K/单文件 5K、技能 25K 附件。
  - hover tradeoff：信息损失最大但最可靠；fork 共享缓存路径降本（false 路径缓存命中仅 2%）。摘要请求自身 PTL 时 truncateHeadForPTLRetry 从头丢最旧消息组，丢 20%、最多重试 3 次；连续 3 次压缩失败熔断。
  - source：compact.ts:387, 1136, 1188-1200
- 节点 `部分压缩`（徽章 `手动`，主链外的侧挂节点）
  - hover what：手动 /compact 选一条消息为轴：from 模式摘要选中点之后、留前缀；up_to 模式反向。
  - hover tradeoff：from 保前缀缓存；up_to 前缀缓存失效、需剥旧边界。方向换缓存保留。
  - source：compact.ts:765-800; prompt.ts:206-267
- 守卫角标（挂在泳道标题旁的 ⚠ 小图标，非节点）
  - hover：递归守卫——session_memory / compact / marble_origami 这三个 fork 内禁止再触发压缩，否则死锁或销毁主线程已提交日志。autoCompact.ts:160-183

**泳道 D：溢出兜底（实验）**（整道虚线边框 + 「实验 · 门控 · 互斥」道标）

- 节点 `reactiveCompact`
  - hover what：放弃阈值判定，等 API 返回 prompt-too-long 后兜底压缩。
  - hover tradeoff：与主动阈值压缩互斥——开启时 shouldAutoCompact 直接 false。外部构建死码消除，契约留在注释。
  - source：autoCompact.ts:189-225
- 节点 `snip`
  - hover what：消息级裁剪历史。
  - hover tradeoff：裁剪后存活 assistant 的 usage 仍反映裁剪前上下文，需 snipTokensFreed 补偿估算器。
  - source：autoCompact.ts:189-225
- 节点 `contextCollapse`（徽章 `90%/95%`）
  - hover what：90% 提交线 / 95% 阻塞线的折叠投影。
  - hover tradeoff：抑制 autoCompact——后者触发线约 93%，正好卡在 90% 与 95% 之间，会抢跑炸掉 collapse 正要保存的细粒度上下文。
  - source：autoCompact.ts:189-225

### 4.4 边清单

| 边 | 样式 | 常驻标签 | hover |
|---|---|---|---|
| 落盘 → 微压缩 | 实线 | （无） | 决策顺序：写入时先卸，请求前再清 |
| 微压缩 → 会话记忆压缩 | 实线 | `仍超限` | 微压缩不够，阈值到才进 autoCompact |
| 会话记忆压缩 → 摘要压缩 | 虚线 | `失败回退` | 返回 null（不可用/超阈值）时回退传统摘要 |
| 摘要压缩 → 摘要压缩（自环） | 虚线 | `PTL×3` | 摘要请求自身 PTL：从头丢 20% 最旧消息组，最多 3 次；连续 3 次失败熔断（CC-1180） |
| 部分压缩 → 摘要压缩 | 细实线 | `同源` | 手动压缩复用摘要管线，方向由用户选 |
| contextCollapse ⇢ 阈值触发（道间） | 虚线抑制边 | `抑制` | collapse 启用时 autoCompact 被抑制，防止 93% 触发线抢跑 |
| 实验道 ⇢ 主链 | 虚线 | `互斥` | reactiveCompact 开启即关阈值判定；实验层与前四层是互斥/抑制，非递进叠加 |

### 4.5 交互行为

- **hover 节点**：富文本浮层（what/why/tradeoff 三段 + file:line 徽章），同时级联高亮——该节点的入边、出边、对端节点提亮，其余降透明度 40%。
- **hover 边**：浮层出边上文字，边两端节点提亮。
- **点击节点**：zoom 到 L3——路由变 `#/s/compaction/n/<id>`，面板滑出，图中该节点保持高亮描边（空间锚点：面板内容属于图上哪个节点一目了然）。
- **L3 面板内容**（以「摘要压缩」为例）：
  - 标题 + CodeChip（compact.ts:387）
  - explanation（现有 how['compact-main'].explanation 的对应部分，≤200 字）
  - CodeBlock（现有 excerpt 原样复用）
  - Tradeoff 三条（现有 why.tradeoffs 原样复用，不再常驻页面）
  - 「源码定位」列表：该机制所有 file:line 论断
- **首次访问引导**：L2 图上随机一个节点做一次 pulse 动画 + 一次性提示「悬停看原因 · 点击看实现」（localStorage 记录，只出现一次）。

## 5. 新增 DiagramSpec 草案

现有四种 kind（flow/pipeline/layered/stateMachine）统一收敛为一个新 kind，四种布局模式：

```ts
// 节点：常驻只有 title + badge；一切解释进 tip
export interface ZoomNode {
  id: string
  title: string                 // ≤12 字，常驻
  badge?: string                // ≤8 字，常驻角标，如 "180K→40K"、"手动"
  lane?: string                 // layout='lanes' 时所属泳道 id
  x?: number; y?: number        // layout='free' 时坐标（替代 stateMachine）
  tone?: 'default' | 'danger' | 'experimental'
  tip: NodeTip                  // hover 浮层内容（必填——没有解释的节点不许上图）
  detailId?: string             // 点击放大到 L3 的面板内容 id（对应 HowSection.id）
}

export interface NodeTip {
  what: string                  // 这是什么，≤60 字
  why?: string                  // 为什么存在/何时触发，≤80 字
  tradeoff?: string             // 怎么权衡，≤80 字
  source?: { file: string; lines: [number, number] }  // 论断挂源码
}

export interface ZoomEdge {
  from: string; to: string
  label?: string                // ≤8 字常驻边标签，如 "失败回退"
  style?: 'solid' | 'dashed' | 'inhibit'  // dashed=回退/兜底，inhibit=抑制
  tip?: string                  // hover 边说明，≤80 字
}

export interface ZoomLane { id: string; title: string; tone?: string; experimental?: boolean }

export interface GaugeMark { at: number; label: string; tip: string }
export interface Gauge {
  max: number; unit: string     // 如 { max: 200_000, unit: 'K tokens' }
  marks: GaugeMark[]
  tip: string                   // 标尺整体 hover：为什么存在这套阈值
}

export type ZoomDiagramSpec = {
  kind: 'zoom'
  layout: 'lanes' | 'free'      // lanes=列式泳道（压缩/权限/启动/工具），free=自由坐标（agent-loop 状态机）
  gauge?: Gauge
  lanes?: ZoomLane[]
  nodes: ZoomNode[]
  edges: ZoomEdge[]
}
```

`Subsystem` 类型调整：

```ts
export interface Subsystem {
  id: string; title: string; summary: string        // summary 收紧到 ≤40 字
  articleRef: { index: number; file: string }
  mapLine: string                                   // L1 总图上的一句话定位（≤10 字）
  diagram: ZoomDiagramSpec                          // 替代 what: DiagramSpec
  details: HowSection[]                             // 原 how 原样保留，渲染进 L3 面板
  tradeoffs: Tradeoff[]                             // 原 why.tradeoffs 上移一层，进 L3 面板
  // why.problem 字段删除：拆进 gauge.tip 与各节点 tip.why
}
```

旧四种 kind 的数据可机械迁移：flow/pipeline → lanes（每步一节点、顺序边），layered → lanes（每层一道），stateMachine → free。迁移期 Diagram 分发器同时认新旧 spec，迁完删旧。

## 6. 其余 4 页怎么套用

**启动链路（bootstrap）**：layout=lanes，五道泳道即现有五个 flow 步骤（cli 分发 → main 编排 → init 初始化 → 装配层 → 全局状态）。标尺条换成「冷启动时间轴」Gauge：刻度是预取省下的 ~130ms（MDM/keychain 顶层副作用点火）、28ms UDS bind 大头。节点 tip.why 放「--version 零 import 快路径」「import DAG 叶子」这类现有 note；三条 tradeoff（快路径分发/顶层副作用/全局单例）进 L3 面板。

**Agent 主循环（agent-loop）**：layout=free，唯一直接继承现有 StateNode x/y 坐标的页面。5 阶段节点 + 7 个 continue 恢复边是天然主角；边的 hover 放「withhold 可恢复错误」「transition 字段防重复排空」等恢复路径说明。级联高亮在这页价值最大：hover「恢复」类边时整条恢复环提亮，读者一眼看到哪些 continue 点构成回路。面板放 State 10 字段整体替换的不变量解释。

**工具系统（tool-system）**：layout=lanes，四道：契约 → 注册 → 调度 → 生命周期。调度道画两个并排节点「并发批」「串行批」，边标签「isConcurrencySafe(input)」，边 hover 放「Bash 对 ls 答安全、对 rm 答不安全；判定抛异常则保守降级串行」。注册道节点徽章标「feature 门」。分区调度的 30 行 reduce 进 L3 面板 CodeBlock。

**权限管线（permission）**：layout=lanes，四道：规则 → 模式 → 分类器 → handler 分流。规则道节点按编号步骤 1a/1b/2/3 排，徽章即编号；deny 节点 tone='danger'，一条 inhibit 边从「四种模式」指向「safetyCheck」，边 hover：「.git/.claude/shell 配置的修改永远弹窗，bypass 与 PreToolUse hook 也不能跳过」。分类器道节点 hover：「只在弹窗前 2 秒宽限期抢答，超时落回人工」。

## 7. 文字预算（整站）

| 位置 | 预算 | 分布 |
|---|---|---|
| L1 首页常驻 | ≤90 字 | H1+引言 ≤30；5 节点标题+定位 ≤40；边标签 ≤20 |
| L2 子系统页常驻 | ≤220 字 | H1+summary ≤50；泳道名 4×6=24；节点标题 ≤10×12=120；徽章+边标签 ≤60；标尺刻度 ≤30（可相互让渡，总量封顶） |
| hover 浮层单条 | ≤80 字 | what/why/tradeoff 每段各一条 |
| L3 面板每节 | ≤200 字 | explanation 原文超 200 字的拆节或截紧，完整版留 articles/ |
| 引导提示 | 一次性 12 字 | 「悬停看原因 · 点击看实现」 |

对照现状：压缩页常驻文字从 ~6.6k 字符降到 ≤220 字（97% 削减），全部解释文字仍在，只是从「默认展开」改为「悬停/点击展开」。

## 8. 复用 vs 新建

**直接复用**：
- Tooltip（升级为富文本载体：what/why/tradeoff 三段 + CodeChip，放宽 max-width 到 320px）
- CodeChip、CodeBlock（进 L3 面板，原样）
- TradeoffCard（从常驻区搬进 L3 面板，原样）
- OverviewMap 的 map-tip 自绘定位模式（富文本浮层的定位范本，推广到所有图）
- Layer/tone 配色变量（泳道底色、experimental 虚线道）
- anchor + scrollToId 联动机制（改造为 zoom 路由的参数解析）
- 内容数据：HowSection.explanation、CodeExcerpt、Tradeoff 原样保留，只是渲染位置从常驻列表搬到面板；现有 note 字段逐条改写为 NodeTip.what

**新建**：
- `ZoomGraph` 渲染器：lanes/free 两种布局（lanes 用列网格手写坐标，不做自动布线；free 直接吃 x/y）
- `Gauge` 标尺组件（SVG 横条 + 刻度 + hover）
- `ZoomBar` 面包屑（路由驱动）
- `DetailDrawer` L3 面板（路由驱动开关，explanation + CodeBlock + TradeoffCard + 源码定位列表）
- 级联高亮 hook：`useFocus(nodeId|edgeId)` 输出每个节点/边的透明度 class
- 边 hover 命中区（SVG 边上叠一条透明粗线做 hit area）
- 首次引导的 pulse 动画 + localStorage 一次性标记
- 触屏降级：tap 节点 = 出浮层，再 tap = 进 L3；窄屏（<720px）整图降级为按泳道分组的手风琴列表，浮层内容直接展开在条目内

## 9. 风险（诚实清单）

1. **hover 发现性**：读者可能不知道能 hover。缓解：一次性引导提示 + 节点统一的 hover 态（描边+⊕角标）。残余风险：仍有读者直奔面板——可接受，面板同样完整。
2. **触屏/移动端无 hover**：必须做 tap 等效与窄屏降级，工作量不小，是除数据重写外最大的工程量。
3. **可访问性与检索**：文字搬进 hover 后，屏幕阅读器与页内查找（Cmd+F）受损。缓解：浮层内容同时渲染为 visually-hidden 文本；L3 面板保留完整文字。
4. **手写 SVG 布局成本**：lanes 布局若节点数不均会难看。缓解：限制每道 ≤4 节点（超出即说明该页该拆层）；free 布局坐标全部手写进数据文件，不写布局算法。
5. **数据重写工程量**：5 页的 note/explanation 要逐条拆成 what/why/tradeoff 三段的 NodeTip，是纯粹的人工内容工作，约占整个重做 40% 工时；且拆分时必须回 articles/ 核对，不许凭记忆改写机制。
6. **三层路由的边界情况**：深链到不存在节点、面板打开时切子系统、浏览器前进后退与面板动画的竞态，需要集中测试。
7. **文字预算回潮**：hover 上限靠 code review 自觉。缓解：validate.ts 增加校验——title ≤12 字、tip 各段 ≤80 字、tip 必填，CI 直接卡住。
