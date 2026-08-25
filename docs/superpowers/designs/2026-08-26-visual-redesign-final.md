# 可视化导览站重做：最终设计（对抗竞标综合稿）

- 日期：2026-08-26
- 状态：定稿，待实现
- 来源：4 份提案（hero-flow / decision-tree / concrete-artifact / layered-zoom）经 3 视角对抗评审（10 秒理解 / 图表工艺 / 工程保真）后综合
- 范围：site/ 全部 5 个子系统页 + 首页微调

## 0. 综合结论（为什么这么选）

- **骨架取 hero-flow**：单一数据驱动渲染器（lane=列自动布局、拓扑数据不给坐标），5 页推广 = 填表；why/how 数据字段零迁移、整节降格进折叠附录。concrete-artifact 的"5 页 5 套渲染器"被工程评审判死刑（推广成本超线性），不取。
- **图形语言取 concrete-artifact**：容量标尺（gauge）画在真实刻度上回答 why；机制节点内嵌 before→after 迷你条（keep/drop/stub/summary 四色段）把"丢什么留什么"无文字画出。这是 10 秒测试里唯一无 hover 过"怎么权衡"的设计。
- **决策树的两个零文字发明必收**：损失点阵 ●○○（0–3 级，纯图形权衡分级）；「展开全部」长文模式（cmd-f/SEO/打印的救生索，必须做不是可选）。
- **layered-zoom 的三条纪律必收**：tip 必填（没有解释的节点不许上图）；文字预算进 validate.ts 构建期硬卡；浮层内容同步渲染 visually-hidden 文本（a11y + 页内查找）。
- **评审指出的修正**（全部吸收）：
  1. gauge 几何：预留区=窗口−20K 着色；三条缓冲线以**有效窗口**（=窗口−预留）为基准，不是裸 200K（decision-tree 算错被点名）；API 180K 是绝对刻度，单独样式；150K–200K 放大 inset + 对焦连线。
  2. 禁止编造叙事假数据（concrete-artifact 的 ≈189K fill 被点名）——不画填充值，右端渐红表达"必然填满"。
  3. cached 微压缩是真实机制（microCompact.ts:305-399），必须上图（layered-zoom 砍掉它、decision-tree 谎称原文没写，都被点名）。
  4. hover body ≤120 字（concrete-artifact 的 200 字上限 = 文字墙搬进浮层，否决）。
  5. 实验层三个 flag 收进一个"实验层（互斥）"节点，不单独成节点虚增计数。
  6. 相邻刻度 label 上下交错防撞车（180K API 线与预留区边界同位问题）。

## 1. 设计哲学

**每页一张大图，图即叙事；文字是图的脚注。** 读者不读任何段落，10 秒内能从图面回答三问：这页讲什么、有几条路/几种机制、关键权衡在哪。常驻文字只有 label（节点 ≤10 字、边 ≤8 字）；一切解释、原因、数字、出处进 hover Popover；长文与代码折叠进附录，默认不可见。

## 2. 页面结构（5 页共用，自上而下）

```
┌──────────────────────────────────────────────┐
│ 面包屑 · H1 · tagline 根问题式一句话（≤35字）    │  常驻
│ Hero 图（heroFlow，全宽 SVG，520–640px 高）     │  常驻
│  ├ gauge 标尺带（可选，压缩页用它回答 why）      │
│  └ 泳道主干 + 菱形决策 + 回退虚线 + 迷你条      │
│ 图例一行：■ 机制 ◇ 决策 ─ 主干 ┄ 回退 ● 损失    │  常驻（含「hover 看原因」）
│ 节点索引条：chip 横排，点击→图上闪烁定位          │  常驻
│ 附录（<details> 默认折叠）                      │  默认不可见
│  ├ A 源码深读：现 how[] 原样渲染 + 「在图中定位」 │
│  ├ B 设计权衡：现 why.tradeoffs 原样渲染        │
│  └ C 延伸阅读：articleRef + 涉及源码文件清单     │
│ 「展开全部」按钮：全部 hover + 附录渲成长文        │  cmd-f/SEO/打印救生索
└──────────────────────────────────────────────┘
```

- 取消左侧常驻大纲 nav（文字源之一），联动改为：hover 节点→级联高亮；点击节点→scrollToId 附录对应节 + flash；索引条 chip→图上闪烁。
- `why.problem`（~160 字）进 gauge 本体或首个节点的 hover，不再常驻。

## 3. 数据模型（types.ts 扩展，DiagramSpec 追加第 5 种）

