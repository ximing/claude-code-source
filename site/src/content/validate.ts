import fs from 'node:fs'
import path from 'node:path'
import type { Subsystem, DiagramSpec } from './types'

function collectAnchors(spec: DiagramSpec): string[] {
  const out: string[] = []
  const push = (a?: string) => { if (a) out.push(a) }
  switch (spec.kind) {
    case 'flow': spec.steps.forEach(s => push(s.anchor)); break
    case 'pipeline':
      spec.stages.forEach(s => {
        push(s.anchor)
        s.branches?.forEach(b => push(b.anchor))
        if (s.side) push(s.side.anchor)
      })
      break
    case 'layered': spec.layers.forEach(l => l.nodes.forEach(n => push(n.anchor))); break
    case 'stateMachine': spec.states.forEach(s => push(s.anchor)); break
  }
  return out
}

function validateTransitions(s: Subsystem): string[] {
  if (s.what.kind !== 'stateMachine') return []
  const ids = new Set(s.what.states.map(n => n.id))
  return s.what.transitions.flatMap(t => [
    ...(!ids.has(t.from) ? [`${s.id}: transition.from "${t.from}" 不在 states 中`] : []),
    ...(!ids.has(t.to) ? [`${s.id}: transition.to "${t.to}" 不在 states 中`] : []),
  ])
}

export function validateSubsystems(subs: Subsystem[], articlesDir: string): string[] {
  const errors: string[] = []
  const ids = new Set<string>()
  for (const s of subs) {
    if (ids.has(s.id)) errors.push(`${s.id}: id 重复`)
    ids.add(s.id)
    if (!s.title || !s.summary) errors.push(`${s.id}: 缺 title/summary`)
    if (!fs.existsSync(path.join(articlesDir, s.articleRef.file)))
      errors.push(`${s.id}: articleRef ${s.articleRef.file} 在 articles/ 不存在`)
    if (!s.why.problem || s.why.tradeoffs.length === 0)
      errors.push(`${s.id}: why 不完整`)
    const howIds = new Set(s.how.map(h => h.id))
    if (howIds.size !== s.how.length) errors.push(`${s.id}: how[].id 重复`)
    errors.push(...validateTransitions(s))
    for (const a of collectAnchors(s.what))
      if (!howIds.has(a)) errors.push(`${s.id}: 图 anchor "${a}" 无对应 HowSection`)
    for (const h of s.how) {
      if (!h.title || !h.explanation) errors.push(`${s.id}/${h.id}: 缺 title/explanation`)
      if (!h.code) continue
      if (h.code.lines[0] > h.code.lines[1])
        errors.push(`${s.id}/${h.id}: code.lines 区间非法`)
      if (h.code.context && !h.code.context.includes(h.code.snippet))
        errors.push(`${s.id}/${h.id}: context 未包含 snippet 全文`)
      if (!fs.existsSync(path.resolve(articlesDir, '..', h.code.file)))
        errors.push(`${s.id}/${h.id}: code.file ${h.code.file} 不存在`)
    }
  }
  return errors
}
