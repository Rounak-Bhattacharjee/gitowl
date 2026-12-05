import type { Level } from '../levels'
import { strings } from '../strings'
import { ConceptCard } from './ConceptCard'
import { Dialog } from './Dialog'

/** Mia's note, as the level opens: the ask, the idea behind it, and what counts as done. */
export function LevelNote({ level, title, onClose }: { level: Level; title: string; onClose: () => void }) {
  const text = strings.note
  const groups = [
    { heading: text.goals, rows: level.goals.filter((goal) => !goal.keep) },
    { heading: text.keep, rows: level.goals.filter((goal) => goal.keep) },
  ]
  return (
    <Dialog label={text.label(level.id)} closeLabel={text.close} onClose={onClose}>
      <p className="kicker">{strings.header.chapters[level.chapter]}</p>
      <h2>{title}</h2>
      <div className="from">
        <span className="avatar" aria-hidden="true">
          {text.from[0]}
        </span>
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
                {rows.map((goal) => (
                  <li key={goal.text}>{goal.text}</li>
                ))}
              </ul>
            </div>
          ),
      )}
      <button type="button" className="button primary wide" autoFocus onClick={onClose}>
        {text.start}
      </button>
    </Dialog>
  )
}
