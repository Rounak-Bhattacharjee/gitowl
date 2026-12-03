import { useEffect, useRef } from 'react'
import { strings } from '../strings'
import type { GoalRow } from './StoryCard'

type Props = {
  result: 'clear' | 'open'
  debrief: string
  tasks: GoalRow[]
  keeps: GoalRow[]
  /** Undefined on the last level. */
  onNext?: () => void
}

/** What Check it found. Stands in for the stage-clear screen until that screen is built. */
export function ResultPanel({ result, debrief, tasks, keeps, onNext }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const text = strings.result

  // Move focus to the result, so keyboard and screen-reader players land on it.
  useEffect(() => heading.current?.focus(), [result])

  if (result === 'clear')
    return (
      <section className="result is-clear" aria-labelledby="result-heading">
        <h2 id="result-heading" ref={heading} tabIndex={-1}>
          {text.clearHeading}
        </h2>
        <h3>{text.debriefHeading}</h3>
        <p>{debrief}</p>
        {onNext ? (
          <button type="button" className="button" onClick={onNext}>
            {text.next}
          </button>
        ) : (
          <p>{text.last}</p>
        )}
      </section>
    )

  const open = tasks.filter((task) => !task.met)
  const broken = keeps.filter((rule) => !rule.met)
  return (
    <section className="result is-open" aria-labelledby="result-heading">
      <h2 id="result-heading" ref={heading} tabIndex={-1}>
        {text.openHeading}
      </h2>
      {broken.length > 0 && <p>{text.brokenKeep}</p>}
      {open.length > 0 && (
        <>
          <p>{text.openBody}</p>
          <ul>
            {open.map((task) => (
              <li key={task.text}>{task.text}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
