# 可视化导览站重做：具象实物（concrete-artifact）

日期：2026-08-26
状态：提案
范围：site/ 全部 5 个子系统页 + 首页联动方式

## 1. 设计哲学

不画抽象方框，直接画系统里那个真实存在的东西。每个子系统页的第一屏是一个"实物场景"：压缩页画上下文窗口本身——一条 200K token 的容量条，阈值线画在真实刻度上，五种压缩机制画成五台在不同时刻把条子变短的机器，before/after 直出。读者认实物，不认概念：看到"条子涨过红线 → 机器把它削短"就理解了压缩，文字只负责回答"为什么"，且只在 hover 时出现。

三条推论：

1. **一眼三问**：任何一页打开 10 秒，读者能从图面直接回答——这页讲什么（实物是什么）、有几条路（数得出几个 glyph）、关键权衡在哪（before/after 对比、红线位置）。why 的全部细节、how 的解释文字，一律不进常驻视野。
2. **文字分级**：常驻文字只有标签（≤10 字/个）；解释、原因、数字出处进 hover Popover；长文与代码留在 How 区。hover 不到的地方（触屏/键盘）用点按与焦点等效打开，窄屏降级为卡片列表。
3. **数据即场景**：场景全部由 TS 数据文件驱动，每条 hover 文案挂源码 file:line，与现有 `CodeExcerpt`/`CodeChip` 体系同源。

## 2. 页面结构（自上而下，5 页共用）

```
┌─────────────────────────────────────────────┐
│ 左侧大纲 nav（保留现状）                       │
│ H1（≤12字） + 一句话定位（≤30字）              │
│ ┌─────────────────────────────────────────┐ │
│ │ HERO 场景图（全宽 SVG，480–600px 高）      │ │
│ │  = 现状 What + Why 的合体，图内只有短标签   │ │
│ │  右上角一个「?」badge：hover 出 why.problem│ │
│ └─────────────────────────────────────────┘ │
│ 图例条：4–6 个视觉语言 chip（线=阈值 虚线=回退…）│
│ 权衡抽屉：<details>「3 个关键权衡 ▾」默认收起    │
│ How 区（保留）：H3 + CodeChip + 代码块常驻；     │
│   explanation 段落从常驻移除，挂到 H3 的 Popover │
│ 延伸阅读（保留）                                │
└─────────────────────────────────────────────┘
```

与现状的差异：

- **What/Why 两节合并进 Hero**。`why.problem`（约 160 字）进 Hero 的「?」Popover；三张 TradeoffCard 的 reason 拆进对应节点的 hover，卡片本体收进默认折叠的 `<details>` 抽屉（保住无 hover 路径与 SEO 文本）。
- **How 节的 explanation（4 段 × 250–400 字）从常驻移除**，挂到 H3 标题旁的 Popover（hover/focus/点按），代码块保持常驻。How 区变成"代码 + 按需解读"。
- **NodeCard 的常驻 note 全站取消**。note 文案原样搬进 `tip.body`（types.ts 字段不用改，只改渲染）。
- **双向联动**：hover 节点 → 相关节点/边级联高亮、其余 dim 至 30%；点击节点 → `scrollToId(anchor)` 且目标 How 节 flash 一次；How 节进入视口 → 对应节点 pulse（`useActiveSection` 已存在，反向映射新增）。

## 3. 压缩页 Hero 完整设计（标杆页）

场景名：**容量条与五台机器**。一张 1080×600 SVG，上下两个共享刻度的区域：

- 上半：**容量条**（the gauge）——0–200K token 横条，阈值线画在真实比例位置；右侧 150K–200K 区间附带放大 inset（五条线挤在最右 10%，等比绘制不可读，必须放大）。
- 下半：**时刻轴**（the timeline）——一次请求生命周期的四个时刻：`写入时 → 请求前 → 阈值触发 → 手动/兜底`，五台机制机器 + 部分压缩 + 实验 glyph 挂在各自时刻上，每台机器内嵌 before→after 迷你条。

### 3.1 节点清单：容量条（7 个 marker + 1 个 zone + 1 个 fill）

