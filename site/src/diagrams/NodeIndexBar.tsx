import type { HeroNode } from '../content/types'

interface NodeIndexBarProps {
  nodes: HeroNode[]
  /** 点击 chip：滚动到图上节点并闪烁 */
  onLocate: (id: string) => void
}

const KIND_MARK: Record<HeroNode['kind'], string> = {
  mechanism: '■',
  decision: '◇',
  stage: '▮',
  terminal: '●',
}

/** 节点索引条：chip 横排，点击 → 图上闪烁定位 */
export function NodeIndexBar({ nodes, onLocate }: NodeIndexBarProps) {
  return (
    <nav className="node-index-bar" aria-label="节点索引">
      {nodes.map(n => (
        <button
          key={n.id}
          type="button"
          className="node-chip"
          onClick={() => onLocate(n.id)}
        >
          <span className={`node-chip-mark mark-${n.kind}`} aria-hidden>
            {KIND_MARK[n.kind]}
          </span>
          {n.label}
        </button>
      ))}
    </nav>
  )
}
