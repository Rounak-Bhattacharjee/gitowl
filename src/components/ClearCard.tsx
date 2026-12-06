import { strings } from '../strings'
import { Dialog } from './Dialog'

type Props = { debrief: string; steps: readonly string[]; onClose: () => void; onReplay: () => void; onNext?: () => void; onLogbook?: () => void }

/** What happened and how to do it for real. Stands in for the stage-clear screen until that screen is built. */
export function ClearCard({ debrief, steps, onClose, onReplay, onNext, onLogbook }: Props) {
  const text = strings.result
  return (
    <Dialog label={text.heading} closeLabel={text.close} onClose={onClose}>
      <h2>{text.heading}</h2>
      <section className="debrief">
        <h3>{text.debriefHeading}</h3>
        <p>{debrief}</p>
      </section>
      <details className="real">
        <summary>{text.realSummary}</summary>
        <p>{text.realBody}</p>
        <ol>
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </details>
      {!onNext && <p className="learn">{text.last}</p>}
      <div className="card-actions">
        <button type="button" className="button quiet" onClick={onReplay}>
          {text.replay}
        </button>
        {onNext && (
          <button type="button" className="button primary" autoFocus onClick={onNext}>
            {text.next}
          </button>
        )}
        {onLogbook && (
          <button type="button" className="button primary" autoFocus onClick={onLogbook}>
            {strings.logbook.title}
          </button>
        )}
      </div>
    </Dialog>
  )
}