| # | 节点 | 常驻标签 | 刻度 | hover 内容（tip.body，真实出处） |
|---|---|---|---|---|
| G0 | 窗口总量 | `200K` | 200,000 | 上下文窗口是硬约束：200K token 注定被长任务填满（`[1m]` 模型为 1M，`CLAUDE_CODE_MAX_CONTEXT_TOKENS` 可覆盖）。压缩不可避免，问题只在何时、以多大损失进行。`context.ts:9` |
| G1 | 摘要预留 | `预留 −20K` | 180,000–200,000 区间着色 | 有效窗口 = 模型窗口 − 摘要输出预留，封顶 20,000。依据是线上 p99.99 的摘要输出 17,387 tokens——用分位数反推的工程常量，不是理论值。`CLAUDE_CODE_AUTO_COMPACT_WINDOW` 可再压低窗口。`autoCompact.ts:29` |
| G2 | 警告线 | `警告 −20K` | 有效窗口−20,000 | 剩 20K 时 UI 亮黄色警告。警告线与触发线之间约 7K token 缓冲带，用户看到警告后还有几个回合主动干预。`autoCompact.ts:62-65` |
| G3 | 自动压缩线 | `自动 −13K` | 有效窗口−13,000 | `getAutoCompactThreshold = 有效窗口 − 13,000`。越线：先试 sessionMemoryCompact，失败回退摘要压缩；连续 3 次失败熔断——2026-03-10 当天有 1,279 个会话连续失败 50+ 次（最高 3,272 次），全局日浪费约 25 万次 API 调用。`autoCompact.ts:70, 260-265` |
| G4 | 手动阻塞线 | `阻塞 −3K` | 有效窗口−3,000 | autoCompact 关闭时的最后余量：剩 3K 即阻塞，只能手动 `/compact`。`autoCompact.ts:62-65` |
| G5 | API 清理线 | `API 180K→40K` | 180,000 | 服务端 context management（ant-only）：input 达 180K 按 `clear_tool_uses_20250919` 清到 40K；thinking 空闲超 1 小时只留最近 1 个 turn。零客户端成本。`apiMicrocompact.ts:16-32, 82-87` |
| G6 | 实验区 bracket | `实验 90–95%` | 有效窗口 90%–95% 阴影带 | contextCollapse 提交线 90%、阻塞线 95%，autoCompact 触发线约 93% 正好卡在中间——两者互斥：collapse 开启时抑制 autoCompact，避免抢跑炸掉它正要保存的细粒度上下文。`autoCompact.ts:201-223` |
| G7 | 当前填充 fill | `≈189K` | 填充到 G3 之右 | （视觉叙事：条子已越过红线，压缩正在发生。各段 hover 见 A1–A5 的 after 状态） |

### 3.2 节点清单：五台机器 + 2 个附属 glyph（时刻轴上）

每台机器 = 一个 glyph：上方 `when` 徽章（≤6 字）+ 机名（≤8 字）+ before→after 迷你条（`keep/drop/stub/summary` 四色段）。hover 出完整 Popover。

