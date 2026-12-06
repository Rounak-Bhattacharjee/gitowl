import { starsFor } from '../progress'
import { strings } from '../strings'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { Stars } from './Stars'

type Props = {
  id: number
  title: string
  takeaway: string
  /** Why it worked, in full: inside Do it for real, so the first view stays one line. */
  debrief: string
  steps: readonly string[]
  hints: number
  /** XP this run actually paid: a replay pays only what a better result adds, so it can be 0. */
  earned: number
  onClose: () => void
  onReplay: () => void
  onNext?: () => void
  /** Last level only: opens the Logbook, where the run can be copied as a report. */
  onLogbook?: () => void
}

/** Stage clear: one thing per row. The win, the reward, one real-world line, then what next.
 *  Do it for real is the one card on the screen (the homepage promises it); its steps open with a tap. */
export function ClearCard({ id, title, takeaway, debrief, steps, hints, earned, onClose, onReplay, onNext, onLogbook }: Props) {
  const text = strings.result
  const stars = starsFor(hints)
  return (
    <Dialog label={text.heading} closeLabel={text.close} onClose={onClose} className="stage-clear">
      <p className="clear-level">{text.level(id, title)}</p>
      <h2 className="clear-title">{text.heading}</h2>
      <p className="clear-stars">
        <Stars count={stars} />
      </p>
      <ul className="clear-chips">
        <li className="is-xp">
          <Icon name="coin" />
          {text.xp(earned)}
        </li>
        <li>{text.hints(hints)}</li>
      </ul>
      <details className="clear-real">
        <summary>
          <b>{text.realSummary}</b>
          <span>{takeaway}</span>
          <small>{text.realSteps(steps.length)}</small>
        </summary>
        <p className="clear-why">{debrief}</p>
        <p>{text.realBody}</p>
        <ol>
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </details>
      {!onNext && <p className="clear-last">{text.last}</p>}
      <div className="clear-actions">
        {onNext && (
          <button type="button" className="sticker-btn is-primary is-big" data-autofocus onClick={onNext}>
            {text.next}
          </button>
        )}
        {onLogbook && (
          <button type="button" className="sticker-btn is-primary is-big" data-autofocus onClick={onLogbook}>
            {strings.logbook.title}
          </button>
        )}
        <button type="button" className="sticker-btn is-big" data-autofocus={onNext || onLogbook ? undefined : true} onClick={onReplay}>
          {stars < 3 ? text.retry : text.replay}
        </button>
      </div>
    </Dialog>
  )
}
