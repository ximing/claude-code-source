# Claude Code 源码可视化导览站 — 设计文档

日期：2026-08-25
状态：待评审

## 1. 背景与目标

本仓库（claude-code-source）包含 Claude Code 泄露源码（`src/`，约 1884 个文件、51 万行）与 20 篇中文深度拆解文章（`articles/`，每个论断均标注 `文件:行号` 并附真实代码摘录）。纯文字阅读门槛高，读者难以建立整体心智模型。

**目标**：做一个可视化导览站点，自顶向下、深入浅出地讲清 Claude Code 的 **why（设计动机与权衡）→ what（结构与职责）→ how（关键实现路径 + 真实代码）**，让读者先提纲挈领，再逐层深入。

**非目标**：
- 不是文档站（不照搬文章全文，不做全文检索）
- 不是代码地图（不做符号级索引/跳转，关联粒度到"代码摘录 + 文件：行号"）
- 不做后端、不做用户系统、不做评论

**已确认的关键决策**（来自头脑风暴）：
- 形态：分层可点击 —— 首页总架构图 → 点击节点进入子系统页
- 技术栈：Vite + React + TypeScript
- 首版范围（MVP）：总览页 + 5 个核心子系统 + 关于页
- 图实现路线：混合式 —— 共享图元组件库 + 数据描述为主、复杂图手工布局兜底

## 2. 信息架构

站点三级结构：

### 2.1 总览页 `/`

- 顶部：**三条核心设计思想**（30 秒抓住灵魂），初稿：
  1. 主循环是状态机，不是聊天循环 —— `queryLoop()` 的 `while(true)` + 7 个 continue 决策点，所有复杂行为（压缩、权限、流式恢复）都挂在状态机的边上
  2. 一切皆工具，工具一切皆契约 —— LLM 与系统的全部交互走统一 `Tool` 接口，调度按 `isConcurrencySafe` 分区并发
  3. 权限是独立管线，不是工具的内部 if —— allow/deny/ask 的决策在工具执行之外完成，规则、分类器、交互三层叠加
- 主体：**总架构图**（手工布局 SVG），按职责分层：
  - 入口层：cli.tsx 快速分发 / main.tsx / init.ts
  - Agent 循环层：queryLoop 状态机、QueryEngine
  - 工具层：Tool 注册表、调度器、权限管线（横切）
  - 上下文层：系统提示装配、压缩体系、记忆
  - 安全层：Bash 防线、沙箱
  - 扩展层：MCP、Skills、Subagent、Hooks
  - 外围：持久化、TUI、任务系统
- 节点内只放**标题**（短、宽度可控）；每个节点另配一句"它解决什么问题"（why），只在 hover/focus 时以 **HTML 绝对定位浮层**显示（不用 SVG text，规避 SVG 无自动换行的中文排版问题；不用 foreignObject）。首版 5 个核心节点可点击（高亮），其余灰显标"待补"，但占位可见 —— 让读者看到全貌的同时知道哪里能深入。

### 2.2 子系统页 `/subsystems/:id`

固定四段式叙事：

1. **Why**：解决什么问题、不这样做会怎样、关键权衡（用"权衡卡片"呈现：选择 A 放弃 B 的理由）
2. **What**：一张主图（架构分层图 / 流程图 / 管线图 / 状态机图，四种因子系统而异），讲清结构与职责边界；图中关键节点可点击，滚动定位到 How 中对应小节
3. **How**：2–4 个关键实现片段，每段 = 一小段讲解 + 真实代码摘录（带 `文件:行号` 标注，语法高亮，可展开更多上下文）
4. **延伸阅读**：标注 `articles/` 对应文章（显示文章序号与文件路径文本，引导读者在仓库中阅读 —— 见 §4.4）

### 2.3 关于页 `/about`

- 系列导览：20 篇文章全索引（含未做子系统页的，同样以路径文本标注）
- 推荐阅读路径（沿用 README）：快速了解 02→04→09→11；安全线 05→11→12；取舍线 06→14→15→20
- 源码统计（文件数、行数、目录全景）

### 2.4 MVP 的 5 个子系统

