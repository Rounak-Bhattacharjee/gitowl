import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * The blinking cursor on a touch screen. iOS places its own while keepPageStill holds the line off the screen, so it was
 * missing or in the wrong place, and moving it from code made the page slide. This one only reads where the cursor is.
 */
export function LineCaret({ field }: { field: RefObject<HTMLInputElement | null> }) {
  const mark = useRef<HTMLSpanElement>(null)

  const place = () => {
    const input = field.current
    const element = mark.current
    if (!input || !element) return
    const { selectionStart, selectionEnd, scrollLeft, clientWidth, offsetLeft, offsetTop, offsetHeight } = input
    const style = getComputedStyle(input)
    const pen = document.createElement('canvas').getContext('2d')
    if (pen) pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    const x = (pen?.measureText(input.value.slice(0, selectionStart ?? 0)).width ?? 0) - scrollLeft
    // Selected text has its own highlight and handles; scrolled out of the line, there is nothing to show.
    element.hidden = selectionStart !== selectionEnd || x < -1 || x > clientWidth + 1
    const next = `translate(${Math.round(offsetLeft + Math.min(x, clientWidth - element.offsetWidth))}px, ${Math.round(offsetTop + (offsetHeight - element.offsetHeight) / 2)}px)`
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [field])

  return <span ref={mark} className="line-caret" aria-hidden="true" />
}
