import type { Level } from '../levels'
import { strings } from '../strings'
import { ConceptCard, NewWords } from './ConceptCard'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { FoldedPoint, type Point } from './LearningPoint'
import { Marked } from './Marked'
import { Stars } from './Stars'

/** Mia's note, as the level opens: the ask, the idea behind it, and what counts as done. */
type Props = {
  level: Level
  /** Its number within its set. */
  number: number
  /** Set once the player has run into their shell's own behaviour here: the note then recalls it. */
  point?: Point
  title: string
  attempt?: number
  /** Which goals are met right now, in the level's order. Only while playing. */
  met?: readonly boolean[]
  /** Best stars, when the level was already passed on arrival: the card says so instead of counting attempts. */
  passedStars?: number
  onClose: () => void
  /** Pro's first level, for a player who hasn't finished Rookie: a way back to it. */
  beginnerTip?: boolean
  /** Opened again mid-level, only to read: the button just closes. */
  reading?: boolean
}

export function LevelNote({ number, level, point, title, attempt, met, passedStars, onClose, reading, beginnerTip }: Props) {
  const text = strings.note
  const passed = passedStars !== undefined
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
      {level.concept && <ConceptCard id={level.concept} />}
      {level.words && <NewWords words={level.words} />}
      {point && <FoldedPoint {...point} open />}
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
        {beginnerTip && (
          <p className="beginner-tip">
            {text.beginner} <a className="text-link" href="#/level/1">{text.startRookie}</a>
          </p>
        )}
      </div>
    </Dialog>
  )
}