| # | 机器 | when 徽章 | before→after（图面） | hover 内容 |
|---|---|---|---|---|
| A1 | 落盘 toolResultStorage | `写入时` | 整条结果块 → 2KB stub + 磁盘图标 | 触发：单条结果超阈值，或按消息聚合预算超限（`tengu_hawthorn_steeple`）。丢：整条结果；留：2KB 预览 + 文件路径。`maxResultSizeChars: Infinity` 的 Read 硬性不持久化——写盘再让模型 Read 回读等于循环。权衡：省 token，但模型要用时得重新 Read。`toolResultStorage.ts:272-334, 769-909` |
| A2 | 微压缩 microCompact | `请求前` | 8 个工具结果块 → 旧块变灰（`[Old tool result content cleared]`），留最近 5 块 | 触发：距上条 assistant 消息超 60 分钟（`tengu_slate_heron`）——此刻 1 小时缓存 TTL 已过期，前缀反正要全量重写，清得越狠重写越少。只清白名单 8 工具（FileRead/Shell/Grep/Glob/WebSearch/WebFetch/FileEdit/FileWrite）；留最近 5 条，下限钳制为 1（`slice(-0)` 会保留全部）。`microCompact.ts:253, 446-529` |
| A3 | API 服务端清理 | `请求前·服务端` | 条子 180K→40K 阶梯跌落 | 见 G5。另注：工具清理 ant-only；cached microcompact 不改本地消息，生成 `cache_edits` 交 API 层做缓存编辑。`apiMicrocompact.ts:16-32, 82-87`；`microCompact.ts:305-399` |
| A4 | 记忆压缩 sessionMemoryCompact | `阈值·先试` | 全条 → 短条 = 记忆块 + 近期原文块 | autoCompact 触发后优先尝试（`tengu_session_memory` + `tengu_sm_compact` 双门控）：拿持续抽取的会话记忆当摘要，省掉一次摘要 API 调用。留：记忆 + 近期原文（≥10K token、≥5 条含文本消息，上限 40K）；保留后仍超阈值返回 null，回退传统摘要。`sessionMemoryCompact.ts:57-61, 324-397` |
| A5 | 摘要压缩 compactConversation | `阈值·兜底` | 全条 → 短条 = 摘要块 + 边界消息 + 附件块 | 丢：全部历史，图片/文档块换 `[image]` 标记；留：9 节固定结构摘要（剥掉 `<analysis>` 草稿）+ 边界消息 + 附件（≤5 文件/总 50K/单文件 5K/技能 25K）。信息损失最大但兜底。摘要请求走 fork 共享主线程缓存（false 路径命中率仅 2%）；请求自身 PTL 时 `truncateHeadForPTLRetry` 从头丢 20%×3 次（CC-1180）。`compact.ts:387, 1136, 1188-1200, 122-130` |
| A6 | 部分压缩 partialCompact | `手动` | 条子从中点切开，两种方向两种着色 | 以用户选中消息为轴：`'from'` 摘要选中点之后、保留前缀（前缀缓存得以保留）；`'up_to'` 反向，前缀缓存失效，且须先剥掉旧压缩边界。两套 prompt 模板，`'up_to'` 把第 9 节换成"继续工作所需上下文"。`compact.ts:765-800`；`prompt.ts:206-267` |
| A7a | reactiveCompact（ghost glyph） | `实验` | — | 被动模式（`tengu_cobalt_raccoon`）：放弃阈值判定，`shouldAutoCompact` 直接 false，等 API 返回 prompt-too-long 后兜底。`autoCompact.ts:189-199` |
| A7b | snipCompact（ghost glyph） | `实验` | — | 消息级裁剪。`snipTokensFreed` 参数专为它存在：snip 删消息后存活 assistant 的 usage 仍反映裁剪前上下文，估算器看不到省量，须减去粗差值。`autoCompact.ts:163-167, 225` |
| A8 | 递归守卫（盾 glyph，挂在 A4/A5 上方） | `守卫` | — | session_memory 与 compact 是 forked agent，内部再触发 autoCompact 会死锁，`shouldAutoCompact` 直接 return false；marble_origami（ctx-agent）同样豁免——它触发压缩会让 `resetContextCollapse()` 销毁主线程已提交日志（模块级状态跨 fork 共享）。`autoCompact.ts:160-183` |

「?」badge（Hero 右上）= why.problem + 缓存张力总结：每次压缩都在"省 token"与"缓存失效"之间取舍——time-based MC 专挑缓存已冷时动手，cached MC 用 cache_edits 不动前缀，摘要走 fork 共享缓存。压缩点要与缓存生命周期对齐。

### 3.3 边清单

| # | 边 | 画法 | hover |
|---|---|---|---|
| E1 | A4 → A5 | 虚线箭头 | 失败/不可用/双标志未开时回退：`trySessionMemoryCompaction` 返回 null 后落到 `compactConversation`。`autoCompact.ts:288-321` |
| E2 | G6 实验区 ↔ G3 自动压缩线 | 红色抑制符（⊣⊣） | 互斥而非叠加：触发线 ~93% 卡在 collapse 90%/95% 之间，会抢跑炸掉细粒度上下文。`autoCompact.ts:201-223` |
| E3 | A5 自环 | 循环小箭头 + `×3` | 摘要请求自身 PTL 的重试：能解析缺口按缺口丢，否则丢 20% 分组，最多 3 次（CC-1180）。`compact.ts:227-291, 450-491` |
| E4 | A5 上熔断徽章 | `×3` 断流符号 | 连续 3 次压缩失败即放弃本回合重试。`autoCompact.ts:70, 260-265` |
| E5 | A1→A2→A3→A4/A5 | 时刻轴细线串联（无箭头，纯时序） | 无 hover，轴本身即"决策顺序" |

