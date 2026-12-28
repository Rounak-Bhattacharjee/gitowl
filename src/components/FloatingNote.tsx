import { useCallback, useEffect, useRef, useState } from 'react'
import { useNarrow } from '../hooks/useBackClose'
import { useResultLine } from '../hooks/useResultLine'
import { milliseconds, timing } from '../sheetMotion'
import { strings } from '../strings'
import { Icon } from './Icon'

/** `bad`: it did not work, so the note stays until the player closes it. `count` tells two equal results apart. */
type Note = { text: string; bad?: boolean; count: number }

/**
 * Says how a button's action went. Desktop: the result floats, as the buttons and the eye can be far apart. Phone and
 * tablet: it stays in a line under the buttons. `line` goes inside the buttons' box, `float` right after it.
 */
export function useResult(near: React.RefObject<HTMLElement | null>) {
  const phone = useNarrow()
  const [note, show, clear] = useNote()
  const [message, setMessage, messageLine] = useResultLine('')
  return {
    phone,
    say: (result: string, bad = false) => (phone ? setMessage(result) : show(result, bad)),
    line: phone && <p ref={messageLine} className="lb-message" role="status">{message}</p>,
    float: !phone && <FloatingNote note={note} near={near} onClose={clear} />,
  }
}

/** The latest result, and a way to say one. The button that was pressed stays clear of the note. */
function useNote() {
  const [note, setNote] = useState<Note>()
  const say = useCallback((text: string, bad = false) => setNote((old) => ({ text, bad, count: (old?.count ?? 0) + 1 })), [])
  const clear = useCallback(() => setNote((old) => (old?.text ? { ...old, text: '' } : old)), [])
  return [note, say, clear] as const
}

/**
 * A short result that floats at the bottom of a desktop screen: "Saved.", "Imported.". It never takes the focus and never moves
 * the page's layout. A good result leaves by itself, but waits while it is pointed at, focused, or the page is out of view.
 */
function FloatingNote({ note, near, onClose }: { note: Note | undefined; near: React.RefObject<HTMLElement | null>; onClose: () => void }) {
  const card = useRef<HTMLDivElement>(null)
  const from = useRef<Element | null>(null)
  const [held, setHeld] = useState(false)
  const shown = !!note?.text

  const close = useCallback(() => {
    const element = card.current
    if (!element) return onClose()
    // The cross is about to go: hand the focus back to the button that was pressed.
    if (element.contains(document.activeElement) && from.current instanceof HTMLElement) from.current.focus({ preventScroll: true })
    element.animate([{}, { opacity: 0, translate: '0 100%' }], { ...timing('--d-base'), fill: 'forwards' }).finished.then(onClose, () => {})
  }, [onClose])

  // A new result: keep the box that was used in view above the note.
  useEffect(() => {
    if (!note?.text) return
    setHeld(false)
    if (!card.current?.contains(document.activeElement)) from.current = document.activeElement
    const frame = requestAnimationFrame(() => {
      // The spot around the note, which holds still while the note slides in.
      const [box, top] = [near.current?.getBoundingClientRect(), card.current?.parentElement?.getBoundingClientRect().top]
      if (!box || top === undefined || box.bottom <= top || box.top >= innerHeight) return
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      window.scrollBy({ top: box.bottom - top, behavior: still ? 'auto' : 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [note, near])

  useEffect(() => {
    if (!shown || note?.bad || held) return
    const time = milliseconds(getComputedStyle(document.documentElement).getPropertyValue('--d-note'))
    let timer = 0
    const start = () => {
      clearTimeout(timer)
      if (document.visibilityState === 'visible') timer = window.setTimeout(close, time)
    }
    start()
    document.addEventListener('visibilitychange', start)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', start)
    }
  }, [shown, note, held, close])

  return (
    <>
      {/* Always on the page, so screen readers hear every result, the same one twice too. */}
      <p role="status" className="sr-only">{note?.text ? note.text + (note.count % 2 ? '' : '\u00a0') : ''}</p>
      {shown && (
        <div className="float-spot">
          <div
            key={note.count}
            ref={card}
            className={note.bad ? 'float-note is-bad' : 'float-note'}
            onPointerEnter={(event) => event.pointerType === 'mouse' && setHeld(true)}
            onPointerLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
          >
            <span className="float-mark"><Icon name={note.bad ? 'bang' : 'tick'} /></span>
            <span aria-hidden="true">{note.text}</span>
            {/* A good result leaves by itself, so only a failure needs the cross. */}
            {note.bad && (
              <button type="button" className="float-close" aria-label={strings.logbook.closeNote} onClick={close}>
                <Icon name="x" />
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}
