import { levels } from './levels'
import { describe, expect, it } from 'vitest'
import { exportProgress, failCheck, fresh, load, markActive, minutesTaken, nextLevel, parse, passLevel, record, save, setGoals, setHints, startLevel, starsFor, STORAGE_KEY, tryParse, clearSaved, isFresh, xpFor, attemptsBefore, setAttempts, setDoneForReal, emptyRecord, opensNote, fromOtherTab } from './progress'

describe('reading saved progress', () => {
  it('removes a broken saved item once the game starts fresh from it', () => {
    const kept = new Map<string, string>([[STORAGE_KEY, '{']])
    const storage = { setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }
    save(parse(kept.get(STORAGE_KEY) ?? null), storage)
    expect(kept.has(STORAGE_KEY)).toBe(false)
  })

  it('starts fresh when nothing is saved', () => {
    expect(parse(null)).toEqual(fresh())
  })

  it.each(['{', 'null', '[]', '"text"', '42', '{"version":99}', '{"levels":{}}'])('starts fresh from broken data %s', (raw) => {
    expect(parse(raw)).toEqual(fresh())
  })

  it('keeps good fields and repairs bad ones', () => {
    const raw = JSON.stringify({
      version: 1,
      currentLevel: 40,
      streak: -3,
      lastActiveDate: 'yesterday',
      setupDone: 'yes',
      xp: 'lots',
      theme: 'dark',
      shell: 'fish',
      levels: { 1: { started: true, passed: true, stars: 9, hintsUsed: 1.7 }, 2: 'oops', 99: { passed: true }, x: {} },
    })
    const progress = parse(raw)
    expect(progress.currentLevel).toBe(levels.length)
    expect(progress.streak).toBe(0)
    expect(progress.lastActiveDate).toBeNull()
    expect(progress.setupDone).toBe(false)
    expect(progress.xp).toBe(0)
    expect(progress.theme).toBe('dark')
    expect(progress.shell).toBeNull()
    expect(Object.keys(progress.levels)).toEqual(['1', '2'])
    expect(progress.levels[1]).toMatchObject({ passed: true, stars: 3, hintsUsed: 1 })
    expect(progress.levels[2].passed).toBe(false)
  })

  it('survives storage that throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('full')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    expect(load(broken)).toEqual(fresh())
    expect(() => save(fresh(), broken)).not.toThrow()
    expect(() => save(passLevel(startLevel(fresh(), 1, 3), 1, 0), broken)).not.toThrow()
    expect(clearSaved(broken)).toBe(false)
  })

  it('round-trips through storage', () => {
    const store = new Map<string, string>()
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) }
    const progress = passLevel(startLevel(fresh(), 1, 3), 1, 0)
    save(progress, storage)
    expect(store.has(STORAGE_KEY)).toBe(true)
    expect(load(storage)).toEqual(progress)
  })

  it('follows a change made in another tab, so a stale tab cannot bring cleared data back', () => {
    const saved = passLevel(startLevel(fresh(), 1, 3), 1, 0)
    expect(fromOtherTab({ key: STORAGE_KEY, newValue: null })).toEqual(fresh())
    expect(fromOtherTab({ key: null, newValue: null })).toEqual(fresh())
    expect(fromOtherTab({ key: STORAGE_KEY, newValue: JSON.stringify(saved) })).toEqual(saved)
    expect(fromOtherTab({ key: STORAGE_KEY, newValue: '{' })).toEqual(fresh())
    expect(fromOtherTab({ key: 'something.else', newValue: 'x' })).toBeUndefined()
  })

  it('keeps nothing for a fresh start, and Clear my data takes the item out', () => {
    const store = new Map<string, string>()
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) }
    save(fresh(), storage)
    expect(store.size).toBe(0)
    save(passLevel(startLevel(fresh(), 1, 3), 1, 0), storage)
    expect(store.size).toBe(1)
    expect(clearSaved(storage)).toBe(true)
    expect(store.size).toBe(0)
    save(passLevel(startLevel(fresh(), 1, 3), 1, 0), storage)
    save(fresh(), storage)
    expect(store.size).toBe(0)
  })

  it('a picked theme alone is worth keeping', () => {
    expect(isFresh(fresh())).toBe(true)
    expect(isFresh({ ...fresh(), theme: 'dark' })).toBe(false)
  })
})

