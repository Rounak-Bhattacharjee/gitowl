import { useState } from 'react'
import { strings } from '../strings'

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
      {met ? (
        <svg viewBox="0 0 16 16">
          <path d="M3 8.5l3.5 3.5L13 4.5" />
        </svg>
      ) : null}
    </span>
  )
}

export function StoryCard({ report, tasks, keeps }: { report: string; tasks: GoalRow[]; keeps: GoalRow[] }) {
  const [open, setOpen] = useState(false)
  const text = strings.story
  const done = tasks.filter((task) => task.met).length

  return (
    <section className={open ? 'story is-open' : 'story'} aria-labelledby="story-heading">
      <h2 id="story-heading">{text.heading}</h2>
      <button type="button" className="story-toggle" aria-expanded={open} aria-controls="story-body" onClick={() => setOpen(!open)}>
        <span className="story-short">{report}</span>
        <span className="toggle-word">{open ? text.hide : text.show(done, tasks.length)}</span>
      </button>
      <div id="story-body" className="story-body">
        <p>{report}</p>
        <h3>{text.goalsHeading}</h3>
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
            <h3>{text.keepHeading}</h3>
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
    </section>
  )
}
