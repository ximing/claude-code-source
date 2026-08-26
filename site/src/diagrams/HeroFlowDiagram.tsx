import { useEffect, useRef, useState } from 'react'
import type { HeroFlowSpec, HeroNode, HeroHover } from '../content/types'
import { GaugeBar, GAUGE_HEIGHT } from './GaugeBar'
import { RichPopover } from './RichPopover'
import { MiniBars } from './MiniBars'
import { LossDots } from './LossDots'
import { scrollToId } from '../utils/scroll'

interface HeroFlowDiagramProps {
  spec: HeroFlowSpec
  /** 外部（节点索引条 / 附录定位）要求闪烁的节点 id */
  flashId?: string | null
}

const LANE_W = 200
const X_PAD = 30
const LANE_HEADER_H = 34
const ROW_H = 100
const BOTTOM_PAD = 40

export const heroNodeDomId = (id: string) => `heronode-${id}`

interface Tip {
  x: number
  y: number
  hover: HeroHover
  title?: string
}

interface Geom {
  cx: number
  cy: number
  w: number
  h: number
}

function flashElement(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  el.classList.add('flash-target')
  window.setTimeout(() => el.classList.remove('flash-target'), 1200)
}

/** 点击节点：滚到附录对应小节并闪烁（tap 第二次的行为；目标在折叠 details 里时先展开） */
export function jumpToAnchor(anchor: string) {
  const el = document.getElementById(anchor)
  const details = el?.closest('details')
  if (details) details.open = true
  scrollToId(anchor)
  flashElement(anchor)
}

/** 索引条 / 附录「在图中定位」：滚到图上节点并闪烁 */
export function locateHeroNode(id: string) {
  scrollToId(heroNodeDomId(id))
  flashElement(heroNodeDomId(id))
}

