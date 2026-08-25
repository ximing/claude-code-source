import { useParams } from 'react-router-dom'
import { subsystems } from '../content/subsystems'
import type { Subsystem } from '../content/types'
import Diagram from '../diagrams/Diagram'
import { CodeBlock } from '../diagrams/CodeBlock'
import { CodeChip } from '../diagrams/CodeChip'
import { TradeoffCard } from '../diagrams/TradeoffCard'
import { scrollToId } from '../utils/scroll'
import { useActiveSection } from '../utils/useActiveSection'
import NotFoundPage from './NotFoundPage'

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
  return <SubsystemView sub={sub} />
}