describe('playing levels', () => {
  it('gives stars by hints used', () => {
    expect([0, 1, 2, 3].map(starsFor)).toEqual([3, 2, 1, 1])
  })

  it('records a level from start to pass and keeps the best stars', () => {
    let progress = startLevel(fresh(), 4, 2)
    progress = setGoals(progress, 4, [1], 2)
    progress = setHints(progress, 4, 2)
    progress = setHints(progress, 4, 1)
    progress = failCheck(progress, 4)
    expect(record(progress, 4)).toMatchObject({ started: true, passed: false, goalsMet: 1, goalsTotal: 2, metGoals: [1], hintsUsed: 2, failedChecks: 1 })
    progress = passLevel(progress, 4, 2)
    expect(record(progress, 4)).toMatchObject({ passed: true, stars: 1, goalsMet: 2 })
    progress = passLevel(progress, 4, 0)
    expect(record(progress, 4).stars).toBe(3)
    progress = passLevel(progress, 4, 1)
    expect(record(progress, 4).stars).toBe(3)
    expect(progress.currentLevel).toBe(4)
  })

  it('pays XP by stars, and only the difference on a better replay', () => {
    expect([0, 1, 2, 3].map(xpFor)).toEqual([0, 50, 75, 100])
    let progress = passLevel(startLevel(fresh(), 1, 1), 1, 2)
    expect(progress.xp).toBe(50)
    progress = passLevel(progress, 1, 2)
    expect(progress.xp).toBe(50)
    progress = passLevel(progress, 1, 0)
    expect(progress.xp).toBe(100)
    progress = passLevel(progress, 1, 1)
    expect(progress.xp).toBe(100)
    progress = passLevel(progress, 2, 1)
    expect(progress.xp).toBe(175)
  })

  it('remembers which goals were met, and repairs a broken list', () => {
    const progress = setGoals(startLevel(fresh(), 6, 3), 6, [0, 2], 3)
    expect(record(progress, 6)).toMatchObject({ goalsMet: 2, metGoals: [0, 2] })
    expect(record(setGoals(progress, 6, [0, 2], 3), 6)).toBe(record(progress, 6))
    const raw = JSON.stringify({ version: 1, levels: { 6: { metGoals: [2, 'x', 2, -1, 0, 1.5] }, 7: { metGoals: 'all' } } })
    expect(parse(raw).levels[6].metGoals).toEqual([0, 2])
    expect(parse(raw).levels[7].metGoals).toEqual([])
  })

  it('keeps a passed level’s ticks when it is played again', () => {
    const passed = passLevel(startLevel(fresh(), 1, 1), 1, 0)
    const replay = setGoals(startLevel(passed, 1, 1), 1, [], 1)
    expect(record(replay, 1)).toMatchObject({ passed: true, stars: 3, goalsMet: 1 })
    // A save that already lost the count is repaired.
    const lost = { ...passed, levels: { 1: { ...record(passed, 1), goalsMet: 0 } } }
    expect(record(setGoals(lost, 1, [], 1), 1).goalsMet).toBe(1)
  })

  it('finds the next level and counts passes', () => {
    let progress = fresh()
    expect(nextLevel(progress, [1, 2, 3])).toBe(1)
    progress = passLevel(passLevel(progress, 1, 0), 3, 0)
    expect(nextLevel(progress, [1, 2, 3])).toBe(2)
    progress = passLevel(progress, 2, 0)
    expect(nextLevel(progress, [1, 2, 3])).toBeUndefined()
  })
})

