# 重做提案：决策树（decision-tree）

日期：2026-08-26
靶子：读者批评"文字太多，没办法一下子抓住重点"
标杆：压缩页一眼看出——有几种压缩方式、为什么压缩、每种怎么权衡；hover 看原因

---

## 1. 设计哲学

**每个子系统页的本质不是一篇文档，而是一串真实存在过的工程决策。**

现状把页面组织成 Why（段落）→ What（图）→ How（段落+代码），图是文字的插图。本提案反转主从：**页面就是一棵决策树**。根节点是这一子系统回答的那个问题（"上下文要满了，怎么办？"），每个岔口是源码里真实存在的一次选择（一个 if、一个 flag、一条回退路径），每条分支是一种候选方案。why/what/how 不再是三个章节，而是同一棵树上三种 hover：

- why = 岔口节点的 hover："为什么这里要做选择"
- what = 分支与叶子："有哪些方式"
- how = 叶子节点的 hover："这种机制的丢/留/权衡/数字/源码行号"

常驻文字只剩：一个问题 + 节点标题 + 分支名。读者 10 秒抓重点的路径是：读根问题 → 看有几条一级分支 → 顺着高亮的默认路径走一遍。所有解释性文字（现状约 6.6k 字符/页）全部搬进 hover 与点击钉住的详情坞，一字不删，只是不再常驻。

---

## 2. 页面结构（自上而下）

```
┌────────────────────────────────────────────────┐
│ H1  上下文压缩                          [←大纲] │  ≤10 字标题
│ 根问题：上下文要满了，怎么办？                  │  ≤20 字，即树根
├────────────────────────────────────────────────┤
│                                                │
│            DECISION TREE（主图）                │  页面 60-70% 高度
│   ◇ 问题节点（六边形）  ─分支label→  ▢ 机制叶    │
│   默认路径粗线高亮 / 回退虚线 / flag 门控徽章     │
│                                                │
├────────────────────────────────────────────────┤
│ 阈值标尺（仅压缩页：200K 窗口刻度条，见图3）     │  可选第二图，纯图形
├────────────────────────────────────────────────┤
│ 详情坞 DetailDock（点击节点钉住：               │  默认折叠为空态
│  丢/留 · 权衡 · 数字 · CodeChip · CodeBlock）   │  hover 的持久化形态
├────────────────────────────────────────────────┤
│ 延伸阅读 → 原文第 9 篇 · 相关子系统             │  一行链接
└────────────────────────────────────────────────┘
```

删除：Why 章节、TradeoffCard 列表、How 章节逐节段落（它们的文字迁入 hover/Dock，代码块迁入 Dock）。
保留：左侧大纲 nav（改为树内锚点：D1 何时动手 / D2 在哪清 / D3 先试哪种 / D4 全量还是部分）。

交互三层级：
1. **扫读**：只看图。节点标题 + 分支名 + 默认路径高亮 = 全文。
2. **hover**：节点/边弹出 Popover（富文本，见 §5），展示该决策/机制的完整卡片。
3. **点击**：Popover 内容钉入 DetailDock，附带 CodeBlock（现状 How 区的代码块按 anchor 归属到叶子节点）。Dock 有"展开全部"按钮，恢复旧式长文阅读（也解决 cmd-f 检索问题，见风险）。

---

## 3. 压缩页完整图面设计

### 3.0 读者第一眼

页面打开：顶部一个问题"上下文要满了，怎么办？"。下方一棵横向四列的树，四根一级分支分别着色：**写入时刻 / 请求前 / 阈值触发 / 手动**。一条加粗高亮路径从根贯穿到"摘要压缩"（默认兜底路径）；虚线表示回退；两个节点带 flag 徽章（tengu 门控）。零段落文字。读者不用滚动即可说出：这页讲"上下文满了之后有四种动手时机、共六种机制，默认走阈值触发→摘要压缩"。

### 3.1 节点清单

