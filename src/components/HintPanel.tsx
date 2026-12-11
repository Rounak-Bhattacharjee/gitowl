import { useRef, useState } from 'react'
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
  /** Phone: opens the picture, where the hint's folder or area is lit. */
  onPicture?: () => void
}

/** The newest hint (or an earlier one on request), inside the terminal, just above the command line. */
export function HintPanel({ hints, shown, nudge, showSetup, onNext, onClose, onPicture }: Props) {
  const text = strings.hints
  // An earlier hint the player went back to; otherwise the newest one.
  const [back, setBack] = useState<number>()
  const previous = useRef<HTMLButtonElement>(null)
  const at = back ?? shown
  const hint = hints[at - 1]
  if (!hint) return null
  const forward = () => {
    // The last step removes this button, so focus moves to the one that stays.
    if (at + 1 === hints.length) previous.current?.focus()
    if (at < shown) return setBack(at + 1 === shown ? undefined : at + 1)
    onNext()
  }
  return (
    <section className="tip" aria-label={text.label}>
      <span className="tip-badge">
        <Icon name="bulb" />
      </span>
      <h3>{text.count(at)}</h3>
      <div className="tip-side">
        <button type="button" className="tip-close hit" aria-label={text.close} title={text.close} onClick={onClose}>
          <Icon name="x" />
        </button>
      </div>
      <div className="tip-body" aria-live="polite">
        <p>{at === 1 && nudge ? nudge : hint.text}</p>
        {onPicture && <button type="button" className="tip-picture" onClick={onPicture}>{text.showPicture}</button>}
        {showSetup && <a className="text-link" href="#/setup/github/8">{strings.logbook.practice}</a>}
        {/* Hints 1 and 2 explain in words; only the full answer shows the commands. */}
        {at === hints.length && hint.commands && <pre>{hint.commands.join('\n')}</pre>}
      </div>
      {(shown > 1 || shown < hints.length) && (
        <div className="tip-foot">
          {shown > 1 && (
            <button ref={previous} type="button" className="tip-back hit" aria-disabled={at === 1} onClick={() => at > 1 && setBack(at - 1)}>
              {text.previous}
            </button>
          )}
          {at < hints.length && (
            <button type="button" className="tip-next hit" onClick={forward}>
              {text.next}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