describe('streak', () => {
  it('counts days in a row and restarts after a gap', () => {
    let progress = markActive(fresh(), '2026-12-01')
    expect(progress.streak).toBe(1)
    progress = markActive(progress, '2026-12-01')
    expect(progress.streak).toBe(1)
    progress = markActive(progress, '2026-12-02')
    expect(progress.streak).toBe(2)
    progress = markActive(progress, '2027-01-01')
    expect(progress.streak).toBe(1)
  })

  it('crosses month ends', () => {
    expect(markActive(markActive(fresh(), '2026-11-30'), '2026-12-01').streak).toBe(2)
  })
})

describe('level times', () => {
  const t0 = Date.UTC(2026, 11, 6, 9, 0)
  it('keeps the first start and the first pass, and counts the minutes between', () => {
    let progress = startLevel(fresh(), 3, 2, t0)
    progress = startLevel(progress, 3, 2, t0 + 5 * 60_000)
    progress = passLevel(progress, 3, 0, t0 + 12 * 60_000)
    progress = passLevel(progress, 3, 0, t0 + 99 * 60_000)
    expect(record(progress, 3)).toMatchObject({ startedAt: t0, passedAt: t0 + 12 * 60_000 })
    expect(minutesTaken(record(progress, 3))).toBe(12)
  })
  it('has no time until the level is passed, and drops times that make no sense', () => {
    expect(minutesTaken(record(startLevel(fresh(), 1, 1, t0), 1))).toBeNull()
    const raw = JSON.stringify({ version: 1, levels: { 1: { startedAt: 'now', passedAt: -5 }, 2: { startedAt: t0, passedAt: t0 - 1 } } })
    expect(record(parse(raw), 1)).toMatchObject({ startedAt: null, passedAt: null })
    expect(minutesTaken(record(parse(raw), 2))).toBeNull()
  })
})

describe('export and import', () => {
  const played = passLevel(startLevel({ ...fresh(), shell: 'zsh', xp: 0 }, 1, 1, Date.UTC(2026, 11, 6)), 1, 1)
  it('brings back exactly what was exported', () => {
    expect(tryParse(exportProgress(played))).toEqual(played)
  })
  it('keeps the "done on my own computer" tick, and reads older or odd saves as not ticked', () => {
    const ticked = setDoneForReal(played, 1, true)
    expect(tryParse(exportProgress(ticked))).toEqual(ticked)
    expect(record(passLevel(ticked, 1, 0), 1).doneForReal).toBe(true)
    expect(record(setDoneForReal(ticked, 1, false), 1).doneForReal).toBe(false)
    for (const doneForReal of [undefined, 1, 'true', null]) expect(record(parse(JSON.stringify({ version: 1, levels: { 1: { passed: true, doneForReal } } })), 1).doneForReal).toBe(false)
  })
  it('refuses files that are not GitOwl progress', () => {
    for (const raw of [null, '', '{', 'null', '[]', '{"version":99}', '{"levels":{}}', 'x'.repeat(100_001)]) expect(tryParse(raw)).toBeNull()
  })
  it('keeps only valid fields from an edited file', () => {
    const raw = JSON.stringify({ version: 1, xp: -4, streak: 'many', shell: 'fish', levels: { 1: { passed: true, stars: 9 }, 99: { passed: true } } })
    const result = tryParse(raw)
    expect(result).toMatchObject({ xp: 0, streak: 0, shell: null })
    expect(record(result!, 1)).toMatchObject({ passed: true, stars: 3 })
    expect(result!.levels[99]).toBeUndefined()
  })
  it('exports no typed commands or names', () => {
    expect(Object.keys(JSON.parse(exportProgress(played))).sort()).toEqual(['currentLevel', 'host', 'lastActiveDate', 'levels', 'setupDone', 'shell', 'streak', 'theme', 'version', 'xp'])
  })
})