```ts
export interface HeroHover {
  what: string              // 这是什么/触发条件，≤60字，必填（tip 必填纪律）
  why?: string              // 为什么，≤60字
  tradeoff?: string         // 「得到 ⇄ 代价」，≤60字
  numbers?: string[]        // 关键数字/阈值，每条 ≤30字
  source?: string           // 'file.ts:12-34' → CodeChip
}
export interface BarSeg {   // before→after 迷你条段
  kind: 'keep' | 'drop' | 'stub' | 'summary'
  size: number              // 相对宽度
  label?: string            // ≤6字，段内文字（可选）
}
export type HeroNodeKind = 'mechanism' | 'decision' | 'stage' | 'terminal'
export interface HeroNode {
  id: string
  kind: HeroNodeKind        // decision=菱形（内切字少，label 更须短）
  lane: string              // 泳道 id
  label: string             // ≤10字，常驻
  badge?: string            // ≤8字，常驻小徽章（数字/门控）
  loss?: 0 | 1 | 2 | 3      // 损失点阵 ●○○，零文字权衡分级
  bars?: { before: BarSeg[]; after: BarSeg[] }  // 具象迷你条（机制节点）
  hover: HeroHover
  anchor?: string           // 对应 how[].id，双向定位
}
export interface HeroEdge {
  from: string; to: string
  label?: string            // ≤8字条件词（超阈值/回退/丢20%重试）
  hover?: string            // ≤80字，边上的权衡说明
  tone?: 'main' | 'fallback' | 'muted'   // 粗实线 / 虚线 / 灰虚线（默认 main）
}
export interface HeroLane { id: string; title: string; muted?: boolean }
export interface GaugeMark {
  at: number                // 正数=绝对刻度；负数=有效窗口+at（相对缓冲线）
  label: string             // ≤8字
  hover: string             // ≤120字，含 source 时用 '…（file.ts:1-2）' 后缀
}
export interface GaugeZone { from: number; to: number; label: string; hover: string; tone?: 'reserve' | 'experiment' }
export interface HeroGauge {
  max: number               // 200000
  unit: string              // 'token'
  reserve?: number          // 摘要预留宽度：右端 [max−reserve, max] 着色（reserve zone）
  marks: GaugeMark[]
  zones?: GaugeZone[]
  inset?: { from: number; to: number }   // 右侧放大区 + 对焦连线
  caption: string           // ≤20字，标尺 hover 之外的唯一一行说明
}
// DiagramSpec 联合类型追加：
| { kind: 'heroFlow'; gauge?: HeroGauge; lanes: HeroLane[]; nodes: HeroNode[]; edges: HeroEdge[] }
```

`Subsystem` 增 `tagline: string`（≤35字，必填）与 `hero?: HeroFlowSpec`（可选——迁移期无 hero 的页走旧 what/why/how 渲染路径，最终 5 页全部迁移）。

有效窗口 = max − reserve（gauge 渲染时计算；负 at 的 marks 落在 effectiveWindow + at）。

## 4. 渲染器与组件

| 组件 | 状态 | 职责 |
|---|---|---|
| `HeroFlowDiagram` | 新增 | lane=列自动布局：列内节点纵向均分；边=正交折线（lane 间水平、lane 内垂直），fallback 边绕行主干下方；decision 菱形；mechanism 矩形含迷你条+点阵；terminal 圆角端点；hover 级联高亮（相邻边/对端提亮，其余 dim 至 40%）；`.sm-diagram` 同款 `overflow-x:auto` 兜底 |
| `GaugeBar` | 新增 | 标尺：0→max 渐变（右端渐红）、reserve zone 着色、marks 竖线+label 上下交错、zones 阴影带、inset 放大区+对焦连线、mark/zone hover Popover |
| `RichPopover` | 新增 | 富文本浮层：what/why/tradeoff/numbers/source 分区，max-width 360px；hover+focus+tap 三触发；定位复用 OverviewMap map-tip 自绘模式+视口钳制；内容同步渲染 visually-hidden 文本 |
| `MiniBars` | 新增 | before→after 四色段迷你条（keep/drop/stub/summary），含 → 箭头 |
| `LossDots` | 新增 | ●●○ 点阵（3 格，loss 级实心） |
| `NodeIndexBar` | 新增 | 节点 chip 横排，点击→滚动到图+节点闪烁 |
| `AppendixPanel` | 新增 | <details> 三节（源码深读/设计权衡/延伸阅读），how 节标题旁「在图中定位」按钮 |
| `ExpandAll` | 新增 | 「展开全部」按钮：全部节点 hover 内容 + 附录渲成一份长文（可 cmd-f、可打印） |
| `Diagram` 分发 | 改造 | 追加 heroFlow kind；旧 4 种保留（附录/迁移期用） |
| `SubsystemPage` | 改造 | 新骨架（§2）；hero 缺省走旧路径 |
| `HomePage` | 微调 | principle-detail 三卡进 <details>；其余不动 |
| `NodeCard` 等 | 不动 | 旧路径继续用，不砍 note（避免迁移期破坏旧页） |

