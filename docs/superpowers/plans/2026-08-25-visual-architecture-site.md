# Claude Code 源码可视化导览站 MVP 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 `site/` 目录实现一个 Vite+React+TS 可视化导览站：首页可点击总架构图 → 5 个核心子系统页（Why/What/How + 代码摘录联动）→ About 页。

**Architecture:** 内容即 TS 数据（`site/src/content/`），共享图元组件库渲染四类图（flow/pipeline 共用 LinearDiagram、layered 用 LayeredDiagram、stateMachine 用 StateMachineDiagram，`Diagram.tsx` 统一 switch）；HashRouter + `base: './'` 纯静态产物；shiki 细粒度 API 做代码高亮。

**Tech Stack:** Vite, React 18+, TypeScript, react-router-dom (HashRouter), shiki (`shiki/core` + `@shikijs/engine-javascript`), vitest。

**Spec:** `docs/superpowers/specs/2026-08-25-visual-architecture-site-design.md`

## Global Constraints

- 站点代码全部在 `site/` 子目录，独立 `package.json`，不改动 `src/`、`articles/` 任何文件；例外：Task 13 允许在根 `README.md` 追加一节导览说明
- 路由用 **HashRouter**，禁止 BrowserRouter；`vite.config.ts` 设 `base: './'`
- **禁止 `href="#..."` 页内锚点**；页内滚动一律 `<button>` + `scrollIntoView({ behavior: 'smooth' })`
- shiki 只许用 `shiki/core` + `@shikijs/engine-javascript`，语言只注册 typescript/bash，主题只注册 github-light/github-dark，双主题一次输出
- UI 文案全部中文；代码注释可英文
- 不引 UI 框架、状态管理库、图布局库、React 测试库；测试只有 `site/src/test/content.test.ts`（vitest，node 环境）
- 内容数据中的代码摘录必须与 `src/` 真实源码一致（从指定行区间复制）
- 每个 Task 完成后 `cd site && npx vitest run && npm run build` 全绿才 commit

---

### Task 1: 工程脚手架

**Files:**
- Create: `site/package.json`
- Create: `site/vite.config.ts`
- Create: `site/tsconfig.json`
- Create: `site/index.html`
- Create: `site/src/main.tsx`
- Create: `site/src/App.tsx`
- Create: `site/src/theme.css`
- Create: `site/src/pages/HomePage.tsx`（占位）
- Create: `site/src/pages/SubsystemPage.tsx`（占位）
- Create: `site/src/pages/AboutPage.tsx`（占位）
- Create: `site/src/pages/NotFoundPage.tsx`

**Interfaces:**
- Produces: `App` 组件挂载 HashRouter，路由表 `/`、`/subsystems/:id`、`/about`、`*`；后续任务直接替换占位页实现。

- [ ] **Step 1: 写 package.json 与 configs**

`site/package.json`：

```json
{
  "name": "claude-code-visual-guide",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.26.0",
    "shiki": "^1.16.0",
    "@shikijs/engine-javascript": "^1.16.0"
  },
  "devDependencies": {
    "@types/node": "^20.14.0",
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.1",
    "typescript": "^5.5.4",
    "vite": "^5.4.0",
    "vitest": "^2.1.0"
  }
}
```

`site/vite.config.ts`：

```typescript
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  test: { environment: 'node' },
})
```

`site/tsconfig.json`：

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "types": ["vite/client", "node"]
  },
  "include": ["src"]
}
```

`site/index.html`：

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Claude Code 源码可视化导览</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 2: 入口与路由骨架**

`site/src/main.tsx`：

```tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './theme.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
```

`site/src/App.tsx`：

```tsx
import { HashRouter, Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import SubsystemPage from './pages/SubsystemPage'
import AboutPage from './pages/AboutPage'
import NotFoundPage from './pages/NotFoundPage'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/subsystems/:id" element={<SubsystemPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </HashRouter>
  )
}
```

四个占位页各自导出默认组件，如 `HomePage` 先返回 `<h1>总览（待实现）</h1>`；`NotFoundPage` 返回：

```tsx
import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <main className="page">
      <h1>页面不存在</h1>
      <p><Link to="/">返回总览</Link></p>
    </main>
  )
}
```

- [ ] **Step 3: theme.css 设计变量**

`site/src/theme.css` 定义浅色全套变量 + `prefers-color-scheme: dark` 覆写，含：背景 `--bg`、卡片 `--card`、文字 `--fg`、次要文字 `--fg-dim`、边框 `--border`、强调 `--accent`、各层配色 `--layer-1..--layer-7`、代码块 `--code-bg`。基础排版：系统字体栈 + 等宽栈（`ui-monospace, 'SF Mono', 'JetBrains Mono', Menlo, monospace`），body 背景用 `--bg`。

- [ ] **Step 4: 安装并验证**

```bash
cd site && npm install && npm run build && npx tsc -b
```

Expected: 安装成功、build 产出 `site/dist/`、无 TS 错误。

- [ ] **Step 5: Commit**

```bash
git add site && git commit -m "feat(site): Vite+React+TS 脚手架与 HashRouter 骨架"
```

---

### Task 2: 内容类型定义与校验测试

**Files:**
- Create: `site/src/content/types.ts`
- Create: `site/src/content/validate.ts`
- Create: `site/src/content/subsystems/index.ts`
- Create: `site/src/test/content.test.ts`

**Interfaces:**
- Produces（后续所有任务依赖的精确类型）：

```typescript
// types.ts
export interface Tradeoff { choice: string; gaveUp: string; reason: string }
export interface CodeExcerpt { file: string; lines: [number, number]; snippet: string; context?: string }
export interface HowSection { id: string; title: string; explanation: string; code?: CodeExcerpt }
export interface FlowStep { id?: string; title: string; note?: string; anchor?: string }
export interface PipelineBranch { title: string; note?: string; anchor?: string }
export interface PipelineStage { id?: string; title: string; note?: string; anchor?: string; branches?: PipelineBranch[]; side?: PipelineBranch }
export interface LayerNode { title: string; note?: string; anchor?: string }
export interface DiagramLayer { title: string; nodes: LayerNode[] }
export interface StateNode { id: string; title: string; note?: string; x: number; y: number; badge?: boolean; anchor?: string }
export interface Transition { from: string; to: string; label?: string }
export type DiagramSpec =
  | { kind: 'flow'; steps: FlowStep[] }
  | { kind: 'pipeline'; stages: PipelineStage[] }
  | { kind: 'layered'; layers: DiagramLayer[] }
  | { kind: 'stateMachine'; states: StateNode[]; transitions: Transition[] }
