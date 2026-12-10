import type { PillRow } from '../stage'
import { strings } from '../strings'
import { Icon } from './Icon'

type Props = { title: string; brief: string; pills: readonly PillRow[]; onNote: () => void; level: number; onLevels: (opener: HTMLElement) => void; onHint: () => void; onCheck: () => void }

/** The level's title with Mia's note beside it, her one-line story, and what counts as done. */
export function Mission({ title, brief, pills, onNote, level, onLevels, onHint, onCheck }: Props) {
  const text = strings.mission
  return (
    <section className="mission" aria-labelledby="mission-title">
      <div className="mission-copy">
        <div className="mission-head">
          <h1 id="mission-title">{title}</h1>
          <button type="button" className="note-button hit" onClick={onNote}>
            <Icon name="note" />
            {text.noteButton}
          </button>
          {/* Phones only: the bottom bar has no room for the level steps. */}
          <button type="button" className="note-button level-open hit" aria-haspopup="dialog" aria-label={strings.levelList.open(level)} onClick={(event) => onLevels(event.currentTarget)}>
            {strings.levelList.button(level)}
            <Icon name="down" />
          </button>
          {/* Touch, while typing: the bar below is under the keyboard. Pressing these keeps the keyboard up. */}
          <button type="button" className="note-button typing-only" onPointerDown={(event) => event.preventDefault()} onClick={onHint}>
            {strings.bar.hint}
          </button>
          <button type="button" className="note-button typing-only is-primary" onPointerDown={(event) => event.preventDefault()} onClick={onCheck}>
            {strings.bar.check}
          </button>
        </div>
        {/* The story: who and what happened. What to do lives in Done when. */}
        <p className="brief">{brief}</p>
      </div>
      <div className="done-when-row">
        <h2 id="goals-label" className="done-label">
          {text.doneWhen}
        </h2>
        <ul className="goals" aria-labelledby="goals-label" aria-describedby="goals-count">
          {pills.map((pill, index) => (
            <li key={pill.label} className={['goal', pill.met && 'is-met', pill.keep && !pill.met && 'is-broken'].filter(Boolean).join(' ')}>
              {/* A keep rule holds a lock; a task shows its number until it is ticked. */}
              <span className="goal-mark" aria-hidden="true">
                {pill.keep ? <Icon name={pill.met ? 'lock' : 'x'} /> : pill.met ? <Icon name="tick" /> : index + 1}
              </span>
              {pill.label}
              <span className="sr-only">{pill.keep ? (pill.met ? text.kept : text.broken) : pill.met ? text.done : text.notDone}</span>
            </li>
          ))}
        </ul>
        <span id="goals-count" className="sr-only">
          {text.goals(pills.filter((pill) => pill.met).length, pills.length)}
        </span>
      </div>
    </section>
  )
}
