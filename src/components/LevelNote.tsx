import type { Level } from '../levels'
import { strings } from '../strings'
import { ConceptCard } from './ConceptCard'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { Stars } from './Stars'

/** Mia's note, as the level opens: the ask, the idea behind it, and what counts as done. */
type Props = {
  level: Level
  title: string
  attempt?: number
  /** Best stars, when the level was already passed on arrival: the card says so instead of counting attempts. */
  passedStars?: number
  onClose: () => void
}

export function LevelNote({ level, title, attempt, passedStars, onClose }: Props) {
  const text = strings.note
  const passed = passedStars !== undefined
  const groups = [
    { heading: text.goals, rows: level.goals.filter((goal) => !goal.keep) },
    { heading: text.keep, rows: level.goals.filter((goal) => goal.keep) },
  ]
  return (
    <Dialog label={text.label(level.id)} closeLabel={text.close} onClose={onClose} className="card level-note">
      {/* The same band as the homepage's "Where you left off" card. */}
      <p className="note-band">
        <span>{text.band(level.id)}</span>
        <span>{strings.header.chapters[level.chapter]}</span>
        {!passed && attempt && <span>{text.attempt(attempt)}</span>}
      </p>
      <div className="note-title">
        <h2>{title}</h2>
        {passed && (
          <p className="note-passed">
            <span className="sr-only">{text.passed}</span>
            <Stars count={passedStars} />
          </p>
        )}
      </div>
      <div className="from">
        <div className="bubble">
          <small>{text.from}</small>
          <p>{level.note}</p>
        </div>
      </div>
      {level.concept && <ConceptCard id={level.concept} />}
      {level.learn && (
        <p className="learn">
          {text.learn} <b>{level.learn}</b>
        </p>
      )}
      {groups.map(
        ({ heading, rows }) =>
          rows.length > 0 && (
            <div className="done-when" key={heading}>
              <h3>{heading}</h3>
              <ul>
                {rows.map((goal, at) => (
                  <li key={goal.text}>
                    <span className="note-mark" aria-hidden="true">
                      {at + 1}
                    </span>
                    {goal.text}
                  </li>
                ))}
              </ul>
            </div>
          ),
      )}
      <div className="card-foot">
        <button type="button" className="button primary wide" data-autofocus onClick={onClose}>
          {!passed && attempt && <Icon name="reset" />}
          {passed ? text.playAgain : attempt ? text.startAgain : text.start}
        </button>
      </div>
    </Dialog>
  )
}
