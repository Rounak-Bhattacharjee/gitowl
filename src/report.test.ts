import { describe, expect, it } from 'vitest'
import { emptyRecord, failCheck, fresh, passLevel, record, setHints, startLevel } from './progress'
import { buildReport, deviceText, feedbackUrl, tookText } from './report'

const t0 = Date.UTC(2026, 11, 6, 9, 0)

describe('tester report', () => {
  it('puts the tester’s words first and works out where they stalled', () => {
    const progress = failCheck(startLevel(fresh(), 3, 2, t0), 3)
    const lines = buildReport(progress, { note: ' I expected\na hint ', pushed: 'Not sure', device: 'PowerShell' }).split('\n')
    expect(lines.slice(1, 5)).toEqual(['Feedback: I expected a hint', 'Can push own repo: Not sure', 'Stalled at: 3. Save point', 'Plays on: PowerShell'])
    expect(buildReport(fresh())).not.toContain('Stalled at')
  })

  it('names the browser and system without the whole user agent', () => {
    const edge = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36 Edg/120'
    expect(deviceText(edge, 'PowerShell', 390, 844)).toBe('PowerShell, Edge, Windows, 390x844')
  })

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
    expect(line).toContain('Done')
    expect(line).toContain('2 failed checks, 1 hint used')
    expect(line).toContain('Took 12 min')
  })

  it('says how long a level took, and never "not passed" for a pass saved without times', () => {
    const passed = passLevel(startLevel(fresh(), 2, 1, t0), 2, 0, t0 + 15 * 60_000)
    expect(tookText(record(passed, 2))).toBe('15 min')
    expect(tookText(record(startLevel(fresh(), 2, 1, t0), 2))).toBe('Not done yet')
    expect(tookText({ ...record(passed, 2), startedAt: null, passedAt: null })).toBe('Not recorded')
  })

  it('formats big counts the way the page does', () => {
    const progress = { ...fresh(), xp: 1284, streak: 1284, levels: { 1: { ...emptyRecord(), started: true, failedChecks: 1284 } } }
    const report = buildReport(progress)
    expect(report).toContain('XP: 1,284')
    expect(report).toContain('1,284 failed checks')
  })

  it('opens a GitHub issue with the report filled in, exactly as shown', () => {
    const progress = passLevel(startLevel({ ...fresh(), shell: 'zsh' }, 1, 1, t0), 1, 0, t0 + 60_000)
    const report = buildReport(progress)
    const url = new URL(feedbackUrl('https://github.com/owner/repo', report))
    expect(url.pathname).toBe('/owner/repo/issues/new')
    expect(url.searchParams.get('title')).toBe('Tester report')
    expect(url.searchParams.get('body')).toContain(`\`\`\`\n${report}\n\`\`\``)
    // Nothing beyond the report: no shell, no commands.
    expect(url.searchParams.get('body')).not.toMatch(/zsh|git /i)
    expect(url.href.length).toBeLessThan(8000)
  })

  it('uses no em dashes or middle dots (avoid-list)', () => {
    const progress = passLevel(startLevel(fresh(), 1, 1, t0), 1, 0, t0 + 60_000)
    expect(buildReport(progress)).not.toMatch(/[—·]/)
  })

  it('holds no commands, paths or names', () => {
    const progress = passLevel(startLevel({ ...fresh(), shell: 'zsh' }, 1, 1, t0), 1, 0, t0 + 60_000)
    expect(buildReport(progress)).not.toMatch(/git |zsh|powershell|\/|~|\$/i)
  })

  it('names the stuck level the feedback card names', () => {
    const progress = failCheck(startLevel(fresh(), 3, 2, t0), 3)
    expect(buildReport(progress, {}, null)).not.toContain('Stalled at')
    expect(buildReport(progress)).toContain('Stalled at: 3.')
  })
})
