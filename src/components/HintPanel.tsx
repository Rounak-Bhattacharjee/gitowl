import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { PUSH_LEVEL, type Hint } from '../levels'
import { strings } from '../strings'
import { NAMED_ART } from '../pixelArt'
import { Icon } from './Icon'
import { ThickPiece } from './Piece'

/** The commands, file names and flags in a hint, set apart so they do not drown in the sentence. */
const CODE = /(git (?:init|status|add|commit|log|diff|branch|switch|checkout|merge|reset|restore|remote|push)\b|cd \.\.|\b(?:pwd|ls|cd|mkdir|touch|echo|cat|mv|rm|New-Item)\b|[\w-]+(?:\/[\w.-]+)+|\b[\w-]+\.(?:md|txt|html|css|js)\b|(?<![\w-])--?[a-z][\w-]*)/g
function withCode(text: string): ReactNode {
  return text.split(CODE).map((part, at) => (at % 2 ? <code key={at}>{part}</code> : <Fragment key={at}>{part}</Fragment>))
}

type Props = {
  hints: readonly Hint[]
  shown: number
  showSetup?: boolean
  /** Every goal is met: only hint 1 ("press Check it") shows. */
  done?: boolean
  onNext: () => void
  onClose: () => void
  /** Phone: opens the picture, where the hint's folder or area is lit. */
  onPicture?: () => void
  /** Phone and tablet: a sheet over the level, with big Previous and Next buttons. */
  sheet?: boolean
}

/** The newest hint (or an earlier one on request), inside the terminal, just above the command line. */
export function HintPanel({ hints, shown, showSetup, done, onNext, onClose, onPicture, sheet }: Props) {
  const text = strings.hints
  // An earlier hint the player went back to; otherwise the newest one.
  const [back, setBack] = useState<number>()
  const previous = useRef<HTMLButtonElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const at = done ? 1 : (back ?? shown)
  const hint = hints[at - 1]
  // Every hint starts at its first line. One too long for the window scrolls, and then the keyboard has to reach it (Safari does not do that by itself).
  useLayoutEffect(() => {
    const box = body.current
    if (!box) return
    box.scrollTop = 0
    if (box.scrollHeight > box.clientHeight + 1) box.tabIndex = 0
    else box.removeAttribute('tabindex')
  }, [hint])
  if (!hint) return null
  const forward = () => {
    // The last step removes this button, so focus moves to the one that stays.
    if (at + 1 === hints.length) previous.current?.focus()
    if (at < shown) return setBack(at + 1 === shown ? undefined : at + 1)
    onNext()
  }
  if (sheet)
    return (
      <section className="hint-sheet" aria-label={text.label}>
        <h2>{text.count(at)}</h2>
        <div aria-live="polite">
          <p>{withCode(hint.text)}</p>
          {at === hints.length && !done && !!hint.commands?.length && <pre>{hint.commands.join('\n')}</pre>}
          {onPicture && <button type="button" className="tip-picture" onClick={onPicture}>{text.showPicture}</button>}
          {showSetup && <a className="text-link" href={`#/setup/github/${PUSH_LEVEL.id}`}>{strings.logbook.practice}</a>}
        </div>
        <div className="hint-nav">
          {shown > 1 && !done && (
            <button type="button" className="button" disabled={at === 1} onClick={() => at > 1 && setBack(at - 1)}>
              {text.previous}
            </button>
          )}
          {at < hints.length && !done ? (
            <button type="button" className="button primary" data-autofocus onClick={forward}>
              {text.next}
            </button>
          ) : (
            <button type="button" className="button primary" data-autofocus onClick={onClose}>
              {text.done}
            </button>
          )}
        </div>
      </section>
    )
  return (
    <section className="tip" aria-label={text.label}>
      <span className="tip-badge" aria-hidden="true">
        <ThickPiece rows={NAMED_ART.bulb} className="hint-piece" />
      </span>
      <h3>{text.count(at)}</h3>
      <div className="tip-side">
        <button type="button" className="tip-close hit" aria-label={text.close} title={text.close} onClick={onClose}>
          <Icon name="x" />
        </button>
      </div>
      <div ref={body} className="tip-body" aria-live="polite">
        <p>{hint.text}</p>
        {onPicture && <button type="button" className="tip-picture" onClick={onPicture}>{text.showPicture}</button>}
        {showSetup && <a className="text-link" href={`#/setup/github/${PUSH_LEVEL.id}`}>{strings.logbook.practice}</a>}
        {/* Hints 1 and 2 explain in words; only the full answer shows the commands. */}
        {at === hints.length && !done && !!hint.commands?.length && <pre>{hint.commands.join('\n')}</pre>}
      </div>
      {!done && (
        <div className="tip-foot">
          {shown > 1 && (
            <button ref={previous} type="button" className="tip-back hit" aria-disabled={at === 1} onClick={() => at > 1 && setBack(at - 1)}>
              {text.previous}
            </button>
          )}
          {at < hints.length ? (
            <button type="button" className="tip-next hit" onClick={forward}>
              {text.next}
            </button>
          ) : (
            <button type="button" className="tip-next hit" onClick={onClose}>
              {text.gotIt}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