### 3.4 用户第一眼看到什么（10 秒测试脚本）

打开页面：一条快涨的容量条，右端挤着几条彩色竖线，最红的「自动 −13K」被填充越过；下方五台机器排在不同时刻，每台都把一根长条变短，其中两台之间有虚线。读者不需要读任何句子就能说出：**这页讲上下文会满、有几种办法把它弄短、它们在不同时刻动手且有先后兜底**。hover 任意元素得到为什么与源码出处。

## 4. 新增组件与 DiagramSpec 草案

### 4.1 共享协议（所有场景共用）

```ts
// types.ts 新增
export interface CodeRef { file: string; lines: [number, number] }
export interface TipContent {
  title: string            // ≤16字
  body: string             // ≤200字，hover 正文（why/触发/丢留/数字出处）
  tradeoff?: string        // ≤40字，"省什么 / 失什么" 一行
  source?: CodeRef         // 渲染为 CodeChip
  anchor?: string          // Popover 内「跳到实现」链接 → How 节
}
export interface Hotspot {
  id: string
  label: string            // 常驻短标签 ≤10字
  tip: TipContent
  anchor?: string          // 点击跳转的 How 节 id
  tone?: 'info' | 'warn' | 'trigger' | 'block' | 'experiment' | 'guard'
}
```

### 4.2 压缩页：`GaugeSceneSpec`

```ts
export interface GaugeMarker extends Hotspot { at: number }               // 绝对刻度
export interface GaugeZone extends Hotspot { from: number; to: number }   // 区间（预留区/实验区）
export interface BarSeg { kind: 'keep' | 'drop' | 'stub' | 'summary'; size: number; tip?: TipContent }
export interface GaugeAction extends Hotspot {                             // 时刻轴上的机器
  when: string                 // ≤6字徽章：写入时/请求前/阈值·先试/手动
  before: BarSeg[]
  after: BarSeg[]
  ghost?: boolean              // 实验 glyph 降透明度
}
export interface GaugeEdge {
  from: string; to: string     // hotspot id
  style: 'fallback' | 'suppress' | 'retry' | 'sequence'
  tip?: TipContent
}
export type SceneSpec =
  | { kind: 'gaugeScene'; total: number; unit: string;
      fill?: { at: number; segments?: BarSeg[] };
      markers: GaugeMarker[]; zones?: GaugeZone[];
      actions: GaugeAction[]; edges?: GaugeEdge[];
      inset?: { from: number; to: number } }   // 右侧放大区
// DiagramSpec 联合类型追加该成员
```

### 4.3 其余四页的场景 Spec（字段草案，第 5 节详述用法）

```ts
| { kind: 'loopBelt';                                    // agent-loop：传送带 + State 卡
    stages: Hotspot[];                                   // 5 阶段，按序排在带上
    rider: { label: string; tip: TipContent };           // State 卡（10 字段整体替换）
    chutes: Array<{ from: string; to: string; label: string; tip: TipContent }>; // 7 个 continue 滑道
    hold?: Hotspot }                                     // withhold 暂存仓
| { kind: 'gateCorridor';                                // permission：安检走廊
    checkpoints: Array<Hotspot & { code: string }>;      // 1a..3 编号闸门，顺序即策略
    modes: Hotspot[];                                    // 四种模式变换闸机
    exits: Array<Hotspot & { verdict: 'allow'|'deny'|'ask' }>; // 三扇门
    sideWindow?: Hotspot }                               // 分类器 2 秒沙漏窗口
| { kind: 'waterfall';                                   // bootstrap：import 瀑布
    lanes: Array<{ label: string; bars: Array<{
      start: number; duration: number; label: string;
      weight?: string; tip: TipContent; lazy?: boolean }> }>;
    exits?: Array<Hotspot & { atBar: string }>;          // --version 零 import 提前出口
    savings?: Hotspot[] }                                // ~130ms 预取标注
| { kind: 'partition';                                   // tool-system：分拣线
    input: Array<Hotspot & { safe: boolean | 'unknown' }>; // tool_use 块（Bash ls ✓ / rm ✗）
    batches: Array<{ parallel: boolean; items: string[]; tip: TipContent }>;
    fallback: Hotspot }                                  // 解析失败/判定抛异常 → 串行
```