| id | 名称 | 对应文章 | 主图类型 |
|---|---|---|---|
| `bootstrap` | 启动链路与整体架构 | 01 | 流程图（启动链路是带顺序的主链路：cli.tsx 快路径分发 → main.tsx → init.ts → 装配层，节点带序号） |
| `agent-loop` | Agent 主循环 | 02 | 状态机图（简化形态：单轮生命周期 5 阶段横向主干 + 7 个 continue 决策点作为主干下方编号徽标行，**不画 7 条物理回边**，避免回边糊成一团） |
| `tool-system` | 工具系统 | 04 | 流程图（注册 → 按 isConcurrencySafe 调度分区 → runToolUse 生命周期） |
| `permission` | 权限决策管线 | 11 | 管线图（规则层主路径 → allow/deny/ask 三分支；**分类器画在 ask 分支的旁路上**，只作用于弹窗前的推测宽限与 auto mode，不是串行必经环节） |
| `compaction` | 上下文压缩体系 | 09 | 分层图（五层压缩策略 + 阈值触发；**第五层标注"实验 · 门控 · 互斥"**——它是一组 feature-gated 实验策略，与前四层互斥/抑制，不是递进叠加） |

## 3. 页面与交互

### 3.1 总架构图交互

- SVG 手工布局，分层色块 + 节点卡片；节点内只放标题，一句 why 在 hover/focus 时以 HTML 浮层显示
- 可访问性：可点节点用 react-router `<Link>` 包裹 SVG 节点元素（天然支持键盘与读屏）；灰显节点不可聚焦，用 `role="img"` + `aria-label="待补：对应文章 NN"` 暴露语义；浮层同时响应 hover 与 focus
- click 可点节点：跳转子系统页；灰显节点 hover 显示"待补 · 对应文章 NN"，click 不跳转
- 不支持缩放/平移（图按一屏设计，YAGNI）
- 宽度适配：总图容器设 `min-width`（约 960px）+ `overflow-x: auto` 横向滚动兜底；视口 <720px 时降级为纵向卡片列表（非 SVG，纯 HTML），此时卡片**内联显示标题 + 一句 why**（触屏无 hover，浮层不可达）

### 3.2 子系统页交互

- 左侧粘性大纲（Why / What / How 各小节 / 延伸阅读），当前节用 IntersectionObserver 滚动高亮
- What 图节点 click → 平滑滚动到 How 对应小节
- **HashRouter 下页内滚动机制（重要）**：hash 已被路由占用，**禁止 `href="#..."` 页内锚点**（会顶掉路由）。图节点与大纲项一律用 `<button>` + `element.scrollIntoView({ behavior: 'smooth' })`，只滚动不改 URL
- 代码块：`文件:行号` 芯片 + 语法高亮 + "展开上下文"按钮（默认显示摘录，展开时整体替换为 context 完整片段）
- 深色/浅色跟随系统（`prefers-color-scheme`），不做手动切换（MVP）

### 3.3 路由

用 **HashRouter**（`/#/subsystems/agent-loop`）：与 `base: './'` 相对路径产物天然兼容，静态托管无需 SPA fallback，深链接刷新不 404，甚至 file:// 直开可跑。路由表：`/`、`/subsystems/:id`、`/about`，未知 hash 路由 → 404 页（简单返回首页链接）。**不用 BrowserRouter**——它与 `base: './'` 冲突，深链刷新时 `./assets/*` 会相对深路径解析导致全灭。

## 4. 技术方案

### 4.1 工程结构

站点放仓库内独立目录 `site/`，与 `src/`（被分析的源码）、`articles/` 平级，独立 `package.json`，不污染根目录。

