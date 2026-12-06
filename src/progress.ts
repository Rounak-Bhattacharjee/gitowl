// Saved progress. It lives only in this browser's localStorage: no account, no server, nothing typed is kept.
// Reading never throws: missing, old or broken data gives a fresh start.
import type { ShellId } from './engine/types'

export const STORAGE_KEY = 'gitowl.progress'
const VERSION = 1
const SHELLS: readonly ShellId[] = ['gitbash', 'powershell', 'zsh']

/** What one level left behind. The Logbook shows this later. */
export type LevelRecord = {
  started: boolean
  passed: boolean
  /** Check it pressed before every goal was met. */
  failedChecks: number
  /** Most hints shown in one go at this level, 0 to 3. */
  hintsUsed: number
  /** Best result, 0 until passed. */
  stars: number
  /** Goals met when the player last left the level, for "In progress, 1 of 2 goals". */
  goalsMet: number
  goalsTotal: number
  /** Which goal rows (by position in the level's list) were met, so the homepage ticks the right ones. */
  metGoals: number[]
}

export type Theme = 'light' | 'dark'

export type Progress = {
  version: number
  currentLevel: number
  /** Days in a row with play. */
  streak: number
  /** The last day with play, as YYYY-MM-DD in local time. */
  lastActiveDate: string | null
  setupDone: boolean
  /** Earned on a first pass and on a better replay: see xpFor. */
  xp: number
  theme: Theme | null
  shell: ShellId | null
  levels: Record<number, LevelRecord>
}

export const emptyRecord = (): LevelRecord => ({ started: false, passed: false, failedChecks: 0, hintsUsed: 0, stars: 0, goalsMet: 0, goalsTotal: 0, metGoals: [] })

export const fresh = (): Progress => ({
  version: VERSION,
  currentLevel: 1,
  streak: 0,
  lastActiveDate: null,
  setupDone: false,
  xp: 0,
  theme: null,
  shell: null,
  levels: {},
})

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const count = (value: unknown, max = Number.MAX_SAFE_INTEGER) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0
const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

function readRecord(value: unknown): LevelRecord {
  if (!isObject(value)) return emptyRecord()
  return {
    started: value.started === true,
    passed: value.passed === true,
    failedChecks: count(value.failedChecks),
    hintsUsed: count(value.hintsUsed, 3),
    stars: count(value.stars, 3),
    goalsMet: count(value.goalsMet),
    goalsTotal: count(value.goalsTotal),
    metGoals: Array.isArray(value.metGoals) ? [...new Set(value.metGoals.filter((index) => Number.isInteger(index) && index >= 0 && index < 20))].sort((a, b) => a - b) : [],
  }
}

/** Turns anything into valid progress, keeping every field that makes sense. */
export function parse(raw: string | null): Progress {
  if (!raw) return fresh()
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return fresh()
  }
  if (!isObject(data) || data.version !== VERSION) return fresh()
  const levels: Record<number, LevelRecord> = {}
  if (isObject(data.levels)) {
    for (const [key, value] of Object.entries(data.levels)) {
      const id = Number(key)
      if (Number.isInteger(id) && id >= 1 && id <= 8) levels[id] = readRecord(value)
    }
  }
  return {
    version: VERSION,
    currentLevel: Math.min(8, Math.max(1, count(data.currentLevel))),
    streak: count(data.streak),
    lastActiveDate: isDate(data.lastActiveDate) ? data.lastActiveDate : null,
    setupDone: data.setupDone === true,
    xp: count(data.xp),
    theme: data.theme === 'light' || data.theme === 'dark' ? data.theme : null,
    shell: SHELLS.includes(data.shell as ShellId) ? (data.shell as ShellId) : null,
    levels,
  }
}

/** Storage can be missing or blocked (private windows, settings). Both calls then quietly do nothing. */
export function load(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): Progress {
  try {
    return parse(storage?.getItem(STORAGE_KEY) ?? null)
  } catch {
    return fresh()
  }
}

export function save(progress: Progress, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(progress))
  } catch {
    // Full or blocked storage: play goes on, progress just isn't kept.
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

export const record = (progress: Progress, id: number): LevelRecord => progress.levels[id] ?? emptyRecord()

const update = (progress: Progress, id: number, change: (old: LevelRecord) => LevelRecord): Progress => ({
  ...progress,
  levels: { ...progress.levels, [id]: change(record(progress, id)) },
})

/** Local date as YYYY-MM-DD. */
export const today = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

const dayNumber = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86_400_000

/** Counts a day of play. Yesterday keeps the streak going; a longer gap starts again at 1. (Gap length is still open.) */
export function markActive(progress: Progress, day = today()): Progress {
  const last = progress.lastActiveDate
  if (last === day) return progress
  const gap = last ? dayNumber(day) - dayNumber(last) : Infinity
  return { ...progress, lastActiveDate: day, streak: gap === 1 ? progress.streak + 1 : 1 }
}

/** Stars from hints used: 3 with none, 2 with one, 1 with two or more. */
export const starsFor = (hints: number) => (hints === 0 ? 3 : hints === 1 ? 2 : 1)

export function startLevel(progress: Progress, id: number, goalsTotal: number): Progress {
  const next = update(progress, id, (old) => ({ ...old, started: true, goalsTotal }))
  return markActive({ ...next, currentLevel: id })
}

/** `metGoals` lists the met goal rows by position; the count is kept for the "1 of 2 goals" line. */
export const setGoals = (progress: Progress, id: number, metGoals: readonly number[], goalsTotal: number): Progress =>
  update(progress, id, (old) =>
    old.goalsTotal === goalsTotal && old.metGoals.join() === metGoals.join() ? old : { ...old, goalsMet: metGoals.length, goalsTotal, metGoals: [...metGoals] },
  )

export const setHints = (progress: Progress, id: number, shown: number): Progress =>
  update(progress, id, (old) => (shown <= old.hintsUsed ? old : { ...old, hintsUsed: Math.min(3, shown) }))

export const failCheck = (progress: Progress, id: number): Progress => update(progress, id, (old) => ({ ...old, failedChecks: old.failedChecks + 1 }))

/** XP for a pass with this many stars: 3 gives 100, 2 gives 75, 1 gives 50. */
export const xpFor = (stars: number) => (stars >= 3 ? 100 : stars === 2 ? 75 : stars === 1 ? 50 : 0)

/** The XP a pass with `hints` would pay now: only what it adds over the best stars so far. */
export function xpEarned(progress: Progress, id: number, hints: number) {
  const old = record(progress, id).stars
  return xpFor(Math.max(old, starsFor(hints))) - xpFor(old)
}

/** Passing keeps the best stars ever earned. `hints` is how many this run showed.
 *  XP pays only what a better result adds, so replaying for 3 stars tops up and grinding a level gives nothing. */
export function passLevel(progress: Progress, id: number, hints: number): Progress {
  const old = record(progress, id)
  const stars = Math.max(old.stars, starsFor(hints))
  const next = update(progress, id, (prev) => ({ ...prev, started: true, passed: true, goalsMet: prev.goalsTotal, stars }))
  return markActive({ ...next, xp: next.xp + xpFor(stars) - xpFor(old.stars) })
}

export const passedCount = (progress: Progress) => Object.values(progress.levels).filter((level) => level.passed).length

/** The first playable level not yet passed, or undefined when all are passed. */
export const nextLevel = (progress: Progress, playable: readonly number[]) => playable.find((id) => !record(progress, id).passed)
