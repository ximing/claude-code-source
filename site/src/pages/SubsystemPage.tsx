import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { subsystems } from '../content/subsystems'
import type { Subsystem } from '../content/types'
import Diagram from '../diagrams/Diagram'
import HeroFlowDiagram, { locateHeroNode } from '../diagrams/HeroFlowDiagram'
import { NodeIndexBar } from '../diagrams/NodeIndexBar'
import { AppendixPanel } from '../diagrams/AppendixPanel'
import { ExpandAll } from '../diagrams/ExpandAll'
import { CodeBlock } from '../diagrams/CodeBlock'
import { CodeChip } from '../diagrams/CodeChip'
import { TradeoffCard } from '../diagrams/TradeoffCard'
import { scrollToId } from '../utils/scroll'
import { useActiveSection } from '../utils/useActiveSection'
import NotFoundPage from './NotFoundPage'

const GUIDE_KEY = 'hero-guide-seen'

/** 新骨架（spec §2）：面包屑+H1+tagline → Hero 图 → 图例 → 索引条 → 附录 + 展开全部 */
function HeroSubsystemView({ sub }: { sub: Subsystem }) {
  const hero = sub.hero!
  const [flashId, setFlashId] = useState<string | null>(null)
  const flashTimer = useRef<number | undefined>(undefined)
  const [showGuide, setShowGuide] = useState(false)

  useEffect(() => {
    try {
      if (!localStorage.getItem(GUIDE_KEY)) setShowGuide(true)
    } catch {
      /* 无痕模式等场景下 localStorage 不可用，不引导 */
    }
  }, [])

  const dismissGuide = () => {
    try {
      localStorage.setItem(GUIDE_KEY, '1')
    } catch {
      /* 同上 */
    }
    setShowGuide(false)
  }

  const locate = (id: string) => {
    locateHeroNode(id)
    setFlashId(id)
    window.clearTimeout(flashTimer.current)
    flashTimer.current = window.setTimeout(() => setFlashId(null), 1400)
  }

  return (
    <main className="page subsystem-hero-page">
      <nav className="breadcrumb" aria-label="面包屑">
        <Link to="/">总览</Link>
        {' / '}
        {sub.title}
      </nav>
      <h1>{sub.title}</h1>
      <p className="subsystem-tagline">{sub.tagline}</p>

      {showGuide && (
        <div className="hero-guide-tip" role="note">
          <span>悬停看原因 · 点击看实现</span>
          <button type="button" onClick={dismissGuide}>
            知道了
          </button>
        </div>
      )}

      <HeroFlowDiagram spec={hero} flashId={flashId} />

      <div className="hero-legend" aria-label="图例">
        <span>■ 机制</span>
        <span>◇ 决策</span>
        <span>─ 主干</span>
        <span>┄ 回退</span>
        <span>● 损失</span>
        <span>hover 看原因</span>
      </div>

      <NodeIndexBar nodes={hero.nodes} onLocate={locate} />
      <AppendixPanel sub={sub} onLocate={locate} />
      <ExpandAll sub={sub} />
    </main>
  )
}

/** 旧渲染路径（迁移期：无 hero 的页保持不动） */
function SubsystemView({ sub }: { sub: Subsystem }) {
  const outline = [
    { id: 'why', label: '为什么（Why）' },
    { id: 'what', label: '是什么（What）' },
    ...sub.how.map(h => ({ id: h.id, label: h.title })),
    { id: 'more', label: '延伸阅读' },
  ]
  const active = useActiveSection(outline.map(o => o.id))

  return (
    <main className="page subsystem-page">
      <nav className="outline" aria-label="页面大纲">
        {outline.map(o => (
          <button
            key={o.id}
            type="button"
            className={active === o.id ? 'outline-item active' : 'outline-item'}
            onClick={() => scrollToId(o.id)}
          >
            {o.label}
          </button>
        ))}
      </nav>

      <article className="subsystem-content">
        <h1>{sub.title}</h1>
        <p className="subsystem-summary">{sub.summary}</p>

        <section id="why">
          <h2>为什么（Why）</h2>
          <p>{sub.why.problem}</p>
          <div className="tradeoff-list">
            {sub.why.tradeoffs.map(t => (
              <TradeoffCard key={t.choice} tradeoff={t} />
            ))}
          </div>
        </section>

        <section id="what">
          <h2>是什么（What）</h2>
          <Diagram spec={sub.what} />
        </section>

        <section id="how">
          <h2>怎么实现（How）</h2>
          {sub.how.map(h => (
            <section key={h.id} id={h.id}>
              <h3>
                {h.title}
                {h.code && (
                  <>
                    {' '}
                    <CodeChip file={h.code.file} lines={h.code.lines} />
                  </>
                )}
              </h3>
              <p>{h.explanation}</p>
              {h.code && <CodeBlock code={h.code} />}
            </section>
          ))}
        </section>

        <section id="more">
          <h2>延伸阅读</h2>
          <p>
            完整拆解见仓库 <code>articles/{sub.articleRef.file}</code>
            （系列第 {sub.articleRef.index} 篇）。
          </p>
        </section>
      </article>
    </main>
  )
}

export default function SubsystemPage() {
  const { id } = useParams()
  const sub = subsystems.find(s => s.id === id)
  if (!sub) return <NotFoundPage />
  return sub.hero ? <HeroSubsystemView sub={sub} /> : <SubsystemView sub={sub} />
}
