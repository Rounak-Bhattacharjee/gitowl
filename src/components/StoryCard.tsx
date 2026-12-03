import { useState } from 'react'
import { strings } from '../strings'

export function StoryCard() {
  const [open, setOpen] = useState(false)
  const text = strings.story
  const level = strings.l6

  return (
    <section className={open ? 'story is-open' : 'story'} aria-labelledby="story-heading">
      <h2 id="story-heading">{text.heading}</h2>
      <button type="button" className="story-toggle" aria-expanded={open} aria-controls="story-body" onClick={() => setOpen(!open)}>
        <span>{level.short}</span>
        <span className="toggle-word">{open ? text.hide : text.show(0, level.goals.length)}</span>
      </button>
      <div id="story-body" className="story-body">
        <p>{level.report}</p>
        <h3>{text.goalsHeading}</h3>
        <ul className="goals">
          {level.goals.map((goal) => (
            <li key={goal}>
              <span className="tick" aria-hidden="true" />
              <span className="sr-only">{text.notDone} </span>
              {goal}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
