import type { DiagramSpec } from '../content/types'
import { NodeCard } from './NodeCard'
import { scrollToId } from '../utils/scroll'

export default function StateMachineDiagram({
  spec,
}: {
  spec: Extract<DiagramSpec, { kind: 'stateMachine' }>
}) {
  const W = Math.max(...spec.states.map(s => s.x)) + 180
  const H = Math.max(...spec.states.map(s => s.y)) + 80
  const byId = new Map(spec.states.map(s => [s.id, s]))
  return (
    <div className="sm-diagram" style={{ width: W, height: H }}>
      <svg className="sm-edges" width={W} height={H}>
        <defs>
          <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="currentColor" />
          </marker>
        </defs>
        {spec.transitions.map((t, i) => {
          const a = byId.get(t.from)!,
            b = byId.get(t.to)!
          return (
            <line
              key={i}
              x1={a.x + 80}
              y1={a.y + 30}
              x2={b.x + 80}
              y2={b.y + 30}
              markerEnd="url(#arrow)"
            />
          )
        })}
      </svg>
      {spec.states.map(s => (
        <div
          key={s.id}
          className={s.badge ? 'sm-node badge' : 'sm-node'}
          style={{ left: s.x, top: s.y }}
        >
          <NodeCard
            title={s.title}
            note={s.note}
            status="active"
            onClick={s.anchor ? () => scrollToId(s.anchor!) : undefined}
          />
        </div>
      ))}
    </div>
  )
}