## 5. 校验规则（validate.ts 追加，CI 硬卡）

- heroFlow：`label ≤10`、`badge ≤8`、`edge.label ≤8`、`hover.what ≤60 且必填`、`why/tradeoff ≤60`、`numbers 每条 ≤80`（§6 定稿数据校准，原草稿 ≤30 装不下真实文案）、`edge.hover ≤80`、`gauge.mark.label ≤8`、`mark/zone.hover ≤160`（同理校准）、`tagline ≤35`（字符数，CJK 算 1）
- heroFlow：`lane` 引用存在、node id 唯一、edge 端点存在、`anchor` 存在于 how[].id、bars 的 size > 0
- gauge：负 at 仅在 reserve > 0 时合法；zone from < to 且在 (0, max] 内

## 6. 压缩页完整数据（标杆页，实现时照此转录）

gauge：`{ max: 200000, unit: 'token', reserve: 20000, inset: { from: 150000, to: 200000 }, caption: '200K 硬顶，压缩不可避免' }`

- zones: `[{ from: 162000, to: 171000, label: '实验 90–95%', tone: 'experiment', hover: 'contextCollapse 提交线 90%、阻塞线 95%（按有效窗口 180K 计），autoCompact 触发线约 93% 卡在中间——两者互斥，collapse 开启时抑制 autoCompact，防止抢跑炸掉它正要保存的细粒度上下文。（autoCompact.ts:201-223）' }]`
- marks（label 上下交错渲染）：
  1. `{ at: 180000, label: 'API 180K', hover: '服务端 context management（ant-only，绝对刻度）：input 达 180K 按 clear_tool_uses_20250919 清到 40K；thinking 空闲 >1h 只留最近 1 turn。零客户端成本。（apiMicrocompact.ts:16-32, 82-87）' }`
  2. `{ at: -20000, label: '警告 −20K', hover: '有效窗口−20,000 时 UI 亮黄色警告。与触发线间约 7K 缓冲带，用户还有几个回合主动 /compact。有效窗口=窗口−摘要预留（封顶 20K，按线上 p99.99 摘要输出 17,387 反推）。（autoCompact.ts:29, 62-65）' }`
  3. `{ at: -13000, label: '自动 −13K', hover: '触发线=有效窗口−13,000。越线先试 sessionMemoryCompact，失败回退摘要压缩；连续 3 次失败熔断——2026-03-10 当天 1,279 个会话连失败 50+ 次，全局日浪费约 25 万次 API 调用。（autoCompact.ts:70, 260-265）' }`
  4. `{ at: -3000, label: '阻塞 −3K', hover: 'autoCompact 关闭时的最后余量：剩 3K 即阻塞，只能手动 /compact。（autoCompact.ts:62-65）' }`
- gauge 本体 hover（标尺容器）：「200K 窗口注定被长任务填满（[1m] 模型 1M）。每次压缩都在省 token 与缓存失效之间取舍——压缩时机要与缓存生命周期对齐。（context.ts:9）」

lanes：`[{id:'write',title:'写入时刻'},{id:'pre',title:'请求前'},{id:'judge',title:'阈值判定'},{id:'exec',title:'压缩执行'},{id:'manual',title:'手动·兜底',muted:true}]`

nodes（13 个；hover 文案直接转录，来源 hero-flow 提案 §3.3 与 concrete-artifact §3.2，均已过保真评审核对）：