### 4.4 新增/改造组件清单

| 组件 | 状态 | 说明 |
|---|---|---|
| `SceneCanvas` | 新增 | SVG 容器：viewBox 自适应、暗色 token、inset 支持、响应式缩放 |
| `Hotspot` | 新增 | 可聚焦 `<g tabindex>`：hover/focus/tap 打开 Popover；驱动级联高亮（关联 id 组其余 dim 30%） |
| `Popover` | 新增 | 富文本浮层（title + body + tradeoff 行 + CodeChip + 跳转链接），max-width 360px；定位复用 OverviewMap 的 map-tip 自绘定位并做视口钳制。现有 `Tooltip`（纯文本、260px）保留给简单场景 |
| `GaugeScene` | 新增 | 压缩页渲染器（容量条 + inset + 时刻轴 + 边） |
| `LoopBelt` / `GateCorridor` / `Waterfall` / `PartitionBoard` | 新增 | 其余四页渲染器；共享 SceneCanvas/Hotspot/Popover，只有布局数学不同 |
| `LegendStrip` | 新增 | 图例 chip 条（每页 4–6 个，数据驱动） |
| `TradeoffDrawer` | 新增 | `<details>` 折叠容器，包现有 `TradeoffCard` |
| `NodeCard` | 改造 | 常驻 note 移除；note 改喂 `tip` |
| `Diagram` 分发 | 改造 | 追加 5 个 scene kind；旧 4 种保留作次级图与降级视图 |
| 数据结构 | 改造 | `Subsystem` 增 `hero: SceneSpec`；`what` 降为可选次级图；`Tradeoff` 增可选 `attachedTo?: string`（hotspot id，用于 hover 内嵌对应权衡行）；`validate.ts` 增校验：label ≤10 字、tip.body ≤200 字、anchor 必须存在于 how[].id |

## 5. 其余四页怎么套用

**bootstrap 启动链路 → 具象物：import 瀑布（DevTools network waterfall）。** 这个系统的真物本来就是"模块求值瀑布"。横向时间轴三条泳道：cli.tsx（302 行入口短条，十余条 flag 快路径画成提前出口箭头，`--version` 零 import 直接出图）、main.tsx（4683 行最重长条）、预取泳道（MDM/keychain 在瀑布起点并行点火，标注 `~130ms`）。一眼看到：快路径有多快、重活集中在哪、什么被挪出了关键路径。hover 放：memoize 保证 init 一次、CA 证书先于 TLS、setup/getCommands 并行（28ms 大头 UDS bind）、顶层副作用用自定义 lint 规则换性能的权衡。数据几乎全部来自现有 `what.steps` 与 `how` 的 note/explanation 改写。

**agent-loop 主循环 → 具象物：传送带 + 一张 State 记录卡。** 真物是那个 10 字段 State 结构在循环里整体替换。5 阶段（轮开始 → 上下文整形 → API 调用 → 工具分发 → 收尾分岔）排在环形传送带上，State 卡骑车巡场；7 个 continue 点画成把卡扔回起点的滑道，各自 hover 写明该点重置了哪些字段（不变量即代码）；API 阶段旁挂 withhold 暂存仓：prompt-too-long/媒体过大/max_output_tokens 先不 yield（cowork/desktop 见 error 即终止，提前 yield 会让恢复循环白跑）。一眼看到：是个循环、状态只有一张卡、出口很多但都画出来了。现有 `stateMachine` 数据的 states/transitions 字段可直接映射为 stages/chutes。

**tool-system 工具系统 → 具象物：分拣线。** 真物是 `partitionToolCalls` 那一次 reduce。传送带上进来一串 tool_use 块，每块过 `isConcurrencySafe(input)` 安检：Bash 块双面——`ls` 面绿色 ✓、`rm` 面红色 ✗（同一工具按输入给不同答案，这是本页最该被一眼看到的事实）；连续安全块合并成并发批（并排堆叠），不安全块各自成串行批（独占一格），批次边界画同步线。旁挂 fail-closed 安全出口：safeParse 失败、判定抛异常（如 shell-quote 解析失败）一律进串行。hover 放：超宽 Tool 契约与 buildTool 默认不并发安全/非只读的兜底、注册表 feature 门求值。并发度不满的代价（[Read,Read,Edit,Read] 最后一个 Read 等 Edit）画成分拣线上一个被拦下的块，hover 解释。

