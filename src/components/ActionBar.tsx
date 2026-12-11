import { useEffect, useRef, type ReactNode, type Ref } from 'react'
import type { PillRow } from '../stage'
import { strings } from '../strings'
import { Icon } from './Icon'

type Props = {
  /** The level steps, between Hint and Check it. */
  steps: ReactNode
  pills: readonly PillRow[]
  hintsShown: number
  hintOpen: boolean
  checked?: 'clear' | 'open'
  /** The first goal still open, in full. */
  openGoal?: string
  onHint: () => void
  onCheck: () => void
  onKeepGoing: () => void
  onShowHint: () => void
  onReset: () => void
  onContinue: () => void
  /** Phone and tablet: reset and the picture sit in this bar. */
  onPicture?: () => void
  pictureLabel?: string
  pictureButton?: Ref<HTMLButtonElement>
}

/** One bar for Hint and Check it. It turns red for "Not yet" and green for "Correct". */
export function ActionBar({ steps, pills, hintsShown, hintOpen, checked, openGoal, onHint, onCheck, onKeepGoing, onShowHint, onReset, onContinue, onPicture, pictureLabel, pictureButton }: Props) {
  const text = strings.bar
  const main = useRef<HTMLButtonElement>(null)
  const tasks = pills.filter((pill) => !pill.keep)
  const done = tasks.filter((pill) => pill.met).length
  const broken = pills.some((pill) => pill.keep && !pill.met)
  const ready = pills.every((pill) => pill.met)

  // After Check it, keyboard players land on the way forward.
  useEffect(() => {
    if (checked) main.current?.focus()
  }, [checked])

  if (checked === 'clear')
    return (
      <footer className="bar is-correct">
        <div className="bar-message" role="status">
          <span className="badge">
            <Icon name="tick" />
          </span>
          <div>
            <b>{text.correct}</b>
            <p>{text.correctBody}</p>
          </div>
        </div>
        <button key="next" ref={main} type="button" className="button correct" onClick={onContinue}>
          {text.next}
        </button>
      </footer>
    )

  if (checked === 'open')
    return (
      <footer className="bar is-wrong">
        <div className="bar-message" role="status">
          <span className="badge">
            <Icon name="bang" />
          </span>
          <div>
            <b>{text.notYet}</b>
            <p>{broken ? text.brokenKeep : openGoal && text.open(openGoal)}</p>
          </div>
        </div>
        <button key="other" type="button" className="button quiet other" onClick={broken ? onReset : onShowHint}>
          {broken ? text.reset : text.showHint}
        </button>
        <button key="keep" ref={main} type="button" className="button wrong" onClick={onKeepGoing}>
          {text.keepGoing}
        </button>
      </footer>
    )

  return (
    <footer className="bar">
      <button key="hint" type="button" className={hintOpen ? 'button hint-button is-on' : 'button hint-button'} aria-expanded={hintOpen} onClick={onHint}>
        <Icon name="bulb" />
        {text.hint} <span className="used">{text.used(hintsShown)}</span>
      </button>
      {onPicture && (
        <>
          <button key="reset" type="button" className="button bar-reset" aria-label={strings.terminal.reset} onClick={onReset}>
            <Icon name="reset" />
          </button>
          <button key="picture" ref={pictureButton} type="button" className="button bar-picture" aria-label={pictureLabel} onClick={onPicture}>
            {strings.peek.label}
          </button>
        </>
      )}
      <div className="bar-meter">
        {steps}
        {/* Full screen hides Done when, so the goal count shows here instead of the levels. */}
        <div className="meter" role="img" aria-label={text.meter(done, tasks.length)}>
          {tasks.map((pill, index) => (
            <i key={pill.label} className={index < done ? 'is-on' : undefined} />
          ))}
        </div>
        <p>{ready ? text.allMet : text.count(done, tasks.length)}</p>
      </div>
      <button key="check" type="button" className={ready ? 'button primary check' : 'button quiet check'} onClick={onCheck}>
        {text.check}
      </button>
    </footer>
  )
}
