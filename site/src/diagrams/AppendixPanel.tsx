import type { Subsystem } from '../content/types'
import { CodeBlock } from './CodeBlock'
import { CodeChip } from './CodeChip'
import { TradeoffCard } from './TradeoffCard'

interface AppendixPanelProps {
  sub: Subsystem
  /** 「在图中定位」：滚动到 hero 图上节点并闪烁（仅 hero 页传入） */
  onLocate?: (nodeId: string) => void
}

/** 从 hover.source 字符串里提取出现的文件名（'toolResultStorage.ts:272-334, 769-909' → 'toolResultStorage.ts'） */
function sourceFiles(sub: Subsystem): string[] {
  const files = new Set<string>()
  for (const h of sub.how) if (h.code) files.add(h.code.file)
  for (const n of sub.hero?.nodes ?? []) {
    if (!n.hover.source) continue
    for (const m of n.hover.source.matchAll(/[\w-]+\.tsx?/g)) files.add(m[0])
  }
  if (sub.hero?.gauge) {
    for (const mk of sub.hero.gauge.marks)
      for (const m of mk.hover.matchAll(/[\w-]+\.tsx?/g)) files.add(m[0])
    for (const z of sub.hero.gauge.zones ?? [])
      for (const m of z.hover.matchAll(/[\w-]+\.tsx?/g)) files.add(m[0])
    if (sub.hero.gauge.hover)
      for (const m of sub.hero.gauge.hover.matchAll(/[\w-]+\.tsx?/g)) files.add(m[0])
  }
  return [...files]
}

/** 附录：<details> 三节（源码深读 / 设计权衡 / 延伸阅读），默认折叠 */
export function AppendixPanel({ sub, onLocate }: AppendixPanelProps) {
  const heroNodes = sub.hero?.nodes ?? []
  return (
    <div className="appendix-panel">
      <details className="appendix-section">
        <summary>A · 源码深读</summary>
        <div className="appendix-body">
          {sub.how.map(h => {
            const target = heroNodes.find(n => n.anchor === h.id)
            return (
              <section key={h.id} id={h.id} className="appendix-how">
                <h3>
                  {h.title}
                  {h.code && (
                    <>
                      {' '}
                      <CodeChip file={h.code.file} lines={h.code.lines} />
                    </>
                  )}
                </h3>
                {target && onLocate && (
                  <button
                    type="button"
                    className="locate-btn"
                    onClick={() => onLocate(target.id)}
                  >
                    在图中定位「{target.label}」
                  </button>
                )}
                <p>{h.explanation}</p>
                {h.code && <CodeBlock code={h.code} />}
              </section>
            )
          })}
        </div>
      </details>

      <details className="appendix-section">
        <summary>B · 设计权衡</summary>
        <div className="appendix-body">
          <p>{sub.why.problem}</p>
          <div className="tradeoff-list">
            {sub.why.tradeoffs.map(t => (
              <TradeoffCard key={t.choice} tradeoff={t} />
            ))}
          </div>
        </div>
      </details>

      <details className="appendix-section">
        <summary>C · 延伸阅读</summary>
        <div className="appendix-body">
          <p>
            完整拆解见仓库 <code>articles/{sub.articleRef.file}</code>
            （系列第 {sub.articleRef.index} 篇）。
          </p>
          <p>本篇涉及的源码文件：</p>
          <ul className="appendix-files">
            {sourceFiles(sub).map(f => (
              <li key={f}>
                <code>{f}</code>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </div>
  )
}
