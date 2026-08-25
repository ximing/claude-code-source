import type { DiagramSpec } from '../content/types'
import LinearDiagram from './LinearDiagram'
import LayeredDiagram from './LayeredDiagram'
import StateMachineDiagram from './StateMachineDiagram'
import HeroFlowDiagram from './HeroFlowDiagram'

export default function Diagram({ spec }: { spec: DiagramSpec }) {
  switch (spec.kind) {
    case 'flow':
    case 'pipeline':
      return <LinearDiagram spec={spec} />
    case 'layered':
      return <LayeredDiagram spec={spec} />
    case 'stateMachine':
      return <StateMachineDiagram spec={spec} />
    case 'heroFlow':
      return <HeroFlowDiagram spec={spec} />
  }
}