图例：`◇`=问题节点（六边形），`▢`=机制叶子（圆角矩形）。叶子标题旁的点阵 ●○○ 表示信息损失度（0-3），纯图形不占文字。

| id | 形状 | 常驻标题（全部 ≤10 字） | 损失 | 徽章 |
|---|---|---|---|---|
| Q0 | ◇ | 上下文要满了？ | — | — |
| Q1 | ◇ | 在哪清？ | — | — |
| Q2 | ◇ | 先试哪种？ | — | — |
| Q3 | ◇ | 全量还是部分？ | — | — |
| M1 | ▢ | 工具结果落盘 | ●○○ | — |
| M2 | ▢ | 微压缩 | ●○○ | `tengu_slate_heron` |
| M2b | ▢ | 缓存内微压缩 | ●○○ | — |
| M3 | ▢ | API 服务端清理 | ●○○ | ant-only |
| M4 | ▢ | 会话记忆压缩 | ●●○ | 双 flag |
| M5 | ▢ | 摘要压缩 | ●●● | — |
| M6 | ▢ | PTL 截头重试 | ●●● | CC-1180 |
| M7 | ▢ | 熔断 | — | — |
| M8 | ▢ | 部分·from | ●●○ | — |
| M9 | ▢ | 部分·up_to | ●●○ | — |
| MX | ▢ | 实验层 | — | flag×3 |

### 3.2 边清单

| 边 | label（≤8 字） | 样式 |
|---|---|---|
| Q0→M1 | 写入时刻 | 普通 |
| Q0→Q1 | 请求前 | 普通 |
| Q0→Q2 | 阈值触发 | **默认路径·加粗** |
| Q0→Q3 | 手动 /compact | 普通 |
| Q0→MX | 实验层 | 虚线框分支 |
| Q1→M2 | 缓存已冷·60min | 普通 |
| Q1→M2b | 缓存仍热 | 普通 |
| Q1→M3 | 180K·服务端 | 普通 |
| Q2→M4 | 先试·有记忆 | **默认路径·加粗** |
| Q2→M5 | 回退·兜底 | 回退虚线 |
| Q3→M5 | 全量 | 交叉引用点线（指向已有节点 M5） |
| Q3→M8 | 部分·留前缀 | 普通 |
| Q3→M9 | 部分·砍前缀 | 普通 |
| M5→M6 | 摘要自身 PTL | 回退虚线 |
| M5→M7 | 连败 3 次 | 回退虚线 |

### 3.3 每个 hover 的内容（全部来自事实表，未虚构）

Popover 固定四段式：**触发 / 丢·留 / 权衡 / 数字+源码**。无该段的省略。

**Q0 上下文要满了？**
- 为什么这页存在：200K 窗口（`[1m]` 模型 1M）必然被长任务填满（context.ts:9）；压缩必有损，问题只是"损失发生在哪、多大"。
- 每次压缩都在"省 token"与"缓存失效"之间取舍——缓存生命周期与压缩时机对齐是本页暗线。
- 递归守卫：session_memory / compact / marble_origami 的 fork 内禁止再触发压缩，防"压缩触发压缩"死锁（autoCompact.ts:160-183）。

**M1 工具结果落盘**
- 触发：写入时刻——单条结果超阈值，或按消息聚合预算超限（`tengu_hawthorn_steeple`）。
- 丢：整条结果。留：2KB 预览 + 磁盘路径。
- 例外：`maxResultSizeChars: Infinity`（Read）不持久化。
- 权衡：省 token，代价是模型需要时得重新 Read 回读。
- 源码：toolResultStorage.ts:272-334, 769-909。

**M2 微压缩**
- 触发：每次请求前；time-based——距上条 assistant 消息 >60min（缓存 TTL 已过期，GrowthBook `tengu_slate_heron`）。
- 丢：白名单工具（FileRead/Shell/Grep/Glob/WebSearch/WebFetch/FileEdit/FileWrite）的旧结果。留：最近 5 条（下限 1 条），被清的替换为 `[Old tool result content cleared]`。
- 权衡：趁缓存已冷时清，不额外失效缓存；代价是丢历史工具输出。
- 源码：microCompact.ts:253, 446-529。