export interface Subsystem {
  id: string
  title: string
  summary: string
  articleRef: { index: number; file: string }
  why: { problem: string; tradeoffs: Tradeoff[] }
  what: DiagramSpec
  how: HowSection[]
}
```

- Produces: `validateSubsystems(subs: Subsystem[], articlesDir: string): string[]`（返回错误列表，空 = 通过）
- Produces: `subsystems/index.ts` 导出 `export const subsystems: Subsystem[] = []`（Task 8-12 逐个追加 import）

- [ ] **Step 1: 写失败测试**

`site/src/test/content.test.ts`：

```typescript
import { describe, it, expect } from 'vitest'
import path from 'node:path'
import { subsystems } from '../content/subsystems'
import { validateSubsystems } from '../content/validate'

const ARTICLES_DIR = path.resolve(import.meta.dirname, '../../../articles')

describe('内容数据校验', () => {
  it('全部子系统通过校验', () => {
    expect(validateSubsystems(subsystems, ARTICLES_DIR)).toEqual([])
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd site && npx vitest run`
Expected: FAIL（`../content/validate` 模块不存在）

- [ ] **Step 3: 实现 types.ts 与 validate.ts**

types.ts 按上方 Interfaces 完整写出。`validate.ts`：

```typescript
import fs from 'node:fs'
import path from 'node:path'
import type { Subsystem, DiagramSpec } from './types'

function collectAnchors(spec: DiagramSpec): string[] {
  const out: string[] = []
  const push = (a?: string) => { if (a) out.push(a) }
  switch (spec.kind) {
    case 'flow': spec.steps.forEach(s => push(s.anchor)); break
    case 'pipeline':
      spec.stages.forEach(s => {
        push(s.anchor)
        s.branches?.forEach(b => push(b.anchor))
        if (s.side) push(s.side.anchor)
      })
      break
    case 'layered': spec.layers.forEach(l => l.nodes.forEach(n => push(n.anchor))); break
    case 'stateMachine': spec.states.forEach(s => push(s.anchor)); break
  }
  return out
}

function validateTransitions(s: Subsystem): string[] {
  if (s.what.kind !== 'stateMachine') return []
  const ids = new Set(s.what.states.map(n => n.id))
  return s.what.transitions.flatMap(t => [
    ...(!ids.has(t.from) ? [`${s.id}: transition.from "${t.from}" 不在 states 中`] : []),
    ...(!ids.has(t.to) ? [`${s.id}: transition.to "${t.to}" 不在 states 中`] : []),
  ])
}

export function validateSubsystems(subs: Subsystem[], articlesDir: string): string[] {
  const errors: string[] = []
  const ids = new Set<string>()
  for (const s of subs) {
    if (ids.has(s.id)) errors.push(`${s.id}: id 重复`)
    ids.add(s.id)
    if (!s.title || !s.summary) errors.push(`${s.id}: 缺 title/summary`)
    if (!fs.existsSync(path.join(articlesDir, s.articleRef.file)))
      errors.push(`${s.id}: articleRef ${s.articleRef.file} 在 articles/ 不存在`)
    if (!s.why.problem || s.why.tradeoffs.length === 0)
      errors.push(`${s.id}: why 不完整`)
    const howIds = new Set(s.how.map(h => h.id))
    if (howIds.size !== s.how.length) errors.push(`${s.id}: how[].id 重复`)
    errors.push(...validateTransitions(s))
    for (const a of collectAnchors(s.what))
      if (!howIds.has(a)) errors.push(`${s.id}: 图 anchor "${a}" 无对应 HowSection`)
    for (const h of s.how) {
      if (!h.title || !h.explanation) errors.push(`${s.id}/${h.id}: 缺 title/explanation`)
      if (!h.code) continue
      if (h.code.lines[0] > h.code.lines[1])
        errors.push(`${s.id}/${h.id}: code.lines 区间非法`)
      if (h.code.context && !h.code.context.includes(h.code.snippet))
        errors.push(`${s.id}/${h.id}: context 未包含 snippet 全文`)
      if (!fs.existsSync(path.resolve(articlesDir, '..', h.code.file)))
        errors.push(`${s.id}/${h.id}: code.file ${h.code.file} 不存在`)
    }
  }
  return errors
}
```

`subsystems/index.ts`：

```typescript
import type { Subsystem } from '../types'

export const subsystems: Subsystem[] = []
```

- [ ] **Step 4: 跑测试确认通过**

Run: `cd site && npx vitest run`
Expected: PASS（空数组无错误）

- [ ] **Step 5: Commit**

```bash
git add site/src/content site/src/test && git commit -m "feat(site): 内容数据模型与校验测试"
```

---

### Task 3: 图元基础组件

**Files:**
- Create: `site/src/diagrams/NodeCard.tsx`
- Create: `site/src/diagrams/Edge.tsx`
- Create: `site/src/diagrams/Tooltip.tsx`
- Create: `site/src/diagrams/CodeChip.tsx`
- Create: `site/src/diagrams/TradeoffCard.tsx`
- Create: `site/src/utils/scroll.ts`

**Interfaces:**
- Produces:
  - `NodeCard({ title, note?, status: 'active'|'pending', onClick? })` — 卡片；`status='active'` 渲染为 `<button className="node-card">`（有 `note` 时在标题下渲染一行小字），`pending` 渲染为 `<div className="node-card pending" role="img" aria-label={note}>`（不可聚焦）
  - `Edge({ x1, y1, x2, y2, dashed?, label? })` — SVG 直线+箭头（marker-end）
  - `Tooltip({ text, children })` — 包裹元素，hover/focus 显示 HTML 绝对定位浮层（纯 CSS `:hover`/`:focus-within` 实现，无 JS 状态）
  - `CodeChip({ file, lines })` — 渲染 `` `file:123-156` `` 等宽芯片
  - `TradeoffCard({ tradeoff: Tradeoff })` — 展示 选择/放弃/理由 三行
  - `scrollToId(id: string)` — `document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })`

- [ ] **Step 1: 实现六个文件**

按 Interfaces 实现。NodeCard 的 onClick 用于图→文联动（调 `scrollToId(anchor)`）。样式进 `theme.css` 或新建 `site/src/diagrams/diagrams.css`（在 main.tsx import）：`.node-card` 卡片样式、`.pending` 灰显虚线边框、`.tooltip` 浮层（`position:absolute; bottom:100%` 等）、`.code-chip` 等宽小胶囊、`.tradeoff-card` 三行网格。

`site/src/utils/scroll.ts`：

```typescript
export function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
```

- [ ] **Step 2: 类型检查**

Run: `cd site && npx tsc -b`
Expected: 无错误

- [ ] **Step 3: Commit**

```bash
git add site/src && git commit -m "feat(site): 图元基础组件与滚动工具"
```

---

### Task 4: 三类图容器与 Diagram 统一入口

**Files:**
- Create: `site/src/diagrams/LinearDiagram.tsx`
- Create: `site/src/diagrams/LayeredDiagram.tsx`
- Create: `site/src/diagrams/Layer.tsx`
- Create: `site/src/diagrams/StateMachineDiagram.tsx`
- Create: `site/src/diagrams/Diagram.tsx`

**Interfaces:**
- Consumes: Task 3 的 `NodeCard`、`scrollToId`；Task 2 的 DiagramSpec 类型
- Produces:
  - `LinearDiagram({ spec })` 接 `kind: 'flow' | 'pipeline'` 两种：flow 渲染竖排 NodeCard + 向下箭头（CSS `::after` 或小组件）；pipeline 的 stage 带 `branches` 时渲染为一分为 N 的横向 fork 行（行内 N 列，每列一张 NodeCard，stage 到每列一条连线），`side` 渲染为虚线边框 NodeCard 绝对定位/flex 挂在该 stage 侧翼并标注"旁路"
  - `LayeredDiagram({ spec })` 接 `kind: 'layered'`：竖向 Stack of `<Layer title>`，每层内 nodes 横向均布
  - `Layer({ title, tone?, children })` — 分层色块容器（标题 + 底色）
  - `StateMachineDiagram({ spec })` 接 `kind: 'stateMachine'`：相对定位容器（宽高由 states 的 max x/y + 节点尺寸推出），StateNode 按 x/y 绝对定位；`badge: true` 的节点用小尺寸徽标样式（continue 徽标行）；带 `note` 的节点在标题下渲染一行小字（如行号标注）；transitions 用底层 SVG 画 `<line>` + 箭头（节点中心连线）
  - `Diagram({ spec: DiagramSpec })` — 按 kind switch 到三个容器；所有带 `anchor` 的元素点击调 `scrollToId(anchor)`

- [ ] **Step 1: 实现 LinearDiagram / Layer / LayeredDiagram**

flow：`<ol className="flow">`，每步 `<li>` 含 NodeCard（有 anchor 才可点 + 包 Tooltip 显示 note），步骤间 CSS 画向下箭头。
pipeline：竖排 stage；`branches` 时 stage 下方渲染 `<div className="fork">` 一行 N 列 NodeCard；`side` 在 stage 行右侧放虚线 NodeCard，注"旁路"。

- [ ] **Step 2: 实现 StateMachineDiagram 与 Diagram**

```tsx
// StateMachineDiagram 骨架
export default function StateMachineDiagram({ spec }: { spec: Extract<DiagramSpec, { kind: 'stateMachine' }> }) {
  const W = Math.max(...spec.states.map(s => s.x)) + 180
  const H = Math.max(...spec.states.map(s => s.y)) + 80
  const byId = new Map(spec.states.map(s => [s.id, s]))
  return (
    <div className="sm-diagram" style={{ width: W, height: H }}>
      <svg className="sm-edges" width={W} height={H}>
        <defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" fill="currentColor" />
        </marker></defs>
        {spec.transitions.map((t, i) => {
          const a = byId.get(t.from)!, b = byId.get(t.to)!
          return <line key={i} x1={a.x + 80} y1={a.y + 30} x2={b.x + 80} y2={b.y + 30} markerEnd="url(#arrow)" />
        })}
      </svg>
        {spec.states.map(s => (
        <div key={s.id} className={s.badge ? 'sm-node badge' : 'sm-node'} style={{ left: s.x, top: s.y }}>
          <NodeCard title={s.title} note={s.note} status="active" onClick={s.anchor ? () => scrollToId(s.anchor!) : undefined} />
        </div>
      ))}
    </div>
  )
}
```

`Diagram.tsx`：

```tsx
import type { DiagramSpec } from '../content/types'
import LinearDiagram from './LinearDiagram'
import LayeredDiagram from './LayeredDiagram'
import StateMachineDiagram from './StateMachineDiagram'

export default function Diagram({ spec }: { spec: DiagramSpec }) {
  switch (spec.kind) {
    case 'flow':
    case 'pipeline': return <LinearDiagram spec={spec} />
    case 'layered': return <LayeredDiagram spec={spec} />
    case 'stateMachine': return <StateMachineDiagram spec={spec} />
  }
}
```

- [ ] **Step 3: 类型检查 + build**

Run: `cd site && npx tsc -b && npm run build`
Expected: 全绿

- [ ] **Step 4: Commit**

```bash
git add site/src && git commit -m "feat(site): 三类图容器与 Diagram 统一入口"
```

---

### Task 5: CodeBlock 与 shiki 懒加载高亮

**Files:**
- Create: `site/src/diagrams/highlight.ts`
- Create: `site/src/diagrams/CodeBlock.tsx`

**Interfaces:**
- Consumes: `CodeExcerpt`、`CodeChip`
- Produces:
  - `getHighlighter(): Promise<HighlighterCore>`（单例懒加载）
  - `CodeBlock({ code: CodeExcerpt })` — 顶部 CodeChip + 代码区 + "展开上下文"按钮（有 `context` 时）；展开后整体替换显示 context

- [ ] **Step 1: 实现 highlight.ts**

```typescript
import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from '@shikijs/engine-javascript'

let promise: Promise<HighlighterCore> | null = null

export function getHighlighter(): Promise<HighlighterCore> {
  promise ??= createHighlighterCore({
    themes: [
      import('@shikijs/themes/github-light'),
      import('@shikijs/themes/github-dark'),
    ],
    langs: [
      import('@shikijs/langs/typescript'),
      import('@shikijs/langs/bash'),
    ],
    engine: createJavaScriptRegexEngine(),
  })
  return promise
}
```

- [ ] **Step 2: 实现 CodeBlock**

逻辑：`useState<string | null>(html)`；`useEffect` 里调 `getHighlighter().then(h => h.codeToHtml(code, { lang, themes: { light: 'github-light', dark: 'github-dark' } }))`，try/catch 降级 `<pre><code>{code}</code></pre>`；lang 由 `file` 后缀推断（`.ts/.tsx → 'typescript'`，`.sh/.bash → 'bash'`）。theme.css 加深色适配：

```css
@media (prefers-color-scheme: dark) {
  .shiki, .shiki span {
    color: var(--shiki-dark) !important;
    background-color: var(--shiki-dark-bg) !important;
  }
}
```

- [ ] **Step 3: 类型检查 + build**

Run: `cd site && npx tsc -b && npm run build`
Expected: 全绿；`dist/assets` 中 shiki 相关 chunk 为懒加载分包

- [ ] **Step 4: Commit**

```bash
git add site/src && git commit -m "feat(site): CodeBlock 与 shiki 懒加载双主题高亮"
```

---

### Task 6: 总览页 OverviewMap 与 HomePage

**Files:**
- Create: `site/src/content/principles.ts`
- Create: `site/src/diagrams/OverviewMap.tsx`
- Modify: `site/src/pages/HomePage.tsx`

**Interfaces:**
- Consumes: react-router `Link`（OverviewMap 自绘 SVG rect+text 节点、自写 React-state 浮层，不消费 NodeCard/Tooltip；Tooltip 的消费者是 Task 4 的 LinearDiagram）
- Produces: HomePage 完整实现（后续任务不动它）

- [ ] **Step 1: principles.ts 三条核心思想**

```typescript
export const principles = [
  {
    title: '主循环是状态机，不是聊天循环',
    detail: 'queryLoop() 的 while(true) 靠 7 个 continue 决策点推进；压缩、权限、流式恢复都挂在状态机的边上。',
  },
  {
    title: '一切皆工具，工具一切皆契约',
    detail: 'LLM 与系统的全部交互走统一 Tool 接口；调度按 isConcurrencySafe 分区并发，批次边界即同步点。',
  },
  {
    title: '权限是独立管线，不是工具内部的 if',
    detail: 'allow/deny/ask 在工具执行之外决策：规则层、分类器、交互三层叠加，deny 永远最先。',
  },
] as const
```

- [ ] **Step 2: OverviewMap 手工布局总图**

结构：相对定位 `<div className="overview-map" style={{width:1160, height:780}}>`，内层一个 SVG（1160×780，画层底色 rect、层标题、节点卡片 rect+text、连线）+ **SVG 外的 HTML 浮层**。

**why 浮层方案（遵循 spec §2.1/§3.1，不用原生 title）**：组件内 `const [tip, setTip] = useState<{x: number, y: number, text: string} | null>(null)`；每个节点的 `<g>`（或包它的 `<Link>`）挂 `onMouseEnter/onFocus` → `setTip({x: 节点x, y: 节点y, text: why})`，`onMouseLeave/onBlur` → `setTip(null)`；浮层渲染为 SVG 容器内的绝对定位 `<div className="map-tip" style={{left: tip.x, top: tip.y - 8, transform: 'translate(-50%, -100%)'}}>`，因为容器是相对定位，节点 SVG 坐标即像素坐标，无需换算。

**节点坐标骨架**（7 层，每层 y = 40 + 层索引 × 105；层内节点 x 从 40 起、间距 150，节点尺寸约 140×56；viewBox `0 0 1160 780`）：

| 层(y) | 节点（title / status / link 或文章号） |
|---|---|
| 入口层 (40) | 启动链路 bootstrap（active → /subsystems/bootstrap，x=40） |
| Agent 循环层 (145) | Agent 主循环（active → agent-loop，x=40）；流式与 API（pending，文章 03，x=190） |
| 工具层 (250) | 工具系统（active → tool-system，x=40）；Bash 三层防线（pending，05，x=190）；文件与搜索工具（pending，06，x=340） |
| 上下文层 (355) | 提示词装配（pending，07，x=40）；缓存与成本（pending，08，x=190）；上下文压缩（active → compaction，x=340）；记忆系统（pending，10，x=490） |
| 安全层 (460) | 权限管线（active → permission，x=40）；沙箱与出口代理（pending，12，x=190） |
| 扩展层 (565) | MCP（pending，13，x=40）；Skills（pending，14，x=190）；Subagent（pending，15，x=340）；Hooks（pending，16，x=490） |
| 外围 (670) | 会话持久化（pending，17，x=40）；TUI 渲染（pending，18，x=190）；任务系统（pending，19，x=340）；隐藏面（pending，20，x=490） |

实现建议：节点定义为一个 `const nodes: {layer, title, status, link?, article?, why}[]` 数组，坐标按上表规则在代码里计算（`x = 40 + col*150, y = 40 + layerIndex*105`），不手写 20 组数字。active 节点：`<Link to={...}>` 包裹 SVG `<g>`（rect + title text）；pending 节点：`<g role="img" aria-label="待补：对应文章 NN">` 灰显虚线。工具层 → 安全层画一条虚线 `<Edge>` 等价 SVG line 标注"权限横切工具执行"。每个节点 why 一句话从对应文章首段提炼（如 权限管线：「一次工具调用如何变成 allow / deny / ask」；启动链路：「51 万行代码如何毫秒级冷启动」）。

- [ ] **Step 3: HomePage 组装 + 宽度适配**

结构：`<h1>` + 站点一句话简介 → principles 三卡片横排 → OverviewMap 容器（`min-width: 960px; overflow-x: auto`）→ 底部链 About。媒体查询 `<720px`：隐藏 SVG，改渲染纵向 HTML 卡片列表（每张卡片内联标题 + 一句 why，active 卡片为 Link）。

- [ ] **Step 4: 手动验证**

`npm run dev`，确认：总图渲染、5 个 active 节点可点跳转、pending 灰显、hover/focus 出 why、窗口缩到 375px 降级为卡片列表。

- [ ] **Step 5: Commit**

```bash
git add site/src && git commit -m "feat(site): 总览页总架构图与三条核心思想"
```

---

### Task 7: SubsystemPage 骨架与 About 页

**Files:**
- Create: `site/src/utils/useActiveSection.ts`
- Create: `site/src/content/articles.ts`
- Create: `site/src/content/stats.ts`
- Modify: `site/src/pages/SubsystemPage.tsx`
- Modify: `site/src/pages/AboutPage.tsx`

**Interfaces:**
- Consumes: `subsystems`、`Diagram`、`CodeBlock`、`TradeoffCard`、`scrollToId`
- Produces:
  - `useActiveSection(ids: string[]): string | null`（IntersectionObserver，rootMargin `-20% 0px -70% 0px`）
  - SubsystemPage：`useParams` 取 id，`subsystems.find(s => s.id === id)`，找不到直接渲染 `<NotFoundPage />`；四段：Why（problem 段落 + TradeoffCard 列表）/ What（`<Diagram spec>`）/ How（每节 `<section id={h.id}>` + explanation + CodeBlock）/ 延伸阅读（`articles/{file}` 路径文本）。左侧粘性大纲 `<nav>`，按钮 click → `scrollToId`，当前节由 `useActiveSection` 高亮；`<720px` 折叠为顶部横向锚点条
  - `articles.ts`：20 篇索引 `{ index, file, title }[]`（file 即 `articles/` 下真实文件名 01-20）
  - `stats.ts`：源码统计常量（1884 文件、512,664 行）+ 顶层目录全景列表（从文章 01 末节的目录清单提炼）
  - AboutPage：阅读路径三组 + 20 篇索引 + 统计

- [ ] **Step 1: useActiveSection hook**

```typescript
import { useEffect, useState } from 'react'

export function useActiveSection(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(null)
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id)
      },
      { rootMargin: '-20% 0px -70% 0px' },
    )
    ids.forEach(id => { const el = document.getElementById(id); if (el) observer.observe(el) })
    return () => observer.disconnect()
  }, [ids.join(',')])
  return active
}
```

- [ ] **Step 2: SubsystemPage 实现**

按 Interfaces 组装。大纲 ids：`['why', 'what', ...how.map(h => h.id), 'more']`。How 小节标题旁渲染 CodeChip。延伸阅读节：

```tsx
<section id="more">
  <h2>延伸阅读</h2>
  <p>完整拆解见仓库 <code>articles/{sub.articleRef.file}</code>（系列第 {sub.articleRef.index} 篇）。</p>
