import { useTickPop } from '../hooks/useTickPop'
import { splitGoals, type Stage } from '../stage'
import { strings } from '../strings'
import { Icon } from './Icon'

/** One square a goal: done ones green, the next one long. One goal needs no counting. Decorative: the count is in words beside it. */
export function Pips({ done, total }: { done: number; total: number }) {
  if (total < 2) return null
  return (
    <span className="pips" aria-hidden="true">
      {Array.from({ length: total }, (_, at) => (
        <i key={at} className={at < done ? 'is-on' : at === done ? 'is-now' : undefined} />
      ))}
    </span>
  )
}

/** The goal in front of you, on top of the terminal where you type. One at a time, as on a phone, with any rule to keep under it. */
export function GoalStrip({ stage }: { stage: Stage }) {
  const text = strings.mission
  const { tasks, keeps } = splitGoals(stage)
  const done = tasks.filter((goal) => goal.met).length
  const current = tasks.find((goal) => !goal.met)
  const mark = useTickPop(!current)
  return (
    <div className={current ? 'goal-strip' : 'goal-strip is-met'}>
      {/* Seen: squares and a short label. Heard: the heading, then the count from #goals-count. */}
      <h2 id="goals-label" className="goal-label">
        <span className="sr-only">{text.doneWhen}</span>
        <Pips done={done} total={tasks.length} />
        {!current && <span ref={mark} className="goal-mark" aria-hidden="true"><Icon name="tick" /></span>}
        <span aria-hidden="true">{current ? text.next(tasks.length) : text.allDone}</span>
      </h2>
      <ul aria-labelledby="goals-label" aria-describedby="goals-count">
        <li className="goal">{current ? current.text : strings.phone.allMet}</li>
        {keeps.map((goal) => (
          <li key={goal.text} className={goal.met ? 'goal-keep' : 'goal-keep is-broken'}>
            <Icon name={goal.met ? 'lock' : 'x'} />
            {goal.text}
            <span className="sr-only">{goal.met ? text.kept : text.broken}</span>
          </li>
        ))}
      </ul>
      <span id="goals-count" className="sr-only">
        {text.goals(done, tasks.length)}
      </span>
    </div>
  )
}