export default function HeroFlowDiagram({ spec, flashId }: HeroFlowDiagramProps) {
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [pinnedId, setPinnedId] = useState<string | null>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const flowRef = useRef<HTMLDivElement>(null)

  // SVG 坐标（viewBox 与像素 1:1）→ viewport 坐标，供 portal 出去的 RichPopover 使用
  const toViewport = (x: number, y: number) => {
    const r = flowRef.current?.getBoundingClientRect()
    return r ? { x: r.left + x, y: r.top + y } : { x, y }
  }

  // fixed 浮层不随锚点移动：任何滚动（含图容器自身横滚）/缩放时关掉它
  useEffect(() => {
    const dismiss = () => {
      setTip(null)
      setPinnedId(null)
    }
    window.addEventListener('scroll', dismiss, { capture: true, passive: true })
    window.addEventListener('resize', dismiss, { passive: true })
    return () => {
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('resize', dismiss)
    }
  }, [])

  const laneIndex = new Map(spec.lanes.map((l, i) => [l.id, i]))
  const nodeById = new Map(spec.nodes.map(n => [n.id, n]))
  const nodesByLane = spec.lanes.map(l => spec.nodes.filter(n => n.lane === l.id))
  const maxCount = Math.max(...nodesByLane.map(a => a.length), 1)
  const width = Math.max(960, X_PAD * 2 + spec.lanes.length * LANE_W)
  const gaugeH = spec.gauge ? GAUGE_HEIGHT + 8 : 0
  const laneTop = gaugeH + LANE_HEADER_H
  const laneH = maxCount * ROW_H
  const height = laneTop + laneH + BOTTOM_PAD

  const laneX = (i: number) => X_PAD + i * LANE_W

  const geom = new Map<string, Geom>()
  nodesByLane.forEach((laneNodes, i) => {
    laneNodes.forEach((n, j) => {
      const cx = laneX(i) + LANE_W / 2
      // 列内纵向均分
      const cy = laneTop + ((j + 0.5) / laneNodes.length) * laneH
      let w = 156
      let h = 44
      if (n.kind === 'decision') {
        // 菱形 label 超过 6 字时加宽而非溢出
        w = 116 + Math.max(0, n.label.length - 6) * 13
        h = 58
      } else if (n.kind === 'terminal') {
        w = 108
        h = 36
      } else if (n.kind === 'mechanism' && n.bars) {
        h = 62
      }
      geom.set(n.id, { cx, cy, w, h })
    })
  })

  // 级联高亮：hover 节点 → 相邻边/对端提亮，其余 dim 至 40%
  const focusId = hoverId ?? pinnedId
  const activeEdges = new Set<number>()
  const activeNodes = new Set<string>()
  if (focusId) {
    activeNodes.add(focusId)
    spec.edges.forEach((e, i) => {
      if (e.from === focusId || e.to === focusId) {
        activeEdges.add(i)
        activeNodes.add(e.from)
        activeNodes.add(e.to)
      }
    })
  }

  const showTip = (n: HeroNode) => {
    const g = geom.get(n.id)!
    const v = toViewport(g.cx, g.cy - g.h / 2)
    setTip({ x: v.x, y: v.y, hover: n.hover, title: n.label })
  }
  const onNodeEnter = (n: HeroNode) => {
    setHoverId(n.id)
    if (!pinnedId) showTip(n)
  }
  const onNodeLeave = () => {
    setHoverId(null)
    if (!pinnedId) setTip(null)
  }
  const onNodeClick = (n: HeroNode) => {
    if (pinnedId === n.id) {
      // tap 第二次：跳附录对应节
      setPinnedId(null)
      setTip(null)
      if (n.anchor) jumpToAnchor(n.anchor)
    } else {
      setPinnedId(n.id)
      showTip(n)
    }
  }

  const edgePath = (from: string, to: string, tone: string) => {
    const s = geom.get(from)!
    const t = geom.get(to)!
    const sn = nodeById.get(from)!
    const tn = nodeById.get(to)!
    const sc = laneIndex.get(sn.lane)!
    const tc = laneIndex.get(tn.lane)!
    if (sc === tc) {
      if (t.cy > s.cy) {
        // lane 内前向：垂直直连
        return {
          d: `M ${s.cx} ${s.cy + s.h / 2} L ${t.cx} ${t.cy - t.h / 2}`,
          lx: s.cx + 10,
          ly: (s.cy + t.cy) / 2,
        }
      }
      // lane 内回退：左侧沟槽绕行
      const gx = laneX(sc) + 8
      return {
        d: `M ${s.cx - s.w / 2} ${s.cy} L ${gx} ${s.cy} L ${gx} ${t.cy} L ${t.cx - t.w / 2} ${t.cy}`,
        lx: gx - 6,
        ly: (s.cy + t.cy) / 2,
      }
    }
    // lane 间：正交折线（出右/左边缘 → 中段竖线 → 进对侧边缘）
    const forward = sc < tc
    const sx = forward ? s.cx + s.w / 2 : s.cx - s.w / 2
    const tx = forward ? t.cx - t.w / 2 : t.cx + t.w / 2
    const midX = (sx + tx) / 2 + (tone === 'fallback' ? 18 : 0)
    return {
      d: `M ${sx} ${s.cy} L ${midX} ${s.cy} L ${midX} ${t.cy} L ${tx} ${t.cy}`,
      lx: midX,
      ly: (s.cy + t.cy) / 2 - 6,
    }
  }

  const renderNode = (n: HeroNode) => {
    const g = geom.get(n.id)!
    const dim = focusId && !activeNodes.has(n.id)
    const cls = [
      'hf-node',
      `hf-${n.kind}`,
      dim ? 'hf-dim' : '',
      flashId === n.id ? 'hf-flash' : '',
    ]
      .filter(Boolean)
      .join(' ')
    const top = g.cy - g.h / 2
    return (
      <g
        key={n.id}
        id={heroNodeDomId(n.id)}
        className={cls}
        tabIndex={0}
        role="button"
        aria-label={`${n.label}：${n.hover.what}`}
        onMouseEnter={() => onNodeEnter(n)}
        onMouseLeave={onNodeLeave}
        onFocus={() => onNodeEnter(n)}
        onBlur={onNodeLeave}
        onClick={() => onNodeClick(n)}
      >
        {n.kind === 'decision' ? (
          <polygon
            className="hf-shape"
            points={`${g.cx},${top} ${g.cx + g.w / 2},${g.cy} ${g.cx},${g.cy + g.h / 2} ${g.cx - g.w / 2},${g.cy}`}
          />
        ) : (
          <rect
            className="hf-shape"
            x={g.cx - g.w / 2}
            y={top}
            width={g.w}
            height={g.h}
            rx={n.kind === 'terminal' ? g.h / 2 : 8}
          />
        )}
        {n.kind === 'stage' && (
          <rect x={g.cx - g.w / 2} y={top} width={4} height={g.h} className="hf-stage-bar" />
        )}
        <text x={g.cx} y={n.kind === 'mechanism' && (n.bars || n.loss !== undefined) ? top + 17 : g.cy + 4} textAnchor="middle" className="hf-label">
          {n.label}
        </text>
        {n.badge && (
          <text x={g.cx + g.w / 2 - 6} y={top + 13} textAnchor="end" className="hf-badge">
            {n.badge}
          </text>
        )}
        {n.kind === 'mechanism' && (n.bars || n.loss !== undefined) && (
          <foreignObject x={g.cx - g.w / 2 + 8} y={top + 24} width={g.w - 16} height={34}>
            <div className="hf-node-extra">
              {n.bars && <MiniBars before={n.bars.before} after={n.bars.after} />}
              {n.loss !== undefined && <LossDots loss={n.loss} />}
            </div>
          </foreignObject>
        )}
      </g>
    )
  }

  return (
    <div className="hero-flow-scroll">
      <div className="hero-flow" ref={flowRef} style={{ width, height }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          role="img"
          aria-label={`${spec.lanes.length} 条泳道、${spec.nodes.length} 个节点的机制大图`}
        >
          <defs>
            <marker
              id="hf-arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" className="hf-arrow-head" />
            </marker>
          </defs>

          {spec.gauge && (
            <GaugeBar
              gauge={spec.gauge}
              width={width}
              onHover={t => {
                if (!t) return setTip(null)
                const v = toViewport(t.x, t.y)
                setTip({ x: v.x, y: v.y, hover: { what: t.text }, title: t.title })
              }}
            />
          )}

          {/* 泳道底色与标题 */}
          {spec.lanes.map((l, i) => (
            <g key={l.id}>
              <rect
                x={laneX(i) + 4}
                y={laneTop - 8}
                width={LANE_W - 8}
                height={laneH + 16}
                rx={10}
                className={l.muted ? 'hf-lane-band hf-muted-band' : 'hf-lane-band'}
              />
              <text x={laneX(i) + LANE_W / 2} y={laneTop - 16} textAnchor="middle" className="hf-lane-title">
                {l.title}
              </text>
            </g>
          ))}

          {/* 边 */}
          {spec.edges.map((e, i) => {
            const { d, lx, ly } = edgePath(e.from, e.to, e.tone ?? 'main')
            const dim = focusId && !activeEdges.has(i)
            return (
              <g key={i} className={dim ? 'hf-dim' : undefined}>
                <path
                  d={d}
                  className={`hf-edge hf-edge-${e.tone ?? 'main'}`}
                  markerEnd="url(#hf-arrow)"
                />
                {e.hover ? (
                  <g
                    className="gauge-hot"
                    tabIndex={0}
                    role="img"
                    aria-label={e.hover}
                    onMouseEnter={() => {
                      const v = toViewport(lx, ly)
                      setTip({ x: v.x, y: v.y, hover: { what: e.hover! } })
                    }}
                    onMouseLeave={() => !pinnedId && setTip(null)}
                    onFocus={() => {
                      const v = toViewport(lx, ly)
                      setTip({ x: v.x, y: v.y, hover: { what: e.hover! } })
                    }}
                    onBlur={() => !pinnedId && setTip(null)}
                  >
                    <circle cx={lx} cy={ly + 4} r={12} fill="transparent" />
                    {e.label && (
                      <text x={lx} y={ly} textAnchor="middle" className="hf-edge-label hf-edge-label-hot">
                        {e.label}
                      </text>
                    )}
                  </g>
                ) : (
                  e.label && (
                    <text x={lx} y={ly} textAnchor="middle" className="hf-edge-label">
                      {e.label}
                    </text>
                  )
                )}
              </g>
            )
          })}

          {spec.nodes.map(renderNode)}
        </svg>

        {tip && <RichPopover hover={tip.hover} title={tip.title} x={tip.x} y={tip.y} />}

        {/* Popover 内容同步渲染 visually-hidden 文本（屏幕阅读器 + cmd-f 可达） */}
        <div className="visually-hidden">
          {spec.nodes.map(n => (
            <p key={n.id}>
              {`${n.label}：${n.hover.what}`}
              {n.hover.why ? `为什么：${n.hover.why}` : ''}
              {n.hover.tradeoff ? `权衡：${n.hover.tradeoff}` : ''}
              {n.hover.numbers?.length ? `数字：${n.hover.numbers.join('；')}` : ''}
              {n.hover.source ? `出处：${n.hover.source}` : ''}
            </p>
          ))}
          {spec.edges.filter(e => e.hover).map((e, i) => (
            <p key={`e${i}`}>{`${nodeById.get(e.from)?.label} → ${nodeById.get(e.to)?.label}：${e.hover}`}</p>
          ))}
          {spec.gauge?.marks.map((m, i) => (
            <p key={`gm${i}`}>{`${m.label}：${m.hover}`}</p>
          ))}
          {spec.gauge?.zones?.map((z, i) => (
            <p key={`gz${i}`}>{`${z.label}：${z.hover}`}</p>
          ))}
          {spec.gauge?.hover && <p>{spec.gauge.hover}</p>}
        </div>
      </div>
    </div>
  )
}