</section>
```

- [ ] **Step 3: articles.ts / stats.ts / AboutPage**

articles.ts 从仓库 `articles/` 目录列真实文件名（01-bootstrap-and-architecture.md … 20-hidden-surface.md），title 取各文 frontmatter title。AboutPage 三组阅读路径：快速了解 02→04→09→11；安全线 05→11→12；取舍线 06→14→15→20。已实现的 5 篇在索引中额外给站内链接。

- [ ] **Step 4: 手动验证 + build**

dev 下访问 `#/subsystems/does-not-exist` 出 NotFound；About 页三组路径与 20 篇索引正确。`npm run build` 绿。

- [ ] **Step 5: Commit**

```bash
git add site/src && git commit -m "feat(site): 子系统页骨架、大纲滚动联动与 About 页"
```

---

### Task 8: 内容 — bootstrap 启动链路

**Files:**
- Create: `site/src/content/subsystems/bootstrap.ts`
- Modify: `site/src/content/subsystems/index.ts`（import 并加入数组）

**Interfaces:**
- Consumes: Task 2 类型；校验测试
- Produces: id `bootstrap` 的 Subsystem 数据

- [ ] **Step 1: 写内容数据（先跑测试确认 anchor 校验能抓住缺漏）**

`what`（kind: 'flow'，steps 带序号语义，note 来自文章 01）：