```
site/
  package.json          # vite, react, react-dom, react-router-dom, typescript, shiki, @shikijs/engine-javascript, vitest
  index.html
  vite.config.ts
  src/
    main.tsx
    App.tsx             # 路由
    theme.css           # CSS 变量，浅色/深色
    pages/
      HomePage.tsx
      SubsystemPage.tsx
      AboutPage.tsx
      NotFoundPage.tsx
    diagrams/           # 共享图元组件库
      Layer.tsx         # 分层色块容器
      NodeCard.tsx      # 节点卡片（标题+状态: 可点/待补；why 由浮层呈现）
      Edge.tsx          # 有向连线（直线/折线 + 箭头）
      LinearDiagram.tsx # 线性布局容器：竖/横排步骤 + 箭头，渲染 kind=flow 与 kind=pipeline；
                        # pipeline 分支约定：stage 带 branches 时渲染为一分为 N 的横向 fork 行
                        #（stage 下方一行 N 列分支卡，stage 到每列一条连线），旁路 side 渲染为
                        # 虚线边框节点挂在指定 stage 侧翼
      LayeredDiagram.tsx # 分层布局容器：Stack of Layer，渲染 kind=layered
      StateMachineDiagram.tsx # 状态机容器：按数据自带 x/y 绝对定位，渲染 kind=stateMachine
      Diagram.tsx       # 统一入口：按 spec.kind switch 到上述三个容器
      CodeChip.tsx      # 文件:行号 芯片
      CodeBlock.tsx     # 代码摘录（shiki 高亮 + 展开上下文）
      TradeoffCard.tsx  # 权衡卡片
      Tooltip.tsx       # HTML 绝对定位浮层（hover/focus 触发）
      OverviewMap.tsx   # 首页总架构图（手工布局）
    content/            # 内容即数据（TS 模块，类型见 §4.2）
      types.ts
      principles.ts     # 三条核心设计思想
      articles.ts       # 20 篇文章索引（标题/文件/阅读路径分组）
      stats.ts          # 源码统计与目录全景
      subsystems/
        bootstrap.ts
        agent-loop.ts
        tool-system.ts
        permission.ts
        compaction.ts
        index.ts
    test/
      content.test.ts   # 内容数据校验（见 §6）
```

### 4.2 内容数据模型

内容不从 markdown 文章运行时解析，而是**手工提炼为 TS 数据**（策展质量优先；图和讲解本来就需要人工设计）。核心类型：

```typescript
interface Subsystem {
  id: string;                    // 'agent-loop'
  title: string;                 // 'Agent 主循环'
  articleRef: { index: number; file: string };  // { index: 2, file: '02-agent-loop.md' }
  why: {
    problem: string;             // 解决什么问题
    tradeoffs: Tradeoff[];       // 权衡卡片: { choice, gave_up, reason }
  };
  what: DiagramSpec;             // 主图（判别联合: layered | flow | stateMachine | pipeline）
  how: HowSection[];             // 关键实现片段
}

interface HowSection {
  id: string;                    // 锚点，供 What 图节点点击定位
  title: string;
  explanation: string;           // 讲解文字
  code?: {
    file: string;                // 'src/query.ts'
    lines: [number, number];     // [1234, 1256]
    snippet: string;             // 摘录文本（人工摘录，含省略标记）
    context?: string;            // 完整扩展片段（必须包含 snippet 全文；展开时整体替换 snippet 显示）
  };
}

// 判别联合 + 布局策略：
// - flow / pipeline / layered：容器线性自动布局，数据不带坐标
// - stateMachine：节点数据携带显式 x/y（手工定位），容器只负责摆放与画转换边
type DiagramSpec =
  | { kind: 'flow';        steps: FlowStep[] }        // FlowStep: { id?, title, note?, anchor? }
  | { kind: 'pipeline';    stages: PipelineStage[] }  // PipelineStage: { id?, title, note?, anchor?,
                                                      //   branches?: { title, note?, anchor? }[],  // 一分为 N 横向 fork 行（行内 N 列）
                                                      //   side?: { title, note?, anchor? } }        // 旁路：虚线节点挂侧翼
  | { kind: 'layered';     layers: DiagramLayer[] }   // DiagramLayer: { title, nodes: LayerNode[] }；LayerNode: { title, note?, anchor? }
  | { kind: 'stateMachine'; states: StateNode[]; transitions: Transition[] };
// StateNode: { id, title, x, y, badge?, anchor? }   Transition: { from, to, label? }
// badge 语义：徽标行元素也是独立 StateNode，badge 标记触发小尺寸徽标样式；
// agent-loop 图的 7 个 continue 点就是 7 个徽标 StateNode，各自带 anchor 可跳到 How 对应小节。
// 所有元素类型的 anchor?: string 为正式可选字段 —— 取值对应 HowSection.id，实现图→文联动；
// 内容校验测试保证每个非空 anchor 都能在 how[].id 中找到。
```