```ts
{ id:'offload', kind:'mechanism', lane:'write', label:'结果落盘', badge:'2KB预览', loss:1,
  bars:{ before:[{kind:'keep',size:10,label:'整条结果'}], after:[{kind:'stub',size:2,label:'2KB'},{kind:'drop',size:8}] },
  hover:{ what:'单条结果超阈值，或消息内聚合预算超限（tengu_hawthorn_steeple）时整条落盘，只留 2KB 预览+路径。',
    why:'写入那一刻就拦截，粒度最细、损失最早可知。',
    tradeoff:'省 token ⇄ 模型要用时得重新 Read 回读',
    numbers:['maxResultSizeChars:Infinity 的 Read 不持久化——写盘再读回等于循环','空结果替换为 (completed with no output)（inc-4586：尾部空结果会让模型匹配停止符）'],
    source:'toolResultStorage.ts:272-334, 769-909' }, anchor:'threshold' 锚点按现有 how[].id 对应 }
{ id:'idle-gate', kind:'decision', lane:'pre', label:'闲置>60min?',
  hover:{ what:'距上条 assistant 消息超 60 分钟（tengu_slate_heron）？',
    why:'提示缓存 TTL 1 小时。超 60min 缓存已冷、前缀反正全量重写，此时清理零额外缓存代价——清得越多重写越少。' } }
{ id:'mc-time', kind:'mechanism', lane:'pre', label:'微压缩', badge:'留5条', loss:1,
  bars:{ before:[{kind:'keep',size:8}], after:[{kind:'keep',size:5,label:'留5'},{kind:'drop',size:3}] },
  hover:{ what:'白名单 8 工具（FileRead/Shell/Grep/Glob/WebSearch/WebFetch/FileEdit/FileWrite）旧结果替换为 [Old tool result content cleared]，保留最近 5 条。',
    numbers:['下限钳制 1 条：slice(-0) 会保留全部，清空会让模型失去工作上下文'],
    source:'microCompact.ts:253, 446-529' } }
{ id:'mc-cached', kind:'mechanism', lane:'pre', label:'缓存微压缩', badge:'ant-only', loss:1,
  hover:{ what:'不改本地消息：注册工具结果、按计数阈值选出待删工具，生成 cache_edits 交 API 层做缓存编辑删除。',
    why:'只对主线程启用——防止 forked agent 把自己的工具结果注册进全局状态。',
    source:'microCompact.ts:305-399' } }
{ id:'api-clear', kind:'mechanism', lane:'pre', label:'服务端清理', badge:'180K→40K', loss:1,
  bars:{ before:[{kind:'keep',size:9,label:'180K'}], after:[{kind:'keep',size:2,label:'40K'},{kind:'drop',size:7}] },
  hover:{ what:'服务端原生 context management：180K input 触发，清工具调用/结果到 40K；thinking 空闲 >1h 只留最近 1 turn。',
    tradeoff:'零客户端成本 ⇄ ant-only，外部用户不生效',
    source:'apiMicrocompact.ts:16-32, 82-87' } }
{ id:'threshold', kind:'decision', lane:'judge', label:'≥窗口−13K?',
  hover:{ what:'有效窗口=模型窗口−摘要预留（封顶 20K）。越线先查递归守卫：querySource 为 session_memory/compact/marble_origami 直接 false——压缩本身是 fork agent，内部再触发会死锁。',
    numbers:['熔断：连续 3 次压缩失败放弃本回合（当天 1,279 会话连失败 50+ 次的教训）'],
    source:'autoCompact.ts:160-183, 260-265' }, anchor:'threshold' }
{ id:'sm-gate', kind:'decision', lane:'exec', label:'记忆可用?',
  hover:{ what:'双标志 tengu_session_memory + tengu_sm_compact 门控的实验路径，autoCompact 触发时优先尝试。',
    why:'会话记忆本就在持续抽取要点，直接当摘要，省掉一次摘要 API 调用。' } }
{ id:'sm-compact', kind:'mechanism', lane:'exec', label:'记忆压缩', badge:'10K–40K', loss:2,
  bars:{ before:[{kind:'keep',size:10}], after:[{kind:'summary',size:3,label:'记忆'},{kind:'keep',size:4,label:'近期'}] },
  hover:{ what:'已有 session memory 当摘要 + 保留近期原文（≥10K token、≥5 条含文本消息、上限 40K）。保留后仍超阈值返回 null，回退传统摘要。',
    tradeoff:'省一次摘要 API 调用 ⇄ 摘要质量依赖记忆抽取质量',
    source:'sessionMemoryCompact.ts:57-61, 324-397' } }
{ id:'compact', kind:'mechanism', lane:'exec', label:'摘要压缩', badge:'9节摘要', loss:3,
  bars:{ before:[{kind:'keep',size:10}], after:[{kind:'summary',size:4,label:'摘要'},{kind:'keep',size:2,label:'边界'},{kind:'stub',size:2,label:'附件'}] },
  hover:{ what:'调模型生成 9 节固定结构摘要（剥 <analysis> 草稿），重建消息：边界→摘要→保留→附件（≤5 文件/总 50K/单文件 5K/技能 25K）。图片文档块换 [image] 标记。',
    tradeoff:'信息损失最大 ⇄ 但它是兜底，什么都能压',
    why:'摘要请求走 fork 共享主线程缓存（cache-key 逐字对齐，false 路径命中率仅 2%）；禁止设 maxOutputTokens（钳制 thinking budget 导致缓存失配）。',
    source:'compact.ts:387, 1136, 1188-1200' }, anchor:'compact-main' }
{ id:'ptl-retry', kind:'decision', lane:'exec', label:'PTL 重试', badge:'×3',
  hover:{ what:'待摘要内容自身超窗时，truncateHeadForPTLRetry 按 API-round 分组从头丢最旧消息组：解析出缺口按缺口丢，否则丢 20%，最多 3 次。',
    why:'CC-1180：宁可有损丢最老上下文，也不让用户卡死。',
    source:'compact.ts:227-291, 450-491' } }
{ id:'continue', kind:'terminal', lane:'judge', label:'继续循环',
  hover:{ what:'低于阈值或压缩完成，本回合用（压缩后的）消息继续。' } }
{ id:'manual', kind:'mechanism', lane:'manual', label:'手动/compact', badge:'from/up_to', loss:2,
  bars:{ before:[{kind:'keep',size:5,label:'前缀'},{kind:'keep',size:5}], after:[{kind:'keep',size:5,label:'前缀'},{kind:'summary',size:4,label:'摘要'}] },
  hover:{ what:'用户在阻塞线前手动触发，走同一 compactConversation；partialCompact 以选中消息为轴做方向性压缩。',
    tradeoff:'方向换缓存：from 摘要选中点后、保留前缀缓存；up_to 反向，前缀缓存失效且须先剥旧压缩边界',
    source:'compact.ts:765-800；prompt.ts:206-267' } }
{ id:'experimental', kind:'mechanism', lane:'manual', label:'实验层', badge:'互斥', loss:0,
  hover:{ what:'reactiveCompact：放弃阈值判定，等 API prompt-too-long 兜底；snipCompact：消息级裁剪，需 snipTokensFreed 补偿估算（存活 assistant 的 usage 仍反映裁剪前上下文）；contextCollapse：90%/95% 双线，抑制 autoCompact。',
    why:'互斥而非叠加：触发线 ~93% 卡在 collapse 90%/95% 之间，会抢跑炸掉细粒度上下文。外部构建被死码消除，契约留在注释。',
    source:'autoCompact.ts:189-225' }, anchor:'experimental' }
```