1. `cli.tsx 快速分发`（note: "302 行入口；--version 零 import 快路径；十余条 flag 快路径用到什么才 await import 什么"，anchor: `cli-fastpath`）
2. `main.tsx commander 与预取编排`（note: "4683 行最大单文件；import 瀑布前点火 MDM/keychain 预取，preAction 钩子回收 promise"，anchor: `main-prefetch`）
3. `init.ts 完整初始化`（note: "memoize 保证一次；CA 证书先于任何 TLS；遥测两阶段等 trust"，anchor: `init-sequence`）
4. `装配层 tools.ts / commands.ts / setup.ts`（note: "工具表是 feature 门求值现场；setup 与 getCommands 并行（28ms 大头是 UDS bind）"，anchor: `assembly-parallel`）
5. `bootstrap/state.ts 全局状态`（note: "全仓唯一允许持有全局可变状态的模块；import DAG 叶子，只导出成对存取器"，anchor: `global-state`）
6. `按会话形态分流`（note: "交互 → launchRepl；print 模式独立 SIGINT 路径；main.tsx 不实现 agent loop"，无 anchor）

`how`（5 节，snippet 从 `src/` 对应行区间复制真实代码）：

| id | title | code.file / lines | explanation 要点 |
|---|---|---|---|
| `cli-fastpath` | 快路径分发：用到什么才 import 什么 | `src/entrypoints/cli.tsx` [28, 42] | 设计原则 "All imports are dynamic to minimize module evaluation for fast paths"；--version 零额外 import；ABLATION_BASELINE 必须内联在此（模块求值时捕获常量，init 太晚） |
| `main-prefetch` | import 瀑布前的预取竞速 | `src/main.tsx` [9, 20] | ESM 求值顺序性点火 MDM/keychain 慢子进程；省约 65ms ×2；自定义 lint no-top-level-side-effects |
| `init-sequence` | 有严格先后约束的初始化序列 | `src/entrypoints/init.ts` [57, 80] | memoize 只跑一次；CA 证书必须先于 TLS（BoringSSL 启动缓存）；遥测拆两阶段等 trust |
| `assembly-parallel` | 能并行的绝不串行 | `src/main.tsx` [1928, 1935] | setupPromise 与 commandsPromise 并行；唯一例外 --worktree（chdir 顺序）；setup 约 28ms |
| `global-state` | 被制度约束的全局状态 | `src/bootstrap/state.ts` [31, 45] | "DO NOT ADD MORE STATE HERE" 双警告；~200 字段只走成对存取器；import DAG 叶子不 import 业务模块 |

