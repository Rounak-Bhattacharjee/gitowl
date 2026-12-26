// The text a tester copies. Totals and per-level results only: never a typed command, a name or a file.
import { shortTitle } from './home'
import { inSet, levels, levelTag, type Level } from './levels'
import { minutesTaken, record, xpFor, type LevelRecord, type Progress } from './progress'
import { strings } from './strings'

const text = strings.logbook
const count = strings.home.count

/** What "Took" says for a level: a time, "not passed yet", or "not recorded" for a pass saved before times were kept. */
export function tookText(saved: LevelRecord): string {
  const minutes = minutesTaken(saved)
  if (minutes !== null) return text.minutes(minutes)
  return saved.passed ? text.noRecord : text.noTime
}

/**
 * A new GitHub issue with the report already in it (owner, 2026-12-06). The report holds no names, commands or files,
 * and the tester reads it on GitHub before pressing Submit. A code block keeps the lines exactly as shown here.
 */
export const feedbackUrl = (repo: string, report: string) =>
  `${repo}/issues/new?title=${encodeURIComponent(text.testers.issueTitle)}&body=${encodeURIComponent(`${text.testers.issueIntro}\n\n\`\`\`\n${report}\n\`\`\`\n\n${text.testers.issueOutro}\n`)}`

/** What the tester wrote and tapped, plus what they play on. Held on the page only, never saved. */
export type Answers = { note?: string; pushed?: string; device?: string }

/** Where they stalled: a level left unfinished, else the one with the most failed checks. */
export function stalledAt(progress: Progress, among: readonly Level[] = levels) {
  const fails = (id: number) => record(progress, id).failedChecks
  const open = among.filter((level) => record(progress, level.id).started && !record(progress, level.id).passed)
  const list = open.length ? open : among.filter((level) => fails(level.id) > 0)
  return [...list].sort((a, b) => fails(b.id) - fails(a.id))[0]
}

/** Browser and system names only, never the whole user agent. */
export function deviceText(userAgent: string, shell: string, width: number, height: number): string {
  const find = (pairs: [RegExp, string][]) => pairs.find(([pattern]) => pattern.test(userAgent))?.[1]
  const browser = find([[/Edg/, 'Edge'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']])
  const system = find([[/Android/, 'Android'], [/iPhone|iPad/, 'iOS'], [/Windows/, 'Windows'], [/Mac OS/, 'macOS'], [/Linux/, 'Linux']])
  return [shell, browser, system, `${width}x${height}`].filter(Boolean).join(', ')
}

/** `stalled` is the stuck level the feedback card names (null for none), so the report says the same; left out, it is worked out over every level. */
export function buildReport(progress: Progress, { note, pushed, device }: Answers = {}, stalled: Level | null = stalledAt(progress) ?? null): string {
  // Pro's rows join once it has been opened, so a Rookie tester's report reads as before.
  const proPlayed = inSet(levels, 'pro').some((level) => record(progress, level.id).started || record(progress, level.id).passed)
  const rows = (proPlayed ? levels : inSet(levels, 'rookie')).map((level) => {
    const saved = record(progress, level.id)
    const started = saved.started || saved.passed
    const details: string[] = [saved.passed ? text.passed : started ? text.unfinished : text.notStarted]
    if (started) details.push(text.counts(saved.failedChecks, saved.hintsUsed))
    if (saved.passed) {
      details.push(text.reward(xpFor(saved.stars), saved.stars))
      const minutes = minutesTaken(saved)
      if (minutes !== null) details.push(`${text.took} ${text.minutes(minutes)}`)
    }
    return `${levelTag(level)}. ${shortTitle(level.title)} | ${details.join(' | ')}`
  })
  const t = text.testers
  // Their words come before the numbers: they are what the reader acts on.
  const typed = note?.replace(/\s+/g, ' ').trim()
  const said = [
    typed && `${t.said.note}: ${typed}`,
    pushed && `${t.said.pushed}: ${pushed}`,
    stalled && `${t.said.stuck}: ${levelTag(stalled)}. ${shortTitle(stalled.title)}`,
    device && `${t.said.device}: ${device}`,
  ].filter((line): line is string => Boolean(line))
  return [
    t.reportTitle,
    ...said,
    `${text.xp}: ${count(progress.xp)}`,
    `${text.streak}: ${count(progress.streak)}`,
    `${text.setupLine}: ${progress.setupDone ? t.practiceDone : t.practiceSkipped}`,
    '',
    ...rows,
  ].join('\n')
}