edges（15 条）：

```ts
{ from:'offload', to:'idle-gate', label:'每次请求', tone:'main' }
{ from:'idle-gate', to:'mc-time', label:'是·缓存冷', tone:'main', hover:'专挑缓存已失效的时刻动手，清理零缓存代价' }
{ from:'idle-gate', to:'mc-cached', label:'否·缓存热', tone:'main', hover:'缓存还热，改用不动前缀的 cache_edits 删除' }
{ from:'mc-cached', to:'api-clear', label:'ant-only', tone:'main', hover:'客户端注册、服务端执行，两条互补' }
{ from:'mc-time', to:'threshold', label:'到判定', tone:'main' }
{ from:'api-clear', to:'threshold', label:'到判定', tone:'main', hover:'微压缩省得动就不进摘要' }
{ from:'threshold', to:'sm-gate', label:'超阈值', tone:'main' }
{ from:'threshold', to:'continue', label:'继续', tone:'main' }
{ from:'sm-gate', to:'sm-compact', label:'可用', tone:'main', hover:'省一次摘要调用 ⇄ 依赖记忆质量' }
{ from:'sm-gate', to:'compact', label:'回退', tone:'fallback', hover:'记忆不可用或保留后仍超阈值（返回 null）→ 传统摘要' }
{ from:'sm-compact', to:'compact', label:'仍超', tone:'fallback' }
{ from:'compact', to:'ptl-retry', label:'生成摘要', tone:'main', hover:'fork 共享主线程缓存：cache-key 参数逐字对齐' }
{ from:'ptl-retry', to:'compact', label:'丢20%重试', tone:'fallback', hover:'从头丢最旧消息组最多 3 次；3 次连败触发熔断' }
{ from:'compact', to:'continue', label:'重建消息', tone:'main' }
{ from:'experimental', to:'threshold', label:'抑制', tone:'muted', hover:'collapse/reactive 开启时 shouldAutoCompact 直接 false——抢跑会毁掉细粒度上下文' }
{ from:'manual', to:'compact', label:'同一函数', tone:'muted' }
```

