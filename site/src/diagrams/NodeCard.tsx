interface NodeCardProps {
  title: string
  note?: string
  status: 'active' | 'pending'
  onClick?: () => void
}

export function NodeCard({ title, note, status, onClick }: NodeCardProps) {
  if (status === 'pending') {
    return (
      <div className="node-card pending" role="img" aria-label={note}>
        <span className="node-card-title">{title}</span>
      </div>
    )
  }
  return (
    <button type="button" className="node-card" onClick={onClick}>
      <span className="node-card-title">{title}</span>
      {note && <span className="node-card-note">{note}</span>}
    </button>
  )
}
