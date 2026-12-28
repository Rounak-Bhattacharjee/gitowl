import { shortTitle } from '../home'
import { levelNumber, type Level } from '../levels'
import { record, type Progress } from '../progress'
import { strings } from '../strings'
import { Icon } from './Icon'

/** For a returning player: the level they are on, its goals and how far they got. Replaces the sample in the hero. */
export function ResumeCard({ level, progress, done }: { level: Level; progress: Progress; done: number }) {
  const text = strings.home.resume
  const saved = record(progress, level.id)
  const tasks = level.goals.flatMap((goal, index) => (goal.keep ? [] : [{ text: goal.text, index }]))
  const total = tasks.length
  // Older saves keep only a count, so they show the first N as met.
  const isMet = (index: number) => (saved.metGoals.length || !saved.goalsMet ? saved.metGoals.includes(index) : index < saved.goalsMet)
  // One goal at a time, as in the level: the next one still open.
  const next = tasks.find((task) => !isMet(task.index))
  // Its short label, so the box stays on one line. The full sentence is in the level.
  const short = next && (level.pills.find((pill) => pill.goals.includes(next.index))?.label ?? next.text)
  return (
    <figure className="ticket resume" aria-label={text.label}>
      <div className="ticket-band">
        <span>{text.band(levelNumber(level))}</span>
        <span>{strings.header.chapters[level.chapter]}</span>
      </div>
      <div className="ticket-body">
        <p className="ticket-title">{shortTitle(level.title)}</p>
        <p className="ticket-report">{level.report}</p>
        <ol className="resume-goals">
          <li className={next ? undefined : 'is-met'}>
            <span className="resume-mark" aria-hidden="true">{!next && <Icon name="tick" />}</span>
            {next ? short : strings.phone.allMet}
          </li>
        </ol>
        <p className="resume-foot">
          <span>{text.goals(tasks.filter((task) => isMet(task.index)).length, total)}</span>
          <span aria-hidden="true">·</span>
          <span>{text.done(done)}</span>
          {progress.streak > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="resume-streak">
                <Icon name="fire" />
                {text.streak(progress.streak)}
              </span>
            </>
          )}
        </p>
      </div>
    </figure>
  )
}