**M2b 缓存内微压缩**
- 触发：请求前兜底顺序中的一档：time-based → cached MC → API 服务端。
- 说明：原文仅给出兜底顺序，未展开此档机制细节（诚实留白，不编造）。

**M3 API 服务端清理**
- 触发：180K input token，清到 40K（`clear_tool_uses_20250919`）；thinking 空闲 >1h 只留最近 1 turn。
- 丢/留：服务端清工具调用/结果与 thinking。
- 权衡：零客户端成本；ant-only。
- 源码：apiMicrocompact.ts:16-32, 82-87。

**M4 会话记忆压缩**
- 触发：autoCompact 时优先尝试；双标志 `tengu_session_memory` + `tengu_sm_compact` 门控。
- 丢：旧原文。留：已有 session memory 当摘要 + 近期原文（≥10K token、≥5 条含文本消息，上限 40K）；超阈值返回 null 回退到 M5。
- 权衡：省掉一次摘要 API 调用；代价是依赖记忆抽取的质量。
- 源码：sessionMemoryCompact.ts:57-61, 324-397。

**M5 摘要压缩**（默认路径终点，视觉上是全图最大节点）
- 触发：有效窗口 −13K 自动触发；或手动 /compact（有效窗口 −3K 阻塞线前）。
- 丢：全部历史 + 图片/文档块（换 `[image]` 标记）。留：9 节固定结构摘要（剥掉 `<analysis>` 草稿）、边界消息、≤5 文件/总 50K/单文件 5K、技能 25K 附件。
- 权衡：信息损失最大但兜底可靠；fork 共享缓存路径降本（false 路径缓存命中仅 2%）。
- 摘要预留封顶 20,000（线上 p99.99 = 17,387 反推）。
- 源码：compact.ts:387, 1136, 1188-1200, 122-130。

**M6 PTL 截头重试**
- 触发：摘要请求自身撞上 prompt-too-long。
- 机制：`truncateHeadForPTLRetry` 从头丢最旧消息组；解析不出缺口丢 20%，最多重试 3 次（CC-1180）。
- 源码：compact.ts 相关段落（随文章锚点）。

**M7 熔断**
- 触发：连续 3 次压缩失败。
- 机制：熔断，停止自动重试（防止失败循环烧 token）。

**M8 部分压缩 · from**
- 触发：手动，用户选一条消息为轴。
- 机制：摘要选中点之后、保留前缀——方向换来的是缓存保留。
- 源码：compact.ts:765-800；prompt.ts:206-267。

**M9 部分压缩 · up_to**
- 触发：手动，反向选择。
- 机制：摘要前缀、保留选中点之后——前缀缓存失效，需剥旧边界。
- 权衡（对 M8）：两个方向 = "保哪段缓存"的选择。

**MX 实验层**
- reactiveCompact：放弃阈值判定，等 API PTL 兜底。
- snipCompact：消息级裁剪（需 `snipTokensFreed` 补偿估算）。
- contextCollapse：90% 提交 / 95% 阻塞线，抑制 autoCompact（约 93%）。
- 共同特征：外部构建死码消除，契约留在注释里。源码：autoCompact.ts:189-225。

**边 hover**（岔口的"为什么"放在边上，这是决策树哲学的关键一笔）：
- Q0→阈值触发（默认路径）：为什么默认是它——写入与请求前两档只管工具结果，不动对话本体；真正撑爆窗口的是对话历史，必须由阈值档兜底。
- Q2→M4 先试 / Q2→M5 回退：先试省一次摘要 API 调用；不可用或超阈值返回 null 即回退。
- M5→M6：摘要请求自己也会 PTL——压缩的产物不能逃过窗口约束。

### 3.4 阈值标尺（树下方第二图，纯图形）

一条横向 200K 窗口刻度条，从左（空）到右（满）：

