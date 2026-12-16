import type { ShellId } from '../engine/types'
import type { Level } from '../levels'
import { strings } from '../strings'
import { ConceptCard } from './ConceptCard'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { LearningPoint } from './LearningPoint'
import { Marked } from './Marked'
import { Stars } from './Stars'

/** Mia's note, as the level opens: the ask, the idea behind it, and what counts as done. */
type Props = {
  level: Level
  /** Its number within its set. */
  number: number
  /** The player's shell, so the card can warn where it behaves differently. */
  shell: ShellId
  title: string
  attempt?: number
  /** Which goals are met right now, in the level's order. Only while playing. */
  met?: readonly boolean[]
  /** Best stars, when the level was already passed on arrival: the card says so instead of counting attempts. */
  passedStars?: number
  onClose: () => void
  /** Opened again mid-level, only to read: the button just closes. */
  reading?: boolean
}

export function LevelNote({ number, level, shell, title, attempt, met, passedStars, onClose, reading }: Props) {
  const text = strings.note
  const passed = passedStars !== undefined
  const notice = level.shellNotes?.[shell]?.notice
  const groups = [
    { heading: text.goals, rows: level.goals.map((goal, index) => ({ ...goal, done: !!met?.[index] })).filter((goal) => !goal.keep) },
    { heading: text.keep, rows: level.goals.map((goal, index) => ({ ...goal, done: !!met?.[index] })).filter((goal) => goal.keep) },
  ]
  return (
    <Dialog label={text.label(number)} closeLabel={text.close} onClose={onClose} className="card level-note">
      {/* The same band as the homepage's "Where you left off" card. */}
      <p className="note-band">
        <span>{text.band(number)}</span>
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
          <p><Marked text={level.note} /></p>
        </div>
      </div>
      {notice && <LearningPoint text={notice} />}
      {/* Open when the level starts, since this is where the idea is first used; folded when read again mid-level. */}
      {level.concept && <ConceptCard id={level.concept} open={!reading} />}
      {level.learn && (
        <p className="learn">
          {text.learn} <b><Marked text={level.learn} /></b>
        </p>
      )}
      {groups.map(
        ({ heading, rows }) =>
          rows.length > 0 && (
            <div className="done-when" key={heading}>
              <h3>{heading}</h3>
              <ul>
                {rows.map((goal, at) => (
                  <li key={goal.text} className={met && goal.done ? 'is-met' : undefined}>
                    <span className="note-mark" aria-hidden="true">
                      {met && goal.done ? <Icon name="tick" /> : at + 1}
                    </span>
                    {goal.text}
                    {met && <span className="sr-only">{goal.done ? strings.mission.done : strings.mission.notDone}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ),
      )}
      <div className="card-foot">
        <button type="button" className="button primary wide" data-autofocus onClick={onClose}>
          {!reading && !passed && attempt && <Icon name="reset" />}
          {reading ? strings.phone.backToLevel : passed ? text.playAgain : attempt ? text.startAgain : text.start}
        </button>
      </div>
    </Dialog>
  )
}