`why.problem`：51 万行代码、1884 文件，冷启动却要快——启动路径必须收束得极窄，且任何能挪出关键路径的工作都要挪走。`why.tradeoffs`（≥3）：① 选"动态 import 快路径"放弃"统一初始化"——换来 --version 零成本，代价是分发逻辑与初始化逻辑分居两处；② 选"顶层副作用预取"放弃"lint 纯净"——每个副作用显式 eslint-disable + 注释理由，用制度换 130ms；③ 选"全局单例 state"放弃"依赖注入"——换来任意模块可安全引用（DAG 叶子），代价是用 lint 警告和成对存取器人为约束。

- [ ] **Step 2: 校验 + 走查**

Run: `cd site && npx vitest run`，再 dev 走查 `#/subsystems/bootstrap`：流程图渲染、节点点击滚动到 How、代码块高亮与展开。

- [ ] **Step 3: Commit**

```bash
git add site/src/content && git commit -m "feat(site): bootstrap 子系统内容"
```

---

### Task 9: 内容 — agent-loop 主循环

**Files:**
- Create: `site/src/content/subsystems/agent-loop.ts`
- Modify: `site/src/content/subsystems/index.ts`

**Interfaces:**
- Produces: id `agent-loop` 的 Subsystem 数据

- [ ] **Step 1: 写内容数据**