**permission 权限管线 → 具象物：安检走廊 + 三扇门。** 真物是 `hasPermissionsToUseToolInner` 的编号提前返回序列——顺序即策略。走廊里闸门按 1a→1b→…→3 排列：1a deny 红色永远最先；1g safetyCheck 挂"bypass 免疫"盾牌（.git/、.claude/、shell 配置永远弹窗）；2a 才轮到模式闸机（bypass/acceptEdits/plan/auto 四档变换）；尽头三扇门 allow/deny/ask，各挂后果标签（清零拒绝计数/记录 denialTracking/弹窗）。分类器是走廊旁带 2 秒沙漏的快速窗口：只在弹窗前宽限期抢答，超时常回人工——"旁路而非必经"用它在走廊外的事实直接表达。hover 放各编号步的豁免条件与"调整任一编号顺序就改变可跳过集"的代价。

首页 OverviewMap 已是"具象"路线（七层架构实物图），本次只需：节点的常驻 `why` 移入 map-tip（现状 hover 已有浮层，把 why 从窄屏降级卡片列表之外的常驻位置撤掉），principle-detail 三卡进折叠抽屉。首页不做新场景。

## 6. 文字预算

每页常驻可见文字 ≤ **330 字**（代码块不计入），分布：

| 位置 | 预算 | 说明 |
|---|---|---|
| H1 + 一句话定位 | ≤45 字 | 现状 summary 压缩 |
| Hero 图内标签 | ≤18 个 × ≤10 字 ≈ 140 字 | marker 标签、机器名、when 徽章、刻度数字 |
| 图例条 | ≤24 字 | 4–6 个 chip |
| 权衡抽屉标题 + 「?」badge | ≤14 字 | |
| How 区标题 + CodeChip | ≤80 字 | 4 节 |
| 延伸阅读 | ≤25 字 | 现状不变 |

移出常驻的文字（以压缩页计）：why.problem ~160 字 →「?」Popover；tradeoffs 3×~100 字 → 节点 hover + 折叠抽屉；how explanation 4×~300 字 → H3 Popover；图内 note 9×~40 字 → 机器 hover。压缩页常驻文字从约 6.6k 字符降到 ~330 字，**95% 的解释性文字改为按需出现**。Popover 单条 body 上限 200 字（validate.ts 强制），长文一律指向 How 节与 articles/。

## 7. 风险与对策

1. **hover 依赖排斥触屏与键盘**。对策：Hotspot 全部 `tabindex` + aria-label，tap 与 focus 等效打开 Popover；窄屏（<768px）整图降级为卡片列表（OverviewMap 已有此模式，推广到 5 页）。代价：每页要写降级视图数据，工作量接近 ×1.5。
2. **五个定制渲染器质量参差、工期大**。对策：共享 SceneCanvas/Hotspot/Popover 三件套，渲染器只写布局数学；分阶段落地——第一阶段只做压缩页 GaugeScene + 三件套 + NodeCard 改造，过 10 秒测试后再推广；未迁移页保留现有渲染不阻塞上线。
3. **刻度失真**：13K 在 200K 里只占 6.5%，五条线挤在右端，等比绘制不可读。对策：右侧 150K–200K 放大 inset（inset 字段已入 spec）；inset 与原条之间画对焦连线，避免读者误以为是另一条刻度。
4. **hover 里读长文体验差**。对策：tip.body 硬上限 200 字；权衡浓缩成 ≤40 字 tradeoff 行；完整论述只在 How 节与 articles/，Popover 给「跳到实现」链接。hover 是路标不是正文。
5. **内容漂移**：hover 文案进数据文件后无人校对易过时。对策：validate.ts 增 file:line 引用格式校验与 label 长度校验；每条 tip 的出处沿用现有 CodeExcerpt 同源管理，随文章更新一起改。
6. **「具象」隐喻对某些页可能牵强**（如 waterfall 的时间轴数值是量级示意而非实测）。对策：瀑布图标注"示意，非实测"，数字只放确实存在的（302/4683 行、~130ms、28ms）；隐喻服务于第一眼理解，不替代数据精确性。
