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
