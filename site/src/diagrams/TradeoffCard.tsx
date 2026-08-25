import type { Tradeoff } from '../content/types'

interface TradeoffCardProps {
  tradeoff: Tradeoff
}

export function TradeoffCard({ tradeoff }: TradeoffCardProps) {
  return (
    <div className="tradeoff-card">
      <div className="tradeoff-row">
        <span className="tradeoff-label">选择</span>
        <span className="tradeoff-value">{tradeoff.choice}</span>
      </div>
      <div className="tradeoff-row">
        <span className="tradeoff-label">放弃</span>
        <span className="tradeoff-value">{tradeoff.gaveUp}</span>
      </div>
      <div className="tradeoff-row">
        <span className="tradeoff-label">理由</span>
        <span className="tradeoff-value">{tradeoff.reason}</span>
      </div>
    </div>
  )
}
