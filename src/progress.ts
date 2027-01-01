// Saved progress. It lives only in this browser's localStorage: no account, no server, nothing typed is kept.
// Reading never throws: missing, old or broken data gives a fresh start.
import type { HostId, ShellId } from './engine/types'
import { levels as allLevels } from './levels'

export const STORAGE_KEY = 'gitowl.progress'
const VERSION = 1
/** An export is well under 5 KB; a much bigger file is not ours. */
export const MAX_FILE = 100_000
const SHELLS: readonly ShellId[] = ['gitbash', 'powershell', 'zsh']
const HOST_IDS: readonly HostId[] = ['github', 'gitlab']
/** What every level can pay at 100 XP each (see xpFor), and 100 years of days. A bigger number in a file is made up. */
const MAX_XP = allLevels.length * 100
const MAX_STREAK = 36_500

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
  /** When the level was first opened and first passed, in milliseconds. Null until it happens. Only the Logbook reads them. */
  startedAt: number | null
  passedAt: number | null
  /** Runs in which the player got somewhere: a goal met, a hint or a Check it. Mia's note shows the next number. */
  attempts: number
  /** The player ticked "I did this on my own computer" in the Logbook. Their word: nothing checks it. */
  doneForReal: boolean
}

export type Theme = 'light' | 'dark'

/** The theme to show: the saved pick, else what the system prefers. */
export const resolveTheme = (saved: Theme | null, systemDark: boolean): Theme => saved ?? (systemDark ? 'dark' : 'light')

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
  /** The host the Pro levels about pull requests use: GitHub unless the player switched. Null until they do. */
  host: HostId | null
  levels: Record<number, LevelRecord>
}

export const emptyRecord = (): LevelRecord => ({ started: false, passed: false, failedChecks: 0, hintsUsed: 0, stars: 0, goalsMet: 0, goalsTotal: 0, metGoals: [], startedAt: null, passedAt: null, attempts: 0, doneForReal: false })

export const fresh = (): Progress => ({
  version: VERSION,
  currentLevel: 1,
  streak: 0,
  lastActiveDate: null,
  setupDone: false,
  xp: 0,
  theme: null,
  shell: null,
  host: null,
  levels: {},
})

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const count = (value: unknown, max = Number.MAX_SAFE_INTEGER) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0
const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

// A time is a whole number of milliseconds after the year 2000 and not in the far future; anything else is dropped.
const MIN_TIME = 946_684_800_000
const time = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= MIN_TIME && value <= 4_102_444_800_000 ? value : null)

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
    startedAt: time(value.startedAt),
    passedAt: time(value.passedAt),
    attempts: count(value.attempts),
    doneForReal: value.doneForReal === true,
  }
}

/** Turns anything into valid progress, keeping every field that makes sense. */
export const parse = (raw: string | null): Progress => tryParse(raw) ?? fresh()

