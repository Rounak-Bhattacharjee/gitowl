import type { Hint } from '../levels'
import { strings } from '../strings'
import { Icon } from './Icon'

type Props = {
  hints: readonly Hint[]
  shown: number
  /** Replaces hint 1's text with words about where the player stands right now. */
  nudge?: string
  showSetup?: boolean
  onNext: () => void
  onClose: () => void
}

/** The newest hint, inside the terminal, just above the command line. */
export function HintPanel({ hints, shown, nudge, showSetup, onNext, onClose }: Props) {
  const text = strings.hints
  const hint = hints[shown - 1]
  if (!hint) return null
  return (
    <section className="tip" aria-label={text.label}>
      <span className="tip-badge">
        <Icon name="bulb" />
      </span>
      <h3>{text.count(shown)}</h3>
      <div className="tip-side">
        {shown < hints.length && (
          <button type="button" className="tip-next hit" onClick={onNext}>
            {text.next}
          </button>
        )}
        <button type="button" className="tip-close hit" aria-label={text.close} title={text.close} onClick={onClose}>
          <Icon name="x" />
        </button>
      </div>
      <div className="tip-body" aria-live="polite">
        <p>{shown === 1 && nudge ? nudge : hint.text}</p>
        {showSetup && <a className="text-link" href="#/setup/github/8">{strings.logbook.practice}</a>}
        {/* Hints 1 and 2 explain in words; only the full answer shows the commands. */}
        {shown === hints.length && hint.commands && <pre>{hint.commands.join('\n')}</pre>}
      </div>
    </section>
  )
}
