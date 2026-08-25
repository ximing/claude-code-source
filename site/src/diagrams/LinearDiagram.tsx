import type { DiagramSpec } from '../content/types'
import { NodeCard } from './NodeCard'
import { Tooltip } from './Tooltip'
import { scrollToId } from '../utils/scroll'

type LinearSpec = Extract<DiagramSpec, { kind: 'flow' | 'pipeline' }>

export default function LinearDiagram({ spec }: { spec: LinearSpec }) {
  if (spec.kind === 'flow') {
    return (
      <ol className="flow">
        {spec.steps.map((step, i) => {
          const card = (
            <NodeCard
              title={step.title}
              status="active"
              onClick={step.anchor ? () => scrollToId(step.anchor!) : undefined}
            />
          )
          return (
            <li key={step.id ?? i}>
              {step.note ? <Tooltip text={step.note}>{card}</Tooltip> : card}
            </li>
          )
        })}
      </ol>
    )
  }

  return (
    <div className="pipeline">
      {spec.stages.map((stage, i) => (
        <div key={stage.id ?? i} className="stage">
          <div className="stage-row">
            <NodeCard
              title={stage.title}
              note={stage.note}
              status="active"
              onClick={stage.anchor ? () => scrollToId(stage.anchor!) : undefined}
            />
            {stage.side && (
              <div className="side">
                <NodeCard
                  title={stage.side.title}
                  note={stage.side.note}
                  status="active"
                  onClick={
                    stage.side.anchor ? () => scrollToId(stage.side!.anchor!) : undefined
                  }
                />
                <span className="side-label">旁路</span>
              </div>
            )}
          </div>
          {stage.branches && stage.branches.length > 0 && (
            <div className="fork">
              {stage.branches.map((branch, j) => (
                <div key={j} className="fork-item">
                  <NodeCard
                    title={branch.title}
                    note={branch.note}
                    status="active"
                    onClick={branch.anchor ? () => scrollToId(branch.anchor!) : undefined}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
