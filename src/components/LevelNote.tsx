import type { Level } from '../levels'
import { strings } from '../strings'
import { ConceptCard } from './ConceptCard'
import { Dialog } from './Dialog'
import { Icon } from './Icon'

/** Mia's note, as the level opens: the ask, the idea behind it, and what counts as done. */
export function LevelNote({ level, title, attempt, onClose }: { level: Level; title: string; attempt?: number; onClose: () => void }) {
  const text = strings.note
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
        {attempt && <span>{text.attempt(attempt)}</span>}
      </p>
      <h2>{title}</h2>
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
        <button type="button" className="button primary wide" autoFocus onClick={onClose}>
          {attempt && <Icon name="reset" />}
          {attempt ? text.startAgain : text.start}
        </button>
      </div>
    </Dialog>
  )
}
