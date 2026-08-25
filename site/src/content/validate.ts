import fs from 'node:fs'
import path from 'node:path'
import type { Subsystem, DiagramSpec, HeroFlowSpec, HeroGauge } from './types'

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
    case 'heroFlow': spec.nodes.forEach(n => push(n.anchor)); break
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

/* --- heroFlow 校验（spec §5） ---
   文字预算单位是字符数（CJK 算 1）。
   注：numbers 每条 ≤80、gauge mark/zone hover ≤160 是按 spec §6 定稿数据校准的上限
   （§5 草稿写的 30/120 装不下 §6 已核对文本，按"§6 数据为最终权威"取宽）。 */
function validateHeroFlow(id: string, spec: HeroFlowSpec, howIds: Set<string>): string[] {
  const errors: string[] = []
  const laneIds = new Set(spec.lanes.map(l => l.id))
  if (laneIds.size !== spec.lanes.length) errors.push(`${id}: heroFlow lane id 重复`)
  const nodeIds = new Set<string>()
  for (const n of spec.nodes) {
    if (nodeIds.has(n.id)) errors.push(`${id}: heroFlow node id "${n.id}" 重复`)
    nodeIds.add(n.id)
    if (!laneIds.has(n.lane)) errors.push(`${id}/${n.id}: lane "${n.lane}" 不存在`)
    if (!n.label) errors.push(`${id}/${n.id}: 缺 label`)
    else if (n.label.length > 10) errors.push(`${id}/${n.id}: label ${n.label.length} 字 > 10`)
    if (n.badge && n.badge.length > 8) errors.push(`${id}/${n.id}: badge ${n.badge.length} 字 > 8`)
    if (!n.hover || !n.hover.what) errors.push(`${id}/${n.id}: 缺 hover.what（tip 必填纪律）`)
    else if (n.hover.what.length > 60) errors.push(`${id}/${n.id}: hover.what ${n.hover.what.length} 字 > 60`)
    if (n.hover?.why && n.hover.why.length > 60) errors.push(`${id}/${n.id}: hover.why ${n.hover.why.length} 字 > 60`)
    if (n.hover?.tradeoff && n.hover.tradeoff.length > 60) errors.push(`${id}/${n.id}: hover.tradeoff ${n.hover.tradeoff.length} 字 > 60`)
    n.hover?.numbers?.forEach((num, i) => {
      if (num.length > 80) errors.push(`${id}/${n.id}: hover.numbers[${i}] ${num.length} 字 > 80`)
    })
    if (n.anchor && !howIds.has(n.anchor)) errors.push(`${id}/${n.id}: anchor "${n.anchor}" 无对应 HowSection`)
    for (const bars of n.bars ? [n.bars.before, n.bars.after] : [])
      for (const seg of bars) {
        if (seg.size <= 0) errors.push(`${id}/${n.id}: bars 段 size 必须 > 0`)
        if (seg.label && seg.label.length > 6) errors.push(`${id}/${n.id}: bars 段 label ${seg.label.length} 字 > 6`)
      }
  }
  spec.edges.forEach((e, i) => {
    if (!nodeIds.has(e.from)) errors.push(`${id}: edge[${i}].from "${e.from}" 不在 nodes 中`)
    if (!nodeIds.has(e.to)) errors.push(`${id}: edge[${i}].to "${e.to}" 不在 nodes 中`)
    if (e.label && e.label.length > 8) errors.push(`${id}: edge[${i}].label ${e.label.length} 字 > 8`)
    if (e.hover && e.hover.length > 80) errors.push(`${id}: edge[${i}].hover ${e.hover.length} 字 > 80`)
  })
  if (spec.gauge) errors.push(...validateGauge(id, spec.gauge))
  return errors
}

function validateGauge(id: string, g: HeroGauge): string[] {
  const errors: string[] = []
  const reserve = g.reserve ?? 0
  if (reserve < 0 || reserve >= g.max) errors.push(`${id}: gauge.reserve 必须在 [0, max) 内`)
  if (!g.caption) errors.push(`${id}: gauge 缺 caption`)
  else if (g.caption.length > 20) errors.push(`${id}: gauge.caption ${g.caption.length} 字 > 20`)
  if (g.hover && g.hover.length > 160) errors.push(`${id}: gauge.hover ${g.hover.length} 字 > 160`)
  g.marks.forEach((m, i) => {
    if (m.at < 0 && reserve <= 0) errors.push(`${id}: gauge.marks[${i}] 负 at 仅在 reserve > 0 时合法`)
    if (m.at === 0 || m.at > g.max) errors.push(`${id}: gauge.marks[${i}].at 超出 (0, max]`)
    if (!m.label) errors.push(`${id}: gauge.marks[${i}] 缺 label`)
    else if (m.label.length > 8) errors.push(`${id}: gauge.marks[${i}].label ${m.label.length} 字 > 8`)
    if (!m.hover) errors.push(`${id}: gauge.marks[${i}] 缺 hover`)
    else if (m.hover.length > 160) errors.push(`${id}: gauge.marks[${i}].hover ${m.hover.length} 字 > 160`)
  })
  g.zones?.forEach((z, i) => {
    if (z.from >= z.to) errors.push(`${id}: gauge.zones[${i}] from 必须 < to`)
    if (z.from <= 0 || z.to > g.max) errors.push(`${id}: gauge.zones[${i}] 超出 (0, max]`)
    if (z.label.length > 12) errors.push(`${id}: gauge.zones[${i}].label ${z.label.length} 字 > 12`)
    if (!z.hover) errors.push(`${id}: gauge.zones[${i}] 缺 hover`)
    else if (z.hover.length > 160) errors.push(`${id}: gauge.zones[${i}].hover ${z.hover.length} 字 > 160`)
  })
  if (g.inset && (g.inset.from >= g.inset.to || g.inset.from <= 0 || g.inset.to > g.max))
    errors.push(`${id}: gauge.inset 区间非法`)
  return errors
}

export function validateSubsystems(subs: Subsystem[], articlesDir: string): string[] {
  const errors: string[] = []
  const ids = new Set<string>()
  for (const s of subs) {
    if (ids.has(s.id)) errors.push(`${s.id}: id 重复`)
    ids.add(s.id)
    if (!s.title || !s.summary) errors.push(`${s.id}: 缺 title/summary`)
    if (!s.tagline) errors.push(`${s.id}: 缺 tagline`)
    else if (s.tagline.length > 35) errors.push(`${s.id}: tagline ${s.tagline.length} 字 > 35`)
    if (!fs.existsSync(path.join(articlesDir, s.articleRef.file)))
      errors.push(`${s.id}: articleRef ${s.articleRef.file} 在 articles/ 不存在`)
    if (!s.why.problem || s.why.tradeoffs.length === 0)
      errors.push(`${s.id}: why 不完整`)
    const howIds = new Set(s.how.map(h => h.id))
    if (howIds.size !== s.how.length) errors.push(`${s.id}: how[].id 重复`)
    errors.push(...validateTransitions(s))
    if (s.what.kind === 'heroFlow') errors.push(...validateHeroFlow(s.id, s.what, howIds))
    if (s.hero) errors.push(...validateHeroFlow(s.id, s.hero, howIds))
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