tagline：`'上下文要满了，怎么办？五种机制按时机层层拦截'`（≤35字）

附录：现有 how 4 节、why.tradeoffs 3 卡原样迁入；how 节「在图中定位」→ threshold/compact-main/micro→idle-gate/experimental。

## 7. 其余 4 页套用指引（content 作者按此创作，回 article 核对，禁止凭记忆）

共同规则：先找这页的"gauge 等价物"（回答 why 的具象标尺，没有就不画）→ 定 3–5 条 lane → 节点 ≤14 个，机制节点画迷你条、真实权衡用 loss 点阵分级 → 边 ≤16 条 → 全部 hover 从 article 转录并挂 file:line → tagline 用"根问题+一句答案"式。

- **bootstrap 启动链路**：lane=「入口→flag 分发→初始化→就绪」。主干是冷启动时间轴；决策菱形「什么命令？」，快路径（--version 零额外 import、print 模式）挂 mechanism 节点，4683 行 main.tsx 画成最重的 stage 节点；MDM/keychain/网络预热画 muted 旁支，边 label「挪出关键路径」，hover 放「极致快路径 ⇄ 分发与初始化分居两处」。gauge 不需要；可用 badge 放 ~130ms/28ms/302行/4683行。核对 articles/01。
- **agent-loop 主循环**：环形叙事——lane=「收集→调模型→执行工具→组装→分岔」，5 阶段 stage 节点构成主干环，7 个 continue 点画成回入口的 fallback 回边，label 即该点重置原因，hover 写不变量；State 10 字段整体替换做成 terminal「State 卡」，hover 放「整体替换 ⇄ 冗长」；withhold 暂存仓挂 API 阶段旁（prompt-too-long/媒体过大/max_output_tokens 先不 yield）。核对 articles/02。
- **tool-system 工具系统**：lane=「模型输出→路由→执行→结果回写」。路由菱形「哪个工具？」是视觉中心；分拣逻辑画决策菱形「并发安全？」：Bash 节点双面——`ls` ✓ / `rm` ✗（同一工具按输入给不同答案，本页最该被一眼看到的事实，用 badge 或双迷你条表达）；fail-closed 画 muted 边「解析失败→串行」。核对 articles/04。
- **permission 权限管线**：决策链——lane=「deny→safety→模式→兜底」。每级菱形「命中？」，命中边直达 terminal（允许/拒绝/询问三端点）；1g safetyCheck 挂「bypass 免疫」badge（.git/、.claude/、shell 配置永远弹窗）；分类器画 muted 旁支「2 秒沙漏窗口」，用位置表达"旁路而非必经"。核对 articles/11。

## 8. 文字预算（CI 强制，见 §5）

每页数据文本常驻 ≤300 字（不含代码）：tagline ≤35；lane 标题 ≤6×5；节点 label+badge 约 14×12；边 label ≤16×8；节点索引条 ≤25。图例 chrome（"■ 机制 ◇ 决策 ─ 主干 ┄ 回退 · hover 看原因"）另计 ≤40。对照现状压缩页 ~6.6K 字符 → 约 5%。

## 9. a11y 与触屏

- Hotspot 全部 `tabindex=0` + aria-label；focus 与 hover 等效打开 Popover；tap 第一次开 Popover、第二次跳附录。
- Popover 内容同步渲染 visually-hidden 文本（屏幕阅读器 + cmd-f 可达）。
- 窄屏：图 `overflow-x:auto` + 索引条导航；`ExpandAll` 长文模式是终极降级。
- 首次访问一次性引导「悬停看原因 · 点击看实现」（localStorage 只出一次）。

## 10. 验收标准

1. 压缩页不 hover 任何元素，能说出：有 5+1 种机制、按写入/请求前/阈值/手动分层、200K 硬顶+三条触发线、摘要压缩损失最大（●●●）。
2. `npm run build` + `npx vitest run` 全绿；validate 把超字数的 label 卡下来（有测试）。
3. 全部 hover 文案与 article 一致，file:line 可核对；无编造数字。
4. 每页常驻文字 ≤300 字（抽查）。
