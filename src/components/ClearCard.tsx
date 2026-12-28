import { useEffect, useState, type CSSProperties, type SyntheticEvent } from 'react'
import { starsFor } from '../progress'
import { strings } from '../strings'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { FoldedPoint, type Point } from './LearningPoint'
import { Stars } from './Stars'

type Props = {
  id: number
  title: string
  takeaway: string
  /** Why it worked, in full: inside Do it for real, so the first view stays one line. */
  debrief: string
  /** What the player's own shell does differently here, after a mistake or a clean run. */
  point?: Point
  steps: readonly string[]
  hints: number
  /** XP this run actually paid: a replay pays only what a better result adds, so it can be 0. */
  earned: number
  onClose: () => void
  onReplay: () => void
  onNext?: () => void
  /** This pass finished the set: the way forward is its pin. */
  onFinish?: () => void
  /** Last level only: opens the Logbook, where the run can be copied as a report. */
  onLogbook?: () => void
}

/** One burst of pixel squares: a ring around the middle of the screen. */
export const BITS = Array.from({ length: 28 }, (_, index) => {
  const angle = (index / 28) * Math.PI * 2
  const far = 220 + (index % 5) * 50
  return {
    '--x': `${Math.round(Math.cos(angle) * far)}px`,
    '--y': `${Math.round(Math.sin(angle) * far) - 60}px`,
    '--r': `${index % 2 ? 180 : -180}deg`,
  } as CSSProperties
})

/** The XP climbs from 0 once its row is in. Reduced motion, and the first render, show the total. */
function useCountUp(total: number) {
  const [shown, setShown] = useState(total)
  useEffect(() => {
    if (!total || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setShown(0)
    let tick: number | undefined
    const wait = window.setTimeout(() => {
      tick = window.setInterval(() => setShown((now) => Math.min(total, now + 5)), 25)
    }, 800)
    return () => {
      window.clearTimeout(wait)
      window.clearInterval(tick)
    }
  }, [total])
  return shown
}

/** Level clear: a ticket over the level. The win, the reward, one real-world line, then what next. */
/** Scrolls an opened fold's row to the top of the card, smoothly unless motion is reduced. */
function showSteps(event: SyntheticEvent<HTMLDetailsElement>) {
  const fold = event.currentTarget
  if (!fold.open) return
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  fold.querySelector('summary')?.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' })
}

export function ClearCard({ id, title, takeaway, debrief, point, steps, hints, earned, onClose, onReplay, onNext, onFinish, onLogbook }: Props) {
  const text = strings.result
  const stars = starsFor(hints)
  const xp = useCountUp(earned)
  return (
    <Dialog label={text.heading} closeLabel={text.close} onClose={onClose} className="stage-clear">
      {/* The paper: one wrapper, so its shadow follows the punched holes. */}
      <div className="slip">
        <p className="slip-band">{text.level(id, title)}</p>
        <div className="slip-head">
          <h2 className="clear-title">{text.heading}</h2>
          <p className="clear-stars">
            <Stars count={stars} />
          </p>
          <p className="clear-paid">
            <span>{text.hints(hints)}</span>
            <b>{text.xp(xp)}</b>
          </p>
        </div>
        <div className="clear-real">
          <span className="clear-tear" aria-hidden="true" />
          {point && <FoldedPoint {...point} />}
          <h3>{text.realSummary}</h3>
          <p>{takeaway}</p>
          {/* Opened, the steps can reach under the pinned buttons: bring the row that was tapped up into view. */}
          <details onToggle={showSteps}>
            <summary>
              {text.realSteps(steps.length)}
              <Icon name="down" />
            </summary>
            <p>{debrief}</p>
            <p>{text.realBody}</p>
            <ol>
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </details>
        </div>
        <div className="clear-actions">
          {!onNext && !onFinish && <p className="clear-last">{text.last}</p>}
          {onFinish && (
            <button type="button" className="button primary wide" data-autofocus onClick={onFinish}>
              {strings.badge.see}
            </button>
          )}
          {!onFinish && onNext && (
            <button type="button" className="button primary wide" data-autofocus onClick={onNext}>
              {text.next}
            </button>
          )}
          {!onFinish && onLogbook && (
            <button type="button" className="button primary wide" data-autofocus onClick={onLogbook}>
              {strings.logbook.title}
            </button>
          )}
          <button type="button" className="text-link" data-autofocus={onFinish || onNext || onLogbook ? undefined : true} onClick={onReplay}>
            {stars < 3 ? text.retry : text.replay}
          </button>
        </div>
      </div>
      <div className="burst" aria-hidden="true">
        {BITS.map((style, index) => (
          <i key={index} style={style} />
        ))}
      </div>
    </Dialog>
  )
}
