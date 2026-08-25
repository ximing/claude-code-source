import type { ReactNode } from 'react'

interface LayerProps {
  title: string
  tone?: number
  children: ReactNode
}

export default function Layer({ title, tone, children }: LayerProps) {
  const className = tone ? `layer tone-${tone}` : 'layer'
  return (
    <section className={className}>
      <h3 className="layer-title">{title}</h3>
      {children}
    </section>
  )
}
