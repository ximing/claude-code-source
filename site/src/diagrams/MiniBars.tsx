import type { BarSeg } from '../content/types'

interface MiniBarsProps {
  before: BarSeg[]
  after: BarSeg[]
}

function Bar({ segs }: { segs: BarSeg[] }) {
  const total = segs.reduce((s, seg) => s + seg.size, 0)
  return (
    <span className="mini-bar">
      {segs.map((seg, i) => (
        <span
          key={i}
          className={`mini-bar-seg seg-${seg.kind}`}
          style={{ width: `${(seg.size / total) * 100}%` }}
        >
          {seg.label}
        </span>
      ))}
    </span>
  )
}

/** before→after 四色段迷你条（keep/drop/stub/summary），把"丢什么留什么"无文字画出 */
export function MiniBars({ before, after }: MiniBarsProps) {
  return (
    <span className="mini-bars">
      <Bar segs={before} />
      <span className="mini-bars-arrow" aria-hidden>
        →
      </span>
      <Bar segs={after} />
    </span>
  )
}
