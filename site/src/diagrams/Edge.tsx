interface EdgeProps {
  x1: number
  y1: number
  x2: number
  y2: number
  dashed?: boolean
  label?: string
}

export function Edge({ x1, y1, x2, y2, dashed, label }: EdgeProps) {
  return (
    <g className="edge">
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        className="edge-line"
        strokeDasharray={dashed ? '5 4' : undefined}
        markerEnd="url(#edge-arrow)"
      />
      {label && (
        <text className="edge-label" x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 4} textAnchor="middle">
          {label}
        </text>
      )}
    </g>
  )
}
