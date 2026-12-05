import type { PillRow } from '../stage'
import { strings } from '../strings'
import { Icon } from './Icon'

type Props = { title: string; brief: string; pills: readonly PillRow[]; onNote: () => void }

/** The level's title, brief and goals, above the terminal and the picture. */
export function Mission({ title, brief, pills, onNote }: Props) {
  const text = strings.mission
  return (
    <section className="mission" aria-labelledby="mission-title">
      <div className="mission-copy">
        <h1 id="mission-title">{title}</h1>
        <div className="brief">
          <p>{brief}</p>
          <button type="button" className="note-button hit" onClick={onNote}>
            <Icon name="note" />
            {text.noteButton}
          </button>
        </div>
      </div>
      <ul className="goals" aria-label={text.goals(pills.filter((pill) => pill.met).length, pills.length)}>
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
    </section>
  )
}