`what`（kind: 'stateMachine'，5 阶段横向主干 + 7 徽标行；x/y 手工定位，主干 y=40、相邻节点 x 间距 220，徽标行 y=180、间距 150）：

主干 StateNode（badge 缺省）：`turn-start` 轮开始(0,40，anchor `stage-shape`) → `context-shape` 上下文整形(220,40，anchor `stage-shape`) → `call-model` API 调用与 withhold(440,40，anchor `stage-withhold`) → `tool-dispatch` 工具分发(660,40，anchor `stage-dispatch`) → `wrap-up` 收尾分岔(880,40，anchor `stage-wrapup`)。transitions 沿主干顺序连线；`wrap-up` → `turn-start` 一条 label "next_turn 回灌" 的回边（只画这一条）。

徽标行（badge: true，y=180，x=0/150/300/450/600/750/900，title 分别为）：
1. `collapse_drain_retry`（note: query.ts:1115，anchor `continue-points`）
2. `reactive_compact_retry`（:1165，同 anchor）
3. `max_output_tokens_escalate`（:1220，同）
4. `max_output_tokens_recovery`（:1251，同）
5. `stop_hook_blocking`（:1305，anchor `stop-hooks`）
6. `token_budget_continuation`（:1340，同 `continue-points`）
7. `next_turn`（:1727，同）

`how`（6 节）：

| id | title | code.file / lines | explanation 要点 |
|---|---|---|---|
| `stage-shape` | 五级上下文整形链 | `src/query.ts` [365, 380] | compact 边界截取→工具结果预算→snip→microcompact→collapse→autocompact 的顺序讲究（collapse 在前，折叠够低则 autocompact 空转）；blocking limit 硬线豁免 fork 出的压缩查询 |
| `stage-withhold` | withhold：可恢复错误先不 yield | `src/query.ts` [799, 825] | SDK 调用方见 error 即终止会话，提前 yield 会让恢复循环白跑；withheld 仍 push 进 assistantMessages 供恢复检查 |
| `stage-dispatch` | 流式工具执行与 needsFollowUp | `src/query.ts` [841, 844] | streamingToolExecution 门控下 tool_use 一到就执行；`stop_reason === 'tool_use'` 不可靠，needsFollowUp 才是唯一路由信号 |
| `continue-points` | 7 个 continue 点与 transition 防死循环 | `src/query.ts` [1720, 1727] | next_turn 清零恢复配额 vs stop_hook_blocking 只清前者（烧 API 的 bug 教训）；transition 字段记录"上一轮试过什么"防重复排空 |
| `stage-wrapup` | 收尾分岔：continue 还是 return | `src/query.ts` [1250, 1280] | 优先级：abort → await 上一轮 toolUseSummary（Haiku 摘要跨轮流水线省约 1 秒）→ 恢复/停止判定；API 错误跳过 stop hooks 直接 return completed（防"错误→hook 阻塞→重试"循环）；preventContinuation 直接终结回合 |
| `stop-hooks` | stop hooks：hook 让模型继续干活 | `src/query/stopHooks.ts` [257, 263] | blockingError 包成 isMeta user 消息回灌触发第 5 号 continue；API 错误跳过 stop hooks 防"错误→阻塞→重试"循环 |

`why.problem`：Agent 的"思考-行动-观察"要同时容纳压缩、恢复、hooks、预算这些横切关注，若写成聊天循环加 if，恢复路径会散落成不可测试的意大利面。`why.tradeoffs`：① 选"显式状态机 + State 整体替换"放弃"分散赋值"——不变量写在代码里，代价是每个 continue 点列全 10 个字段的冗长；② 选"withhold 可恢复错误"放弃"错误即时透传"——恢复循环不被 SDK 调用方打断，代价是消息流语义变复杂；③ 选"生成器 yield 消息流"放弃"回调/事件"——消费者 for await 即可、背压天然，代价是调试栈不直观。