```
0K ─────────── 180K ───── 180K(-20K警告) 187K(-13K自动) 197K(-3K手动) ─ 200K
                │API清理→40K      │~7K缓冲带      │
                └── collapse 90%提交 / 95%阻塞 ──┘
```

刻度 hover 出数字含义与可调项：`CLAUDE_CODE_AUTO_COMPACT_WINDOW`、`CLAUDE_CODE_MAX_CONTEXT_TOKENS`、`CLAUDE_AUTOCOMPACT_PCT_OVERRIDE`。常驻只有数字与刻度线，无句子。

---

## 4. 新增 DiagramSpec 草案

```ts
// types.ts 新增
export interface HoverDetail {
  trigger?: string            // 触发
  drops?: string              // 丢什么
  keeps?: string              // 留什么
  tradeoff?: string           // 权衡
  why?: string                // （边/岔口专用）为什么选它、放弃什么
  numbers?: string[]          // 关键数字短句，每条 ≤30 字
  code?: { file: string; lines: [number, number] }[]  // 渲染为 CodeChip 列表
  excerptKey?: string         // 点击钉住时 DetailDock 加载的 CodeExcerpt id
}

export interface DecisionNode {
  id: string
  kind: 'question' | 'mechanism'
  title: string               // ≤10 字，常驻
  loss?: 0 | 1 | 2 | 3        // 信息损失点阵（mechanism）
  gated?: string              // flag 徽章文字
  size?: 'hero'               // 默认路径终点放大（如 M5）
  detail: HoverDetail
  children?: DecisionEdge[]   // question 节点有
}

export interface DecisionEdge {
  label: string               // ≤8 字，常驻
  to: string                  // 目标节点 id（允许指向已有节点 = 交叉引用）
  role?: 'default' | 'fallback' | 'cross'  // 加粗 / 虚线 / 点线
  detail?: HoverDetail        // 边 hover：这个方向为什么存在
}

export interface ScaleMark {
  at: number                  // 刻度位置
  label: string               // 常驻数字，如 "187K"
  detail: HoverDetail
}

export type DiagramSpec =
  | /* 现有四种保留 */
  | { kind: 'decisionTree'; root: DecisionNode; scale?: { max: number; unit: string; marks: ScaleMark[] } }
```

布局：手写 SVG，列式 tidy-tree——一级分支各占一列，列内按深度分行，叶子计数分配横向槽位；不做通用力导，压缩树 16 节点 4 列足够，其余 4 页规模相当。边用肘形曲线（elbow），label 放在边的中点。窄屏（<720px）降级为纵向手风琴：一级分支为可展开标题行，节点退化为列表项，hover 全部改点击——复用首页 overview-list 的降级模式。

---

## 5. 新增组件

| 组件 | 职责 | 备注 |
|---|---|---|
| `DecisionTreeDiagram` | 上面 spec 的渲染器：布局、肘形边、损失点阵、flag 徽章、默认路径高亮 | 新增，约 300 行 |
| `Popover` | 富文本浮层：四段式 + CodeChip 列表，max-width 360px，支持 hover 与 focus | 由 Tooltip 演进（现 Tooltip 仅纯文本 260px） |
| `DetailDock` | 点击节点钉住的详情坞：Popover 内容 + CodeBlock + "展开全部" | 承载现状 How 区的代码与长文 |
| `ScaleRuler` | 阈值刻度条（decisionTree.scale 的渲染器） | 纯 SVG，约 80 行 |
| 级联高亮 | hover 任一节点：祖先路径 + 子树提亮，其余降透明度 40% | 填补现状 stateMachine 无边节点联动的空白 |

复用不改：NodeCard 视觉语言（去 note 常驻后作为机制叶子底）、CodeChip、CodeBlock、Layer/tone 配色（四根一级分支各占一个 tone）、anchor+scrollToId（大纲点击滚动到树内节点并闪高亮）、validate.ts（加一条校验：title ≤10 字、edge label ≤8 字、detail.code 行号格式）。

