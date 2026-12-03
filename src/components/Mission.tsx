import { useState } from 'react'
import { strings } from '../strings'
import { ResultPanel } from './ResultPanel'

export type GoalRow = { text: string; met: boolean }

/** Tasks get a box that fills with a tick. Keep rules get a lock while they hold, and a cross once broken. */
function Mark({ met, keep }: { met: boolean; keep?: boolean }) {
  if (keep)
    return (
      <span className={met ? 'tick is-keep' : 'tick is-broken'} aria-hidden="true">
        <svg viewBox="0 0 16 16">{met ? <path d="M4.5 7.5h7v6h-7zM6 7.5V5a2 2 0 014 0v2.5" /> : <path d="M4 4l8 8M12 4l-8 8" />}</svg>
      </span>
    )
  return (
    <span className={met ? 'tick is-met' : 'tick'} aria-hidden="true">
      {met && (
        <svg viewBox="0 0 16 16">
          <path d="M3 8.5l3.5 3.5L13 4.5" />
        </svg>
      )}
    </span>
  )
}

type Props = {
  id: number
  title: string
  report: string
  tasks: GoalRow[]
  keeps: GoalRow[]
  debrief: string
  checked?: 'clear' | 'open'
  onCheck: () => void
  onNext?: () => void
  /** The level's concept card title, to reopen it. */
  concept?: string
  onConcept: () => void
}

/** The level's story, its goals and Check it, in one band above the terminal and the picture. */
export function Mission({ id, title, report, tasks, keeps, debrief, checked, onCheck, onNext, concept, onConcept }: Props) {
  const [open, setOpen] = useState(false)
  const text = strings.story
  const done = tasks.filter((task) => task.met).length
  // A result is always shown, even when the band is folded on a phone.
  const expanded = open || !!checked

  return (
    <section className={expanded ? 'mission is-open' : 'mission'} aria-labelledby="mission-title">
      <div className="mission-head">
        <p className="mission-level">{strings.mission.level(id)}</p>
        <h1 id="mission-title">{title.replace(/^Level \d+: /, '')}</h1>
        {concept && (
          <button type="button" className="text-button concept-link" onClick={onConcept}>
            {concept}
          </button>
        )}
      </div>
      <button type="button" className="mission-toggle" aria-expanded={expanded} aria-controls="mission-body" onClick={() => setOpen(!open)}>
        <span className="mission-short">{report}</span>
        <span className="toggle-word">{expanded ? text.hide : text.show(done, tasks.length)}</span>
      </button>
      <div id="mission-body" className="mission-body">
        <p className="mission-report">{report}</p>
        <div className="mission-goals">
          <h2>{text.goalsHeading}</h2>
          <ul className="goals">
            {tasks.map((goal) => (
              <li key={goal.text}>
                <Mark met={goal.met} />
                <span className="sr-only">{goal.met ? text.done : text.notDone} </span>
                {goal.text}
              </li>
            ))}
          </ul>
          {keeps.length > 0 && (
            <>
              <h2>{text.keepHeading}</h2>
              <ul className="goals">
                {keeps.map((rule) => (
                  <li key={rule.text}>
                    <Mark met={rule.met} keep />
                    <span className="sr-only">{rule.met ? text.kept : text.broken} </span>
                    {rule.text}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
      <button type="button" className="button mission-check" onClick={onCheck}>
        {strings.actions.check}
      </button>
      {checked && <ResultPanel result={checked} debrief={debrief} tasks={tasks} keeps={keeps} onNext={onNext} />}
    </section>
  )
}
