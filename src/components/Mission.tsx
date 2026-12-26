import { useTickPop } from '../hooks/useTickPop'
import { splitGoals, type Stage } from '../stage'
import { strings } from '../strings'
import { Icon } from './Icon'

type Props = { title: string; brief: string; stage: Stage; onNote: () => void }

/** The level's title with Mia's note beside it, her one-line story, and the goal in front of you: one at a time, as on a phone. */
export function Mission({ title, brief, stage, onNote }: Props) {
  const text = strings.mission
  const { tasks, keeps } = splitGoals(stage)
  const done = tasks.filter((goal) => goal.met).length
  const current = tasks.find((goal) => !goal.met)
  const mark = useTickPop(!current)
  return (
    <section className="mission" aria-labelledby="mission-title">
      <div className="mission-copy">
        <div className="mission-head">
          <h1 id="mission-title">{title}</h1>
          <button type="button" className="note-button hit" onClick={onNote}>
            <Icon name="note" />
            {text.noteButton}
          </button>
        </div>
        {/* The story: who and what happened. What to do lives in Goals. */}
        <p className="brief">{brief}</p>
      </div>
      <div className="done-when-row">
        {/* Seen: goals done of all. Heard: the heading, then the same count from #goals-count. */}
        <h2 id="goals-label" className="done-label">
          <span className="sr-only">{text.doneWhen}</span>
          <span aria-hidden="true">{text.count(done, tasks.length)}</span>
        </h2>
        <ul className="goals" aria-labelledby="goals-label" aria-describedby="goals-count">
          <li className={current ? 'goal' : 'goal is-met'}>
            <span ref={mark} className="goal-mark" aria-hidden="true">{!current && <Icon name="tick" />}</span>
            {current ? current.text : strings.phone.allMet}
          </li>
          {keeps.map((goal) => (
            <li key={goal.text} className={goal.met ? 'goal' : 'goal is-broken'}>
              <span className="goal-mark" aria-hidden="true">
                <Icon name={goal.met ? 'lock' : 'x'} />
              </span>
              {goal.text}
              <span className="sr-only">{goal.met ? text.kept : text.broken}</span>
            </li>
          ))}
        </ul>
        <span id="goals-count" className="sr-only">
          {text.goals(done, tasks.length)}
        </span>
      </div>
    </section>
  )
}
