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

/* --- heroFlow：每页一张大图（spec: docs/superpowers/designs/2026-08-26-visual-redesign-final.md §3） --- */

export interface HeroHover {
  what: string              // 这是什么/触发条件，≤60字，必填（tip 必填纪律）
  why?: string              // 为什么，≤60字
  tradeoff?: string         // 「得到 ⇄ 代价」，≤60字
  numbers?: string[]        // 关键数字/阈值，每条 ≤80字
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
  hover: string             // ≤160字，含 source 时用 '…（file.ts:1-2）' 后缀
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
  hover?: string            // gauge 本体 hover（why.problem 的落点）
}
export interface HeroFlowSpec {
  kind: 'heroFlow'
  gauge?: HeroGauge
  lanes: HeroLane[]
  nodes: HeroNode[]
  edges: HeroEdge[]
}

export type DiagramSpec =
  | { kind: 'flow'; steps: FlowStep[] }
  | { kind: 'pipeline'; stages: PipelineStage[] }
  | { kind: 'layered'; layers: DiagramLayer[] }
  | { kind: 'stateMachine'; states: StateNode[]; transitions: Transition[] }
  | HeroFlowSpec
export interface Subsystem {
  id: string
  title: string
  tagline: string           // 根问题式一句话，≤35字，必填
  summary: string
  articleRef: { index: number; file: string }
  why: { problem: string; tradeoffs: Tradeoff[] }
  what: DiagramSpec
  how: HowSection[]
  hero?: HeroFlowSpec       // 迁移期可选：无 hero 的页走旧 what/why/how 渲染路径
}
