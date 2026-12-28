import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

/** One line on a computer; on a phone a box that grows, so a long command is all in view. */
export type LineField = HTMLInputElement | HTMLTextAreaElement

/**
 * The blinking cursor on a touch screen. iOS places its own while keepPageStill holds the line off the screen, so it was
 * missing or in the wrong place, and moving it from code made the page slide. This one only reads where the cursor is.
 */
export function LineCaret({ field }: { field: RefObject<LineField | null> }) {
  const mark = useRef<HTMLSpanElement>(null)
  const ghost = useRef<HTMLSpanElement>(null)

  const place = () => {
    const input = field.current
    const element = mark.current
    const copy = ghost.current
    if (!input || !element || !copy) return
    const { selectionStart, selectionEnd, scrollLeft, scrollTop, clientWidth, clientHeight, offsetLeft, offsetTop, offsetHeight } = input
    // The same text in an unseen copy of the box, with a marker where the cursor is, so it wraps as the box does.
    // The invisible character at the end gives an empty line its height.
    const grows = input instanceof HTMLTextAreaElement
    const at = selectionStart ?? 0
    const spot = document.createElement('span')
    copy.className = grows ? 'line-ghost is-wrapped' : 'line-ghost'
    copy.style.inlineSize = `${clientWidth}px`
    copy.replaceChildren(input.value.slice(0, at), spot, `${input.value.slice(at)}\u200b`)
    const x = spot.offsetLeft - scrollLeft
    const row = grows ? spot.offsetTop + (spot.offsetHeight - element.offsetHeight) / 2 - scrollTop : (offsetHeight - element.offsetHeight) / 2
    // Selected text has its own highlight and handles; scrolled out of the line, there is nothing to show.
    element.hidden = selectionStart !== selectionEnd || x < -1 || (!grows && x > clientWidth + 1) || row < -1 || row + element.offsetHeight > clientHeight + 1
    const next = `translate(${Math.round(offsetLeft + Math.min(x, clientWidth - element.offsetWidth))}px, ${Math.round(offsetTop + row)}px)`
    if (next === element.dataset.at) return
    element.dataset.at = next
    element.style.transform = next
    // Steady while it moves, like any cursor; the blink starts over once it rests.
    element.getAnimations?.().forEach((blink) => (blink.currentTime = 0))
  }

  // After every change to the line, and once more when the line has scrolled and the cursor has been put in its place.
  useLayoutEffect(() => {
    place()
    const frame = requestAnimationFrame(place)
    return () => cancelAnimationFrame(frame)
  })

  // The player moves the cursor, the line scrolls, or the screen turns.
  useEffect(() => {
    const input = field.current
    if (!input) return
    document.addEventListener('selectionchange', place)
    input.addEventListener('scroll', place)
    const sized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place)
    sized?.observe(input)
    return () => {
      document.removeEventListener('selectionchange', place)
      input.removeEventListener('scroll', place)
      sized?.disconnect()
    }
    // place only reads refs, so the first one stays good.
  }, [field])

  return (
    <>
      <span ref={ghost} className="line-ghost" aria-hidden="true" />
      <span ref={mark} className="line-caret" aria-hidden="true" />
    </>
  )
}