数据结构改动：Subsystem 增加 `tree: DiagramSpec`（decisionTree）；`why`/`how` 字段保留但不再直接渲染——`how[].explanation` 按 anchor 迁入对应节点 `detail`，`why.tradeoffs` 迁入对应边/岔口的 `detail.why`。数据迁移是一次性手工活，类型层兼容。

---

## 6. 其余 4 页怎么套用

每页的改造动作相同：**从文章里找出源码中真实存在的岔口（if/flag/回退/配置分支）作为问题节点，候选方案作为边，机制作为叶子**。不允许为了凑树形发明决策。

- **启动 bootstrap**：根问题"从零到 REPL 就绪，先做什么？"。一级分支 = 初始化的几条主线（配置与环境 / 会话恢复 / MCP 与工具装配 / 进入主循环）；典型岔口 = "恢复上次会话还是新开"（--continue/--resume 分支）、"懒加载还是预加载"。阈值标尺不适用，换成时间轴标尺（启动先后次序）。
- **Agent 主循环**：根问题"模型返回了，下一步呢？"。天然决策树：stop_reason 岔口（tool_use → 执行工具回灌 / end_turn →  yield / 被队列消息打断 → 干预分支）；叶子 = 各 stop 路径的处理机制。级联高亮正好展示"一轮"的循环回边（cross 边指回根）。
- **工具系统**：根问题"模型要做事，怎么安全地执行？"。岔口 = 工具从哪来（内置/MCP/自定义）、输入怎么校验、并发还是串行、结果怎么回灌（这里挂一条 cross 边指向压缩页的 M1 落盘，子系统间第一次互相引用）。
- **权限**：根问题"这次工具调用放行吗？"。四页里最贴决策树的：规则匹配顺序本身就是一条判定链（deny → ask → allow / 模式门 / hooks 干预），叶子 = allow/ask/deny 三种结局。损失点阵换成"严格度"点阵。

---

## 7. 文字预算

整页常驻可见文字 ≤ **300 字**（对比现状约 6.6k 字符）：

| 位置 | 预算 | 内容 |
|---|---|---|
| 页头 | 40 字 | H1 + 根问题一句 |
| 树 | 180 字 | 16 节点标题 ×≤10 字 + 15 边 label ×≤8 字（压缩页实测约 170） |
| 标尺 | 20 字 | 纯数字刻度 |
| 页脚 | 30 字 | 延伸阅读一行 |
| 大纲 nav | 30 字 | 4 个岔口名 |

校验器（validate.ts）强制：节点标题 >10 字或边 label >8 字即构建失败。hover/Dock 内文字不设上限——它不占首屏。

---

## 8. 风险（诚实清单）

1. **触屏无 hover**：Popover 必须同时绑定 click/tap（点一次 = 钉进 DetailDock），Dock 是 hover 的等价路径，不是附属品。
2. **全文检索退化**：文字进 hover 后 cmd-f 找不到。缓解：DetailDock 的"展开全部"按钮把所有 detail 渲染成一份长文（也是 SEO/打印友好形态）。这是必须做、不是可选。
3. **硬套树形**：若某子系统真实岔口不足 3 个，树会退化成一条链、显得为形式而形式。缓解：允许 decisionTree 只有一级（等价于带 hover 的分支图）；仍比现状的纯 layered 信息密度高。权限/压缩是强适配，bootstrap 最弱，改造顺序应压缩 → 权限 → 主循环 → 工具 → 启动，用前两页验证形式。
4. **手写树布局的边界**：列式布局假设一级分支 ≤5、深度 ≤4；超出则节点过窄。校验器加规模上限，超限构建失败而不是渲染崩坏。
5. **hover 连环触发**：级联高亮 + Popover 同屏可能闪烁。高亮随 mouseenter 即时、Popover 延迟 150ms，离开即清。
6. **内容迁移工作量**：5 页 × 每页约 6k 字符要重写成四段式 detail，且每条论断需核对 file:line。这是本提案最大的工时项，估计占总量一半以上。