describe('attempts', () => {
  it('reads older saves with work in them as one earlier run', () => {
    expect(attemptsBefore(emptyRecord())).toBe(0)
    expect(attemptsBefore({ ...emptyRecord(), hintsUsed: 1 })).toBe(1)
    expect(attemptsBefore({ ...emptyRecord(), passed: true, attempts: 4 })).toBe(4)
  })

  it('keeps the highest attempt number through a reload', () => {
    const twice = setAttempts(setAttempts(fresh(), 1, 2), 1, 1)
    expect(parse(JSON.stringify(twice)).levels[1].attempts).toBe(2)
  })
})

describe('limits on imported numbers', () => {
  const file = (extra: object) => JSON.stringify({ version: 1, ...extra })

  it('caps XP at what every level can pay, so a made-up file cannot show a huge number', () => {
    expect(tryParse(file({ xp: 999_999_999 }))?.xp).toBe(levels.length * 100)
    expect(tryParse(file({ xp: 450 }))?.xp).toBe(450)
  })

  it('caps the streak at 100 years of days', () => {
    expect(tryParse(file({ streak: 99_999_999 }))?.streak).toBe(36_500)
    expect(tryParse(file({ streak: 12 }))?.streak).toBe(12)
  })
})

describe('hostile import files', () => {
  it('ignores __proto__, constructor and prototype keys and leaves Object.prototype alone', () => {
    const raw = '{"version":1,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"levels":{"__proto__":{"passed":true},"constructor":{"passed":true},"1":{"passed":true}}}'
    const result = tryParse(raw)
    expect(result).not.toBeNull()
    expect(Object.keys(result!.levels)).toEqual(['1'])
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect((result as unknown as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('turns wrong types into safe defaults', () => {
    const raw = JSON.stringify({ version: 1, currentLevel: {}, streak: [], xp: null, theme: 5, shell: {}, lastActiveDate: 20261212, setupDone: 'true', levels: { 1: { metGoals: 'all', passed: 1, stars: '3', startedAt: 'now' }, 2: [], 3: null } })
    const result = tryParse(raw)!
    expect(result).toMatchObject({ currentLevel: 1, streak: 0, xp: 0, theme: null, shell: null, lastActiveDate: null, setupDone: false })
    expect(result.levels[1]).toMatchObject({ passed: false, stars: 0, metGoals: [], startedAt: null })
  })

  it('refuses a huge file and does not choke on a very long list', () => {
    expect(tryParse('{"version":1,"levels":{},"x":"' + 'a'.repeat(200_000) + '"}')).toBeNull()
    // A valid file just under the size limit, with thousands of goal numbers in one level.
    const long = JSON.stringify({ version: 1, levels: { 1: { metGoals: Array.from({ length: 14_000 }, (_, i) => i % 5000) } } })
    expect(long.length).toBeLessThan(100_000)
    const result = tryParse(long)
    expect(result).not.toBeNull()
    expect(result!.levels[1].metGoals.length).toBeLessThanOrEqual(20)
  })

  it('reads text that is not a string without throwing', () => {
    expect(tryParse(undefined as unknown as string)).toBeNull()
    expect(parse(42 as unknown as string)).toEqual(fresh())
  })
})

describe('when Mia’s note opens by itself', () => {
  it('on a computer only the first time a level is opened', () => {
    expect(opensNote(emptyRecord(), false)).toBe(true)
    expect(opensNote({ ...emptyRecord(), started: true }, false)).toBe(false)
    expect(opensNote({ ...emptyRecord(), passed: true }, false)).toBe(false)
  })

  it('on a phone or tablet every time, as before', () => {
    expect(opensNote(emptyRecord(), true)).toBe(true)
    expect(opensNote({ ...emptyRecord(), started: true }, true)).toBe(true)
    expect(opensNote({ ...emptyRecord(), passed: true }, true)).toBe(true)
  })
})
