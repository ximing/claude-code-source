import type { DiagramSpec } from '../content/types'
import Layer from './Layer'
import { NodeCard } from './NodeCard'
import { scrollToId } from '../utils/scroll'

export default function LayeredDiagram({
  spec,
}: {
  spec: Extract<DiagramSpec, { kind: 'layered' }>
}) {
  return (
    <div className="layered">
      {spec.layers.map((layer, i) => (
        <Layer key={i} title={layer.title} tone={(i % 7) + 1}>
          <div className="layer-nodes">
            {layer.nodes.map((node, j) => (
              <NodeCard
                key={j}
                title={node.title}
                note={node.note}
                status="active"
                onClick={node.anchor ? () => scrollToId(node.anchor!) : undefined}
              />
            ))}
          </div>
        </Layer>
      ))}
    </div>
  )
}
