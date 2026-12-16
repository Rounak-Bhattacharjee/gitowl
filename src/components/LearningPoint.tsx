import { strings } from '../strings'
import { Icon } from './Icon'
import { Marked } from './Marked'

/** A thing worth remembering, on the same yellow card as a hint. With onClose it is in play; without, part of a note. */
export function LearningPoint({ text, onClose, sheet }: { text: string; onClose?: () => void; sheet?: boolean }) {
  const words = strings.lesson
  // Phone and tablet: the same layout as the hint sheet, under the dialog's own close button.
  if (sheet)
    return (
      <section className="hint-sheet" aria-label={words.heading}>
        <h2>{words.heading}</h2>
        <div>
          <p>
            <Marked text={text} />
          </p>
        </div>
        <div className="hint-nav">
          <button type="button" className="button primary" data-autofocus onClick={onClose}>
            {words.done}
          </button>
        </div>
      </section>
    )
  return (
    <section className="tip lesson" aria-label={words.heading} role={onClose ? 'alert' : undefined}>
      <span className="tip-badge">
        <Icon name="bulb" />
      </span>
      <h3>{words.heading}</h3>
      {onClose && (
        <div className="tip-side">
          <button type="button" className="tip-close hit" aria-label={words.close} title={words.close} onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
      )}
      <div className="tip-body">
        <p>
          <Marked text={text} />
        </p>
      </div>
      {onClose && (
        <div className="tip-foot">
          <button type="button" className="tip-next hit" onClick={onClose}>
            {words.done}
          </button>
        </div>
      )}
    </section>
  )
}