- [ ] **Step 2: 校验 + 走查**（同 Task 8 Step 2，重点查状态机图布局不重叠、徽标可点）
- [ ] **Step 3: Commit**（`"feat(site): agent-loop 子系统内容"`）

---

### Task 10: 内容 — tool-system 工具系统

**Files:**
- Create: `site/src/content/subsystems/tool-system.ts`
- Modify: `site/src/content/subsystems/index.ts`

**Interfaces:**
- Produces: id `tool-system` 的 Subsystem 数据

- [ ] **Step 1: 写内容数据**

`what`（kind: 'flow'）：
1. `Tool 接口：超宽契约`（note: "统一 Tool 接口；isConcurrencySafe 接收 input——Bash 对 ls 和 rm 可给不同答案"，anchor `tool-contract`）
2. `tools.ts：feature-gated 注册表`（note: "USER_TYPE/feature 门求值现场；SIMPLE 模式只留 Bash/Read/Edit；工具池排序为 prompt cache 设计"，anchor `tool-registry`）
3. `toolOrchestration：分区调度`（note: "连续并发安全调用合并成并发批，其余自成串行批；批次保序，边界即同步点"，anchor `tool-partition`）
4. `runToolUse：单次调用生命周期`（note: "schema 校验 → hooks → 权限 → 执行 → 结果封装"，anchor `tool-lifecycle`）

`how`（4 节）：

| id | title | code.file / lines | explanation 要点 |
|---|---|---|---|
| `tool-contract` | 安全性按输入判定 | `src/services/tools/toolOrchestration.ts` [86, 116] | partitionToolCalls 全文；safeParse 失败保守视为不安全；isConcurrencySafe 抛异常 catch 降级串行 |
| `tool-registry` | 工具池排序为 prompt cache 服务 | `src/tools.ts` [345, 367] | 内置工具按名排序构成连续前缀，MCP 工具追加；cache breakpoint 打在最后一个前缀匹配内置工具之后，交叉排序全灭下游 cache key |
| `tool-partition` | 分区保序的语义 | `src/services/tools/toolOrchestration.ts` [86, 116]（与 contract 共用摘录，explanation 侧重不同） | [Read, Read, Edit, Read] → [并发批×2, 串行×1, 串行×1]；批次间严格顺序 |
| `tool-lifecycle` | 单次调用的生命周期 | `src/tools.ts` [271, 296] | getTools 过滤链：SIMPLE 三件套 → deny 规则 → REPL 隐藏原语 → isEnabled 筛 |

`why.problem`：模型一次响应可返回多个 tool_use，无脑全并发会踩文件写冲突，全串行又浪费延迟；同时工具集随模式/feature 变化，注册不能是静态列表。`why.tradeoffs`：① 选"按输入判定并发安全"放弃"按工具类型静态标注"——Bash(ls) 并发 Bash(rm) 串行，代价是每个工具要实现判定函数且可能抛异常；② 选"分区保序"放弃"依赖图调度"——实现 30 行、边界即同步点，代价是理论并发度不满；③ 选"超宽 Tool 契约"放弃"按能力拆分接口"——LLM 交互面统一，代价是接口字段众多、实现者需理解全部语义。

- [ ] **Step 2: 校验 + 走查**
- [ ] **Step 3: Commit**（`"feat(site): tool-system 子系统内容"`）

---

### Task 11: 内容 — permission 权限管线

**Files:**
- Create: `site/src/content/subsystems/permission.ts`
- Modify: `site/src/content/subsystems/index.ts`

**Interfaces:**
- Produces: id `permission` 的 Subsystem 数据

- [ ] **Step 1: 写内容数据**

`what`（kind: 'pipeline'）：

- stage 1 `规则层求值`（note: "hasPermissionsToUseToolInner 编号步骤 1a-3：deny 永远最先；safetyCheck 与 requiresUserInteraction 不可被模式跳过"，anchor `rule-steps`）
- stage 2 `模式变换`（note: "bypass/acceptEdits/plan/auto 四种 PermissionMode；dontAsk 改写"，anchor `modes`）
- stage 3 `decision 分流`（branches: [`allow`（note: "清零 auto mode 连续拒绝计数"）、`deny`（note: "记录 denialTracking"）、`ask`（note: "弹窗/headless 兜底"）]，side: { title: `分类器（旁路）`, note: "只作用于 ask 分支与 auto mode：弹窗前 2 秒推测宽限，非串行必经", anchor `classifier` }，anchor `handlers`）

`how`（4 节）：

| id | title | code.file / lines | explanation 要点 |
|---|---|---|---|
| `rule-steps` | 编号求值步骤的顺序即策略 | `src/utils/permissions/permissions.ts` [1158, 1185] | deny 最先；1f 内容级 ask 规则优先 bypass（"just as deny rules are respected at step 1d"）；1g safetyCheck（.git/.claude/ shell 配置）bypass 免疫 |
| `modes` | 四种 PermissionMode 语义 | `src/utils/permissions/permissions.ts` [473, 501] | allow 时清零连续拒绝 streak；ask 时依次 dontAsk 改写、auto mode 分类器、headless 兜底 |
| `classifier` | 推测性自动决策 | `src/utils/permissions/permissions.ts` [1071, 1156] | checkRuleBasedPermissions 复刻 1a-1g 供 bypass 复用；分类器引用分类器名与理由生成文案 |
| `handlers` | 三种 permission handler 分流 | `src/utils/permissions/permissions.ts` [137, 211] | createPermissionRequestMessage 按 decisionReason.type 分派文案；subcommandResults 剥离输出重定向再展示 |

`why.problem`：工具调用要不要放行，答案来自规则、模式、分类器、用户交互多个来源；若散在各工具内部，安全策略无法统一审计，deny 优先级也无法保证。`why.tradeoffs`：① 选"独立管线 + 编号步骤"放弃"工具自治"——顺序即策略（deny 最先）可审计，代价是求值函数 160 行；② 选"分类器只做旁路推测"放弃"分类器做主决策"——2 秒宽限失败仍落回弹窗，误放行风险不扩大，代价是 auto mode 延迟敏感；③ 选"safetyCheck bypass 免疫"放弃"bypass 全跳过"——`.git/`/shell 配置永远弹窗，代价是 bypass 用户仍被打断（有意的）。