/** Same as parse, but says no (null) when the text is not saved GitOwl progress at all. Import uses this. */
export function tryParse(raw: string | null): Progress | null {
  if (!raw || raw.length > MAX_FILE) return null
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isObject(data) || data.version !== VERSION) return null
  const levels: Record<number, LevelRecord> = {}
  if (isObject(data.levels)) {
    for (const [key, value] of Object.entries(data.levels)) {
      const id = Number(key)
      if (Number.isInteger(id) && id >= 1 && id <= allLevels.length) levels[id] = readRecord(value)
    }
  }
  return {
    version: VERSION,
    currentLevel: Math.min(allLevels.length, Math.max(1, count(data.currentLevel))),
    streak: count(data.streak, MAX_STREAK),
    lastActiveDate: isDate(data.lastActiveDate) ? data.lastActiveDate : null,
    setupDone: data.setupDone === true,
    xp: count(data.xp, MAX_XP),
    theme: data.theme === 'light' || data.theme === 'dark' ? data.theme : null,
    shell: SHELLS.includes(data.shell as ShellId) ? (data.shell as ShellId) : null,
    host: HOST_IDS.includes(data.host as HostId) ? (data.host as HostId) : null,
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

/** Nothing worth keeping: a first visit, or after Clear my data. */
export const isFresh = (progress: Progress) => JSON.stringify(progress) === JSON.stringify(fresh())

/** Saves the progress. A fresh start saves nothing and removes the item, so the browser holds no trace of the game until there is something to keep. */
export function save(progress: Progress, storage: Pick<Storage, 'setItem' | 'removeItem'> | undefined = safeStorage()) {
  try {
    if (isFresh(progress)) storage?.removeItem(STORAGE_KEY)
    else storage?.setItem(STORAGE_KEY, JSON.stringify(progress))
  } catch {
    // Full or blocked storage: play goes on, progress just isn't kept.
  }
}

/** Whether this browser will keep anything: writes a throwaway item and takes it straight out. */
export function canSave(storage: Pick<Storage, 'setItem' | 'removeItem'> | undefined = safeStorage()): boolean {
  try {
    if (!storage) return false
    storage.setItem(`${STORAGE_KEY}.check`, '1')
    storage.removeItem(`${STORAGE_KEY}.check`)
    return true
  } catch {
    return false
  }
}

/** Clear my data: takes the saved item out of this browser. Returns false when the browser refused. */
export function clearSaved(storage: Pick<Storage, 'removeItem'> | undefined = safeStorage()): boolean {
  try {
    storage?.removeItem(STORAGE_KEY)
    return true
  } catch {
    return false
  }
}

/** Another open tab changed or cleared the saved item. Returns the progress to show here, or undefined when the change isn't ours (key null means the whole storage was cleared). */
export function fromOtherTab(event: { key: string | null; newValue: string | null }): Progress | undefined {
  if (event.key !== null && event.key !== STORAGE_KEY) return undefined
  return parse(event.key === null ? null : event.newValue)
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

/** Mia's note opens by itself the first time a level is opened on a computer, and every time on a phone or tablet. */
export const opensNote = (saved: LevelRecord, narrow: boolean) => narrow || !(saved.started || saved.passed)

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

export function startLevel(progress: Progress, id: number, goalsTotal: number, now = Date.now()): Progress {
  const next = update(progress, id, (old) => ({ ...old, started: true, goalsTotal, startedAt: old.startedAt ?? now }))
  return markActive({ ...next, currentLevel: id })
}

/** `metGoals` lists the met goal rows by position; the count is kept for the "1 of 2 goals" line. */
export const setGoals = (progress: Progress, id: number, metGoals: readonly number[], goalsTotal: number): Progress =>
  update(progress, id, (old) => {
    // A passed level keeps its ticks: a replay starts with nothing met. Older saves that lost the count get it back.
    if (old.passed) return old.goalsMet === goalsTotal && old.goalsTotal === goalsTotal ? old : { ...old, goalsMet: goalsTotal, goalsTotal }
    return old.goalsTotal === goalsTotal && old.metGoals.join() === metGoals.join() ? old : { ...old, goalsMet: metGoals.length, goalsTotal, metGoals: [...metGoals] }
  })

export const setHints = (progress: Progress, id: number, shown: number): Progress =>
  update(progress, id, (old) => (shown <= old.hintsUsed ? old : { ...old, hintsUsed: Math.min(3, shown) }))

/** Runs before this one. Progress saved before attempts were counted reads as one run if it shows any work. */
export const attemptsBefore = (saved: LevelRecord) => saved.attempts || (saved.passed || saved.goalsMet + saved.hintsUsed + saved.failedChecks > 0 ? 1 : 0)

export const setAttempts = (progress: Progress, id: number, attempts: number): Progress =>
  update(progress, id, (old) => (attempts <= old.attempts ? old : { ...old, attempts }))

export const setDoneForReal = (progress: Progress, id: number, doneForReal: boolean): Progress => update(progress, id, (old) => ({ ...old, doneForReal }))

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
export function passLevel(progress: Progress, id: number, hints: number, now = Date.now()): Progress {
  const old = record(progress, id)
  const stars = Math.max(old.stars, starsFor(hints))
  const next = update(progress, id, (prev) => ({ ...prev, started: true, passed: true, goalsMet: prev.goalsTotal, stars, startedAt: prev.startedAt ?? now, passedAt: prev.passedAt ?? now }))
  return markActive({ ...next, xp: next.xp + xpFor(stars) - xpFor(old.stars) })
}

/** The first playable level not yet passed, or undefined when all are passed. */
export const nextLevel = (progress: Progress, playable: readonly number[]) => playable.find((id) => !record(progress, id).passed)

/** The progress as a file the player can keep: plain JSON, nothing typed, no names. */
export const exportProgress = (progress: Progress) => JSON.stringify(progress, null, 2)

/** How long a level took from first open to first pass, in whole minutes. Null until passed. It counts the time away too. */
export function minutesTaken(saved: LevelRecord): number | null {
  if (saved.startedAt === null || saved.passedAt === null || saved.passedAt < saved.startedAt) return null
  return Math.round((saved.passedAt - saved.startedAt) / 60_000)
}
