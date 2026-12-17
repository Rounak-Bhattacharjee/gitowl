import { useEffect, useId, useState, type CSSProperties } from 'react'
import type { Lesson } from '../levels/types'
import type { ShellId } from '../engine/types'
import { strings } from '../strings'
import { Icon } from './Icon'
import { Marked } from './Marked'

/** `typed` is the command that bit; without it the run was clean, and `used` says whether the right way was taken. */
export type Point = { lesson: Lesson; shell: ShellId; typed?: string; used: boolean }

/** Six dots leave the spark once, as the reason lands. Decoration only. */
const SPARKS = [0, 60, 120, 180, 240, 300]

function Spark() {
  return (
    <span className="point-spark" aria-hidden="true">
      <svg viewBox="0 0 16 16">
        <path d="M8 0l1.8 5.2L15 7l-5.2 1.8L8 14 6.2 8.8 1 7l5.2-1.8z" />
      </svg>
      {SPARKS.map((angle) => (
        <i key={angle} style={{ '--a': angle } as CSSProperties} />
      ))}
    </span>
  )
}

/** Which terminal this is about, in the player's own words for it. */
function Chip({ shell }: { shell: ShellId }) {
  return <span className="point-chip">{strings.starter.shellShort[shell]}</span>
}

/** The fix types itself in. Screen readers get the line whole. */
function Typed({ text, from }: { text: string; from: number }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {Array.from(text, (letter, at) => (
          <span key={at} className="ch" style={{ '--i': from + at } as CSSProperties}>
            {letter}
          </span>
        ))}
      </span>
    </>
  )
}

/** What didn't work, what does, and why. The card and the sheet share it; the sheet only dresses it differently. */
function Lines({ lesson, typed, sheet }: Point & { sheet?: boolean }) {
  const words = strings.lesson
  const lines = lesson.right(typed ?? lesson.example)
  const fix = lines.map((line, at) => (
    <code key={line}>
      <Typed text={line} from={lines.slice(0, at).join('').length} />
    </code>
  ))
  const why = (
    <p className="point-why point-later">
      <Marked text={typed === undefined ? lesson.worked : lesson.why} />
    </p>
  )
  return (
    <>
      <div className="point-fix">
        {sheet && <Spark />}
        {typed !== undefined && (
          <p className="point-row point-bad">
            <Icon name="x" />
            <span className="sr-only">{words.wrong}</span>
            <code>{typed.trim()}</code>
          </p>
        )}
        <div className="point-row point-good">
          <Icon name="tick" />
          <span className="sr-only">{words.right}</span>
          <div>{fix}</div>
        </div>
      </div>
      {why}
    </>
  )
}

const otherText = ({ lesson, typed }: Point) => (typed === undefined ? lesson.otherClean : lesson.other)

/** In play, the moment it bites: over the terminal, or as a sheet on phone and tablet. */
export function LearningPoint({ onClose, onSwitch, sheet, ...point }: Point & { onClose: () => void; onSwitch: () => void; sheet?: boolean }) {
  const words = strings.lesson
  const [live, setLive] = useState(true)
  const [more, setMore] = useState(false)
  const moreId = useId()
  // Any key finishes the motion at once: nothing animates while the player types.
  useEffect(() => {
    const finish = () => setLive(false)
    // Listening a tick late: the Enter that raised the card is still travelling up to the window.
    const wait = window.setTimeout(() => window.addEventListener('keydown', finish))
    return () => {
      window.clearTimeout(wait)
      window.removeEventListener('keydown', finish)
    }
  }, [])
  // Over the terminal Escape puts it away. The sheet is a dialog and has its own.
  useEffect(() => {
    if (sheet) return
    const away = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', away)
    return () => window.removeEventListener('keydown', away)
  }, [sheet, onClose])
  return (
    <section className={`point${sheet ? ' is-sheet' : ''}${live ? ' is-live' : ''}`} aria-label={words.heading} role="alert">
      <div className="point-head">
        {sheet ? (
          <>
            <h2>{words.heading}</h2>
            <Chip shell={point.shell} />
          </>
        ) : (
          <>
            <Spark />
            <h3>{words.heading}</h3>
            <Chip shell={point.shell} />
          </>
        )}
      </div>
      <Lines {...point} sheet={sheet} />
      {sheet && (
        <button type="button" className="point-toggle" aria-expanded={more} aria-controls={moreId} onClick={() => setMore(!more)}>
          {words.other}
        </button>
      )}
      {more && (
        <div id={moreId} className="point-more">
          <p>
            <Marked text={otherText(point)} />
          </p>
          <button type="button" className="text-link hit" onClick={onSwitch}>
            {words.switch}
          </button>
        </div>
      )}
      {sheet ? (
        <div className="hint-nav">
          <button type="button" className="button primary" data-autofocus onClick={onClose}>
            {words.done}
          </button>
        </div>
      ) : (
        <div className="point-foot point-later">
          <button type="button" className="point-done" onClick={onClose}>
            {words.done}
          </button>
          <button type="button" className="point-toggle" aria-expanded={more} aria-controls={moreId} onClick={() => setMore(!more)}>
            {words.other}
            <Icon name="down" />
          </button>
        </div>
      )}
    </section>
  )
}

/** Afterwards, on Mia's note and Level clear: still, and folded unless asked to stand open. */
export function FoldedPoint({ open, ...point }: Point & { open?: boolean }) {
  const words = strings.lesson
  return (
    <details className="point-fold" open={open}>
      <summary>
        <h3>{point.typed !== undefined ? words.heading : point.used ? words.worked : words.know}</h3>
        <Chip shell={point.shell} />
        <Icon name="down" />
      </summary>
      <Lines {...point} sheet />
      <details className="point-other point-later">
        <summary>{words.other}</summary>
        <p>
          <Marked text={otherText(point)} />
        </p>
      </details>
    </details>
  )
}