- [ ] **Step 2: 校验 + 走查**（重点查 pipeline fork 行与旁路虚线节点渲染）
- [ ] **Step 3: Commit**（`"feat(site): permission 子系统内容"`）

---

### Task 12: 内容 — compaction 上下文压缩

**Files:**
- Create: `site/src/content/subsystems/compaction.ts`
- Modify: `site/src/content/subsystems/index.ts`

**Interfaces:**
- Produces: id `compaction` 的 Subsystem 数据

**内容要点（what 图注意）:** 第五层节点 note 必须含"实验 · 门控 · 互斥"标注。

- [ ] **Step 1: 写内容数据**

`what`（kind: 'layered'，四层 + 实验层）：

- 层 1 `阈值与触发`：`getEffectiveContextWindowSize`（note: "有效窗口 = 模型窗口 − 摘要预留（封顶 20k，p99.99 摘要 17,387 tokens 反推）"，anchor `threshold`）；`四层 buffer 常量`（note: "AUTOCOMPACT_BUFFER 13k / WARNING 20k / MANUAL 3k；session_memory 与 compact fork 递归守卫"，同 anchor）
- 层 2 `摘要压缩 compact.ts`：`buildPostCompactMessages`（note: "摘要消息重建后逐条 yield，本迭代即用压缩后消息继续"，anchor `compact-main`）
- 层 3 `微压缩`：`microCompact / apiMicrocompact`（note: "细粒度、不动全文"，anchor `micro`）
- 层 4 `卸载与其他`：`toolResultStorage 工具结果卸载`（note: "大结果落盘换预算"）；`sessionMemoryCompact`（note: "会话记忆压缩"，anchor `compact-main`）
- 层 5 `实验策略（实验 · 门控 · 互斥）`：`reactiveCompact`（note: "413/媒体错误后反应式压缩"）；`snip`（note: "历史裁剪"）；`contextCollapse`（note: "折叠投影；与前四层互斥/抑制，非递进叠加"，anchor `experimental`）

`how`（4 节）：

| id | title | code.file / lines | explanation 要点 |
|---|---|---|---|
| `threshold` | 触发阈值：工程常量从哪来 | `src/services/compact/autoCompact.ts` [33, 65] | getEffectiveContextWindowSize 全文 + 四层 buffer；预留 20k 依据 p99.99 摘要 17,387 tokens |
| `compact-main` | 压缩后消息重建 | `src/services/compact/autoCompact.ts` [160, 183] | shouldAutoCompact 递归守卫：session_memory/compact fork 直接 false 防死锁；marble_origami 豁免（resetContextCollapse 会销毁主线程日志） |
| `micro` | 微压缩与整形链位置 | `src/query.ts` [414, 441] | microcompact → collapse → autocompact 的顺序：collapse 够低则 autocompact 空转，保留更细颗粒度 |
| `experimental` | 实验层的互斥关系 | `src/query.ts` [1092, 1115] | collapse_drain_retry 防重入（transition.reason 检查）；实验门控与缓存张力的取舍 |

`why.problem`：上下文窗口是硬约束，但压缩必有损；不同损失容忍度需要不同粒度——全文摘要、微压缩、卸载、实验性折叠，各有适用位置，还需要防"压缩触发压缩"的递归。`why.tradeoffs`：① 选"多层策略并存"放弃"单一压缩算法"——按场景选粒度，代价是层间触发顺序与互斥要靠守卫维持；② 选"摘要预留 20k 工程常量"放弃"动态估算"——用线上 p99.99 反推一次到位，代价是常量需随模型演进复核；③ 选"fork 查询递归守卫"放弃"统一触发"——防死锁，代价是豁免清单是隐性耦合（模块级状态跨 fork 共享）。

- [ ] **Step 2: 校验 + 走查**（重点查第五层标注可见）
- [ ] **Step 3: Commit**（`"feat(site): compaction 子系统内容"`）

---

### Task 13: 终验

**Files:**
- Modify: 仓库根 `README.md`（系列索引表下加一段"可视化导览"：`site/` 目录，`cd site && npm install && npm run dev` 一句）

- [ ] **Step 1: 全量校验**

```bash
cd site && npx vitest run && npm run build
```

Expected: 测试全绿、build 成功。

- [ ] **Step 2: 手动清单走查（spec §6）**

- 5 个子系统页：图→文滚动联动、代码展开、深浅色切换（系统层）
- 首页：active 节点键盘 Tab 可达、pending 节点 aria-label、375px 降级卡片（内联 why）、800px 横向滚动
- `#/about` 与未知 hash → NotFound
- `dist/` 用 `npx serve site/dist` 起静态服务，深链 `#/subsystems/agent-loop` 刷新正常（HashRouter 不依赖服务端 fallback）

- [ ] **Step 3: README 补充 + Commit**

```bash
git add README.md site && git commit -m "docs: README 增加可视化导览站说明"
```

---

## Self-Review 记录

- **Spec coverage**：§2.1 总览页 → Task 6；§2.2 子系统页 → Task 7 + 8-12；§2.3 About → Task 7；§2.4 五个子系统 → Task 8-12；§3.1 总图交互 → Task 6；§3.2 滚动机制 → Task 7（scrollToId / useActiveSection）；§3.3 HashRouter → Task 1；§4.2 数据模型 → Task 2；§4.3 shiki → Task 5；§4.4 文章路径文本 → Task 7；§4.5 样式 → Task 1/3；§4.6 构建 → Task 1/13；§6 测试 → Task 2（校验）+ Task 13（手动清单）；§7 边界 → Task 6（宽度）、Task 7（404）、Task 5（高亮降级）。
- **Type consistency**：`Tradeoff.gaveUp`（Task 2 定义）与 spec 的 `gave_up` 差异已统一为 `gaveUp`；`StateNode.badge: boolean`（Task 2/4/9 一致）；`scrollToId`、`useActiveSection`、`validateSubsystems`、`getHighlighter` 签名跨任务一致。
