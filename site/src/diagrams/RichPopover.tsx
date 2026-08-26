import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { HeroHover } from '../content/types'

interface RichPopoverProps {
  hover: HeroHover
  title?: string
  /** 锚点坐标（viewport px；组件 portal 到 body 并用 fixed 定位，脱离一切 overflow 容器） */
  x: number
  y: number
}

/**
 * 富文本分区浮层：what/why/tradeoff/numbers/source 分区，max-width 360px。
 * portal 到 document.body + position: fixed——图容器有 overflow-x: auto，
 * 渲染在容器内的 absolute 浮层会被裁掉超出的部分；portal 后视口钳制才有意义。
 */
export function RichPopover({ hover, title, x, y }: RichPopoverProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [adjust, setAdjust] = useState({ dx: 0, flip: false })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    let dx = 0
    if (rect.left < 8) dx = 8 - rect.left
    else if (rect.right > window.innerWidth - 8) dx = window.innerWidth - 8 - rect.right
    setAdjust({ dx, flip: rect.top < 8 })
  }, [x, y, hover])

  return createPortal(
    <div
      ref={ref}
      className="rich-popover"
      role="tooltip"
      style={{
        left: x + adjust.dx,
        top: y,
        transform: adjust.flip
          ? 'translate(-50%, 12px)'
          : 'translate(-50%, calc(-100% - 10px))',
      }}
    >
      {title && <div className="rich-popover-title">{title}</div>}
      <div className="rich-popover-section">
        <span className="rich-popover-label">是什么</span>
        <span>{hover.what}</span>
      </div>
      {hover.why && (
        <div className="rich-popover-section">
          <span className="rich-popover-label">为什么</span>
          <span>{hover.why}</span>
        </div>
      )}
      {hover.tradeoff && (
        <div className="rich-popover-section">
          <span className="rich-popover-label">权衡</span>
          <span>{hover.tradeoff}</span>
        </div>
      )}
      {hover.numbers && hover.numbers.length > 0 && (
        <div className="rich-popover-section">
          <span className="rich-popover-label">数字</span>
          <ul className="rich-popover-numbers">
            {hover.numbers.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}
      {hover.source && <code className="rich-popover-source">{hover.source}</code>}
    </div>,
    document.body,
  )
}
