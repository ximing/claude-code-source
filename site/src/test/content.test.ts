import { describe, it, expect } from 'vitest'
import path from 'node:path'
import { subsystems } from '../content/subsystems'
import { validateSubsystems } from '../content/validate'
import type { Subsystem, HeroFlowSpec } from '../content/types'

const ARTICLES_DIR = path.resolve(import.meta.dirname, '../../../articles')

describe('内容数据校验', () => {
  it('全部子系统通过校验', () => {
    expect(validateSubsystems(subsystems, ARTICLES_DIR)).toEqual([])
  })
})

/* --- heroFlow 规则单测（spec §5） --- */

function makeHero(): HeroFlowSpec {
  return {
    kind: 'heroFlow',
    lanes: [{ id: 'a', title: '阶段A' }],
    nodes: [
      {
        id: 'n1',
        kind: 'mechanism',
        lane: 'a',
        label: '机制一',
        hover: { what: '这是什么' },
        anchor: 'sec1',
      },
      { id: 'n2', kind: 'terminal', lane: 'a', label: '终点', hover: { what: '继续' } },
    ],
    edges: [{ from: 'n1', to: 'n2', label: '通过' }],
  }
}

function makeSub(overrides: (s: Subsystem) => void): Subsystem {
  const s: Subsystem = {
    id: 'test-sub',
    title: '测试子系统',
    tagline: '根问题式一句话',
    summary: '摘要',
    articleRef: { index: 9, file: '09-context-compaction.md' },
    why: {
      problem: '问题',
      tradeoffs: [{ choice: '甲', gaveUp: '乙', reason: '原因' }],
    },
    what: { kind: 'flow', steps: [{ title: '步骤' }] },
    how: [{ id: 'sec1', title: '小节', explanation: '解释' }],
  }
  overrides(s)
  return s
}

const expectErrors = (s: Subsystem) => validateSubsystems([s], ARTICLES_DIR)

describe('heroFlow 校验规则', () => {
  it('合法 heroFlow 通过', () => {
    const errs = expectErrors(makeSub(s => { s.hero = makeHero() }))
    expect(errs).toEqual([])
  })

  it('tagline 缺失被卡', () => {
    const errs = expectErrors(makeSub(s => { (s as { tagline?: string }).tagline = '' }))
    expect(errs.some(e => e.includes('tagline'))).toBe(true)
  })

  it('tagline 超 35 字被卡', () => {
    const errs = expectErrors(makeSub(s => { s.tagline = '长'.repeat(36) }))
    expect(errs.some(e => e.includes('tagline') && e.includes('35'))).toBe(true)
  })

  it('节点 label 超 10 字被卡', () => {
    const errs = expectErrors(makeSub(s => {
      const h = makeHero()
      h.nodes[0].label = '这个标签实在是太长了点'
      s.hero = h
    }))
    expect(errs.some(e => e.includes('n1') && e.includes('label'))).toBe(true)
  })

  it('缺 hover.what 被卡（tip 必填纪律）', () => {
    const errs = expectErrors(makeSub(s => {
      const h = makeHero()
      h.nodes[0].hover = { what: '' }
      s.hero = h
    }))
    expect(errs.some(e => e.includes('n1') && e.includes('hover.what'))).toBe(true)
  })

  it('hover.what 超 60 字被卡', () => {
    const errs = expectErrors(makeSub(s => {
      const h = makeHero()
      h.nodes[0].hover = { what: '字'.repeat(61) }
      s.hero = h
    }))
    expect(errs.some(e => e.includes('hover.what') && e.includes('60'))).toBe(true)
  })

  it('lane 引用不存在被卡', () => {
    const errs = expectErrors(makeSub(s => {
      const h = makeHero()
      h.nodes[0].lane = 'ghost'
      s.hero = h
    }))
    expect(errs.some(e => e.includes('lane'))).toBe(true)
  })

  it('edge 端点不存在被卡', () => {
    const errs = expectErrors(makeSub(s => {
      const h = makeHero()
      h.edges[0].to = 'ghost'
      s.hero = h
    }))
    expect(errs.some(e => e.includes('edge') && e.includes('ghost'))).toBe(true)
  })

  it('anchor 无对应 HowSection 被卡', () => {
    const errs = expectErrors(makeSub(s => {
      const h = makeHero()
      h.nodes[0].anchor = 'ghost-section'
      s.hero = h
    }))
    expect(errs.some(e => e.includes('anchor') && e.includes('ghost-section'))).toBe(true)
  })

  it('gauge 负 at 仅在 reserve > 0 时合法', () => {
    const bad = expectErrors(makeSub(s => {
      const h = makeHero()
      h.gauge = {
        max: 200000,
        unit: 'token',
        marks: [{ at: -13000, label: '自动 −13K', hover: '触发线' }],
        caption: '容量标尺',
      }
      s.hero = h
    }))
    expect(bad.some(e => e.includes('负 at'))).toBe(true)

    const good = expectErrors(makeSub(s => {
      const h = makeHero()
      h.gauge = {
        max: 200000,
        unit: 'token',
        reserve: 20000,
        marks: [{ at: -13000, label: '自动 −13K', hover: '触发线' }],
        caption: '容量标尺',
      }
      s.hero = h
    }))
    expect(good).toEqual([])
  })

  it('gauge zone 区间非法被卡', () => {
    const errs = expectErrors(makeSub(s => {
      const h = makeHero()
      h.gauge = {
        max: 200000,
        unit: 'token',
        marks: [],
        zones: [{ from: 170000, to: 162000, label: '实验', hover: '区间' }],
        caption: '容量标尺',
      }
      s.hero = h
    }))
    expect(errs.some(e => e.includes('zone'))).toBe(true)
  })

  it('bars 段 size 必须 > 0', () => {
    const errs = expectErrors(makeSub(s => {
      const h = makeHero()
      h.nodes[0].bars = { before: [{ kind: 'keep', size: 10 }], after: [{ kind: 'drop', size: 0 }] }
      s.hero = h
    }))
    expect(errs.some(e => e.includes('size'))).toBe(true)
  })
})
