import { strings } from '../strings'
import { Icon } from './Icon'

type Props = { title: string; brief: string; onNote: () => void }

/** The level's title with Mia's note beside it, and her one-line story. The goal is on top of the terminal (GoalStrip). */
export function Mission({ title, brief, onNote }: Props) {
  return (
    <section className="mission" aria-labelledby="mission-title">
      <div className="mission-head">
        <h1 id="mission-title">{title}</h1>
        <button type="button" className="note-button hit" onClick={onNote}>
          <Icon name="note" />
          {strings.mission.noteButton}
        </button>
      </div>
      <p className="brief">{brief}</p>
    </section>
  )
}
