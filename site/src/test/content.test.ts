import { describe, it, expect } from 'vitest'
import path from 'node:path'
import { subsystems } from '../content/subsystems'
import { validateSubsystems } from '../content/validate'

const ARTICLES_DIR = path.resolve(import.meta.dirname, '../../../articles')

describe('内容数据校验', () => {
  it('全部子系统通过校验', () => {
    expect(validateSubsystems(subsystems, ARTICLES_DIR)).toEqual([])
  })
})
