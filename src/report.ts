// The text a tester copies. Totals and per-level results only: never a typed command, a name or a file.
import { shortTitle } from './home'
import { levels } from './levels'
import { minutesTaken, record, xpFor, type Progress } from './progress'
import { strings } from './strings'

const text = strings.logbook

export function buildReport(progress: Progress): string {
  const rows = levels.map((level) => {
    const saved = record(progress, level.id)
    const started = saved.started || saved.passed
    const details: string[] = [saved.passed ? text.passed : started ? text.unfinished : text.notStarted]
    if (started) details.push(text.counts(saved.failedChecks, saved.hintsUsed))
    if (saved.passed) {
      details.push(text.reward(xpFor(saved.stars), saved.stars))
      const minutes = minutesTaken(saved)
      if (minutes !== null) details.push(`${text.took} ${text.minutes(minutes)}`)
    }
    return `${level.id}. ${shortTitle(level.title)} | ${details.join(' | ')}`
  })
  const stars = levels.reduce((sum, level) => sum + (record(progress, level.id).passed ? record(progress, level.id).stars : 0), 0)
  return [
    text.testers.reportTitle,
    `${text.xp} — ${progress.xp}`,
    `${text.stars} — ${stars}`,
    `${text.streak} — ${progress.streak}`,
    `${text.setupLine} — ${progress.setupDone ? 'done' : 'skipped'}`,
    '',
    ...rows,
  ].join('\n')
}
