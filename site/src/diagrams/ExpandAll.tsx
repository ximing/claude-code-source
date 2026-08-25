import { useState } from 'react'
import type { Subsystem } from '../content/types'
import { CodeChip } from './CodeChip'

interface ExpandAllProps {
  sub: Subsystem
}

/**
 * 「展开全部」：全部节点 hover 内容 + 附录渲成一份长文（cmd-f / SEO / 打印救生索）。
 * 默认折叠，点开即整页可查找、可打印。
 */
export function ExpandAll({ sub }: ExpandAllProps) {
  const [open, setOpen] = useState(false)
  const hero = sub.hero

  return (
    <section className="expand-all" aria-label="全部内容长文模式">
      <button type="button" className="expand-all-btn" onClick={() => setOpen(o => !o)}>
        {open ? '收起全部' : '展开全部（可 Cmd-F 全文查找）'}
      </button>

      {open && (
        <div className="expand-all-body">
          <h2>{sub.title} · 全文</h2>
          <p>{sub.tagline}</p>
          <p>{sub.why.problem}</p>

          {hero?.gauge && (
            <section>
              <h3>容量标尺</h3>
              <p>{hero.gauge.caption}</p>
              {hero.gauge.hover && <p>{hero.gauge.hover}</p>}
              <ul>
                {hero.gauge.marks.map((m, i) => (
                  <li key={i}>
                    <strong>{m.label}</strong>：{m.hover}
                  </li>
                ))}
                {hero.gauge.zones?.map((z, i) => (
                  <li key={`z${i}`}>
                    <strong>{z.label}</strong>：{z.hover}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {hero && (
            <section>
              <h3>全部节点</h3>
              {hero.nodes.map(n => (
                <article key={n.id} className="expand-all-node">
                  <h4>
                    {n.label}
                    {n.badge ? `（${n.badge}）` : ''}
                  </h4>
                  <p>{n.hover.what}</p>
                  {n.hover.why && <p>为什么：{n.hover.why}</p>}
                  {n.hover.tradeoff && <p>权衡：{n.hover.tradeoff}</p>}
                  {n.hover.numbers && n.hover.numbers.length > 0 && (
                    <ul>
                      {n.hover.numbers.map((num, i) => (
                        <li key={i}>{num}</li>
                      ))}
                    </ul>
                  )}
                  {n.hover.source && (
                    <p>
                      <code>{n.hover.source}</code>
                    </p>
                  )}
                </article>
              ))}
              <h3>全部边</h3>
              <ul>
                {hero.edges.map((e, i) => (
                  <li key={i}>
                    {e.from} → {e.to}
                    {e.label ? `（${e.label}）` : ''}
                    {e.hover ? `：${e.hover}` : ''}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h3>源码深读</h3>
            {sub.how.map(h => (
              <article key={h.id}>
                <h4>
                  {h.title}
                  {h.code && (
                    <>
                      {' '}
                      <CodeChip file={h.code.file} lines={h.code.lines} />
                    </>
                  )}
                </h4>
                <p>{h.explanation}</p>
                {h.code && (
                  <pre>
                    <code>{h.code.snippet}</code>
                  </pre>
                )}
              </article>
            ))}
          </section>

          <section>
            <h3>设计权衡</h3>
            <ul>
              {sub.why.tradeoffs.map(t => (
                <li key={t.choice}>
                  选择「{t.choice}」，放弃「{t.gaveUp}」：{t.reason}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3>延伸阅读</h3>
            <p>
              完整拆解见仓库 <code>articles/{sub.articleRef.file}</code>
              （系列第 {sub.articleRef.index} 篇）。
            </p>
          </section>
        </div>
      )}
    </section>
  )
}