### 4.3 代码高亮

用 **shiki 的细粒度 API**，避免数 MB bundle 与 wasm 资产坑：

- `shiki/core`（`createHighlighterCore`）+ **JS 正则引擎** `@shikijs/engine-javascript`（免 Oniguruma wasm，规避 wasm 资产与相对 base 的路径坑）
- 显式按需导入：语言只注册 `typescript`（tsx 复用）与 `bash`；主题只注册 `github-light`、`github-dark`
- 运行时懒加载单个 highlighter 实例（首次渲染代码块时创建并缓存）
- 深浅色用 shiki 双主题输出（`themes: { light, dark }`，一次渲染两套 CSS 变量），随 `prefers-color-scheme` 零成本切换，主题变化不重算高亮
- 高亮失败 → try/catch 降级为纯文本 `<pre>`
- 代码文本存在内容数据里，不做按需读源文件（浏览器读不到本地文件，也不做构建期注入 —— MVP 保持简单，摘录由人维护，与文章一致）

### 4.4 文章链接

子系统页"延伸阅读"与 About 页的文章链接，显示为 `articles/NN-xxx.md` 路径文本 + 提示"在仓库中阅读"。不做站内 markdown 渲染（MVP 范围外，后续可迭代）。

### 4.5 样式

手写 CSS（CSS 变量 + flex/grid），不引 UI 框架。设计基调：工程感、克制、图表优先；字体系统栈 + 等宽（SF Mono/JetBrains Mono fallback）。深浅色双主题用 CSS 变量切换。

### 4.6 构建与运行

- 开发：`cd site && npm install && npm run dev`
- 构建：`npm run build` → 纯静态产物（`site/dist/`），可部署 GitHub Pages（部署不在 MVP 内，但构建产物保持相对路径兼容子路径部署：`base: './'`）

## 5. 依赖

`react`、`react-dom`、`react-router-dom`、`shiki`（`shiki/core` 细粒度 API）、`@shikijs/engine-javascript`；dev：`vite`、`@vitejs/plugin-react`、`typescript`、`vitest`、`@types/*`。不引状态管理库（内容静态，路由即状态）、不引图布局库（图手工/半手工布局）、不引 CSS 框架、不引 React 测试库（见 §6）。

## 6. 测试策略

- **内容数据校验**（vitest，`content.test.ts`，纯数据测试、无 jsdom）：
  - 每个 Subsystem 必填字段完整；`articleRef.file` 在 `articles/` 真实存在（测试里用 `fs` 校验）
  - 所有 DiagramSpec 元素的 `anchor` 都能在 `how[].id` 中找到（图→文联动不断链）
  - `code.lines` 区间合法（start ≤ end）
  - `code.context` 若存在必须 `includes(snippet)`（防摘录与扩展片段漂移）
- **不做冒烟渲染测试**（MVP 砍掉：引入 jsdom + testing-library 成本高，5 张图的正确性靠手动走查保证）
- **手动验证清单**：`npm run build` 通过；dev 下走查 5 个子系统页图→文跳转、代码展开、深浅色、窄屏（<720px）与中间档（720–1024px）横向滚动、键盘 Tab 可达总图节点。

## 7. 错误与边界处理

- 未知 `:id` → 404 页（HashRouter 下未知 hash 路由同理）
- 内容数据缺字段 → 数据校验测试失败（开发期暴露，不做运行时兜底 UI）
- shiki 高亮失败 → 降级为纯文本 `<pre>`（try/catch 包裹）
- 宽度适配：视口 <720px 总图降级为纵向 HTML 卡片列表，子系统页粘性大纲折叠为顶部锚点条；720–1024px 中间档总图容器 `min-width` + `overflow-x: auto` 横向滚动，不允许 viewBox 整体缩放到文字不可读

## 8. 后续迭代（非 MVP）

- 补齐其余 15 个子系统页
- 站内渲染完整文章（markdown pipeline）
- 总图缩放/平移、搜索、手动主题切换、GitHub Pages 部署
