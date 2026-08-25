import type { HeroGauge, GaugeMark } from '../content/types'

export interface GaugeTip {
  x: number
  y: number
  text: string
  title?: string
}

interface GaugeBarProps {
  gauge: HeroGauge
  width: number
  onHover: (tip: GaugeTip | null) => void
}

const X0 = 40
const MAIN_Y = 42
const BAR_H = 14
const INSET_Y = 104
const CAPTION_Y = 150
export const GAUGE_HEIGHT = 168

/**
 * 容量标尺（spec §4）：0→max 渐变（右端渐红，不画填充值）、reserve zone 着色、
 * marks 竖线 + label 上下交错、zones 阴影带、inset 放大区 + 对焦连线、mark/zone hover。
 * 负 at 的实际位置 = (max − reserve) + at（以有效窗口为基准）。
 */
export function GaugeBar({ gauge, width, onHover }: GaugeBarProps) {
  const x1 = width - X0
  const reserve = gauge.reserve ?? 0
  const px = (v: number) => X0 + (v / gauge.max) * (x1 - X0)
  const markPos = (m: GaugeMark) => (m.at > 0 ? m.at : gauge.max - reserve + m.at)
  const inset = gauge.inset
  const ipx = (v: number) =>
    inset ? X0 + ((v - inset.from) / (inset.to - inset.from)) * (x1 - X0) : 0
  const inInset = (v: number) => !!inset && v >= inset.from && v <= inset.to

  const sorted = [...gauge.marks].sort((a, b) => markPos(a) - markPos(b))
  // 相邻刻度 label 上下交错（主条与 inset 各自交错）
  const mainAlt = new Map<GaugeMark, boolean>()
  const insetAlt = new Map<GaugeMark, boolean>()
  let mi = 0
  let ii = 0
  for (const m of sorted) {
    const p = markPos(m)
    if (inInset(p)) insetAlt.set(m, ii++ % 2 === 0)
    else mainAlt.set(m, mi++ % 2 === 0)
  }

  const hot = (text: string, title: string, x: number, y: number) => ({
    onMouseEnter: () => onHover({ x, y, text, title }),
    onMouseLeave: () => onHover(null),
    onFocus: () => onHover({ x, y, text, title }),
    onBlur: () => onHover(null),
  })

  const renderMark = (m: GaugeMark, x: number, barY: number, up: boolean, withLabel: boolean, key: string) => (
    <g
      key={key}
      className="gauge-hot"
      tabIndex={0}
      role="img"
      aria-label={`${m.label}：${m.hover}`}
      {...hot(m.hover, m.label, x, barY)}
    >
      <line x1={x} y1={barY - 4} x2={x} y2={barY + BAR_H + 4} className="gauge-mark-line" />
      {withLabel && (
        <text
          x={x}
          y={up ? barY - 10 : barY + BAR_H + 18}
          textAnchor="middle"
          className="gauge-mark-label"
        >
          {m.label}
        </text>
      )}
    </g>
  )

  return (
    <svg
      viewBox={`0 0 ${width} ${GAUGE_HEIGHT}`}
      width={width}
      height={GAUGE_HEIGHT}
      className="gauge-bar"
      role="img"
      aria-label={`容量标尺：${gauge.caption}`}
    >
      <defs>
        <linearGradient id="gauge-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2e9e5b" />
          <stop offset="0.7" stopColor="#d97706" />
          <stop offset="1" stopColor="#c2432e" />
        </linearGradient>
        <linearGradient id="gauge-grad-inset" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d97706" />
          <stop offset="1" stopColor="#c2432e" />
        </linearGradient>
      </defs>

      {/* gauge 本体 hover（why.problem 的落点） */}
      {gauge.hover && (
        <rect
          x={X0 - 10}
          y={8}
          width={x1 - X0 + 20}
          height={GAUGE_HEIGHT - 24}
          fill="transparent"
          className="gauge-hot"
          tabIndex={0}
          role="img"
          aria-label={gauge.hover}
          {...hot(gauge.hover, '容量标尺', width / 2, MAIN_Y)}
        />
      )}

      {/* 主条：0→max 渐变，右端渐红表达"必然填满"（不画填充值，禁止编造） */}
      <rect x={X0} y={MAIN_Y} width={x1 - X0} height={BAR_H} rx={3} fill="url(#gauge-grad)" />

      {/* reserve zone：[max−reserve, max] 着色 */}
      {reserve > 0 && (
        <rect
          x={px(gauge.max - reserve)}
          y={MAIN_Y - 2}
          width={x1 - px(gauge.max - reserve)}
          height={BAR_H + 4}
          className="gauge-reserve"
        />
      )}

      {/* zones 阴影带 */}
      {gauge.zones?.map((z, i) => (
        <g
          key={i}
          className="gauge-hot"
          tabIndex={0}
          role="img"
          aria-label={`${z.label}：${z.hover}`}
          {...hot(z.hover, z.label, px((z.from + z.to) / 2), MAIN_Y)}
        >
          <rect
            x={px(z.from)}
            y={MAIN_Y - 5}
            width={px(z.to) - px(z.from)}
            height={BAR_H + 10}
            className={`gauge-zone${z.tone ? ` gauge-zone-${z.tone}` : ''}`}
          />
          {!inInset((z.from + z.to) / 2) && (
            <text x={px((z.from + z.to) / 2)} y={MAIN_Y - 12} textAnchor="middle" className="gauge-zone-label">
              {z.label}
            </text>
          )}
        </g>
      ))}

      {/* 有效窗口边界 */}
      {reserve > 0 && (
        <g>
          <line
            x1={px(gauge.max - reserve)}
            y1={MAIN_Y - 6}
            x2={px(gauge.max - reserve)}
            y2={MAIN_Y + BAR_H + 6}
            className="gauge-effective-line"
          />
          <text x={px(gauge.max - reserve)} y={MAIN_Y + BAR_H + 32} textAnchor="middle" className="gauge-axis-label">
            有效窗口
          </text>
        </g>
      )}

      {/* 主条 marks：落在 inset 区间内的只画线不画字（label 在 inset） */}
      {sorted.map((m, i) =>
        renderMark(m, px(markPos(m)), MAIN_Y, mainAlt.get(m) ?? true, !inInset(markPos(m)), `m${i}`),
      )}

      {/* 轴端字 */}
      <text x={X0} y={MAIN_Y + BAR_H + 32} textAnchor="middle" className="gauge-axis-label">0</text>
      <text x={x1} y={MAIN_Y + BAR_H + 32} textAnchor="middle" className="gauge-axis-label">
        {`${gauge.max / 1000}K ${gauge.unit}`}
      </text>

      {/* inset 放大区 + 对焦连线 */}
      {inset && (
        <g>
          <rect
            x={px(inset.from)}
            y={MAIN_Y - 3}
            width={px(inset.to) - px(inset.from)}
            height={BAR_H + 6}
            className="gauge-inset-range"
          />
          <line x1={px(inset.from)} y1={MAIN_Y + BAR_H + 3} x2={X0} y2={INSET_Y - 3} className="gauge-focus-line" />
          <line x1={px(inset.to)} y1={MAIN_Y + BAR_H + 3} x2={x1} y2={INSET_Y - 3} className="gauge-focus-line" />
          <rect x={X0} y={INSET_Y} width={x1 - X0} height={BAR_H} rx={3} fill="url(#gauge-grad-inset)" />
          <rect x={X0} y={INSET_Y} width={x1 - X0} height={BAR_H} rx={3} className="gauge-inset-frame" />
          {reserve > 0 && gauge.max - reserve >= inset.from && (
            <rect
              x={ipx(Math.max(gauge.max - reserve, inset.from))}
              y={INSET_Y - 2}
              width={x1 - ipx(Math.max(gauge.max - reserve, inset.from))}
              height={BAR_H + 4}
              className="gauge-reserve"
            />
          )}
          {gauge.zones?.map((z, i) => {
            const from = Math.max(z.from, inset.from)
            const to = Math.min(z.to, inset.to)
            if (from >= to) return null
            return (
              <g
                key={`iz${i}`}
                className="gauge-hot"
                tabIndex={0}
                role="img"
                aria-label={`${z.label}：${z.hover}`}
                {...hot(z.hover, z.label, ipx((from + to) / 2), INSET_Y)}
              >
                <rect
                  x={ipx(from)}
                  y={INSET_Y - 5}
                  width={ipx(to) - ipx(from)}
                  height={BAR_H + 10}
                  className={`gauge-zone${z.tone ? ` gauge-zone-${z.tone}` : ''}`}
                />
                <text x={ipx((from + to) / 2)} y={INSET_Y - 10} textAnchor="middle" className="gauge-zone-label">
                  {z.label}
                </text>
              </g>
            )
          })}
          {sorted
            .filter(m => inInset(markPos(m)))
            .map((m, i) =>
              renderMark(m, ipx(markPos(m)), INSET_Y, insetAlt.get(m) ?? true, true, `im${i}`),
            )}
          <text x={X0} y={INSET_Y + BAR_H + 18} textAnchor="start" className="gauge-axis-label">
            {`${inset.from / 1000}K–${inset.to / 1000}K 放大`}
          </text>
        </g>
      )}

      <text x={X0} y={CAPTION_Y} className="gauge-caption">
        {gauge.caption}
      </text>
    </svg>
  )
}
