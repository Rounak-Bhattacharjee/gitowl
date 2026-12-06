import { describe, expect, it } from 'vitest'
import { failCheck, fresh, passLevel, setHints, startLevel } from './progress'
import { buildReport } from './report'

const t0 = Date.UTC(2026, 11, 6, 9, 0)

describe('tester report', () => {
  it('lists every level, even for a new player', () => {
    const report = buildReport(fresh())
    expect(report.split('\n').filter((line) => /^\d\. /.test(line))).toHaveLength(8)
    expect(report).toContain('Not started')
  })

  it('carries results, failed checks, hints and time', () => {
    let progress = startLevel(fresh(), 3, 2, t0)
    progress = failCheck(failCheck(progress, 3), 3)
    progress = setHints(progress, 3, 1)
    progress = passLevel(progress, 3, 1, t0 + 12 * 60_000)
    const line = buildReport(progress).split('\n').find((row) => row.startsWith('3. '))
    expect(line).toContain('Passed')
    expect(line).toContain('2 failed checks · 1 hint used')
    expect(line).toContain('Took 12 min')
  })

  it('holds no commands, paths or names', () => {
    const progress = passLevel(startLevel({ ...fresh(), shell: 'zsh' }, 1, 1, t0), 1, 0, t0 + 60_000)
    expect(buildReport(progress)).not.toMatch(/git |zsh|powershell|\/|~|\$/i)
  })
})
