import { useEffect, useLayoutEffect, type RefObject } from 'react'

/** How far a finger moves before it is a drag, not a tap. */
const DRAG_PX = 8

/** A finger that rests this long first is picking a place for the cursor, which the phone does itself. */
const HOLD_MS = 300

/** Marks the ends where the line goes on out of view; the styles fade them. */
function markCut(field: HTMLInputElement) {
  const room = field.scrollWidth - field.clientWidth
  const cut = [field.scrollLeft > 1 && 'start', room - field.scrollLeft > 1 && 'end'].filter(Boolean).join(' ')
  if ((field.dataset.cut ?? '') !== cut) field.dataset.cut = cut
}

/**
 * Lets a finger drag a long command sideways. iPhones do not scroll a one-line text box by touch, so the start of a long
 * command could not be seen or changed. A tap still puts the cursor where it lands.
 */
export function useLinePan(input: RefObject<HTMLInputElement | null>, on: boolean | undefined, value: string) {
  useLayoutEffect(() => {
    const field = input.current
    if (!on || !field) return
    // Built by tapping words, without the keyboard: the newest word stays in view, as it does while typing.
    if (document.activeElement !== field) field.scrollLeft = field.scrollWidth
    markCut(field)
  }, [input, on, value])

  useEffect(() => {
    const field = input.current
    if (!on || !field) return
    let from: { x: number; left: number; at: number } | undefined
    let dragging = false
    const start = (event: TouchEvent) => {
      dragging = false
      from = event.touches.length === 1 ? { x: event.touches[0].clientX, left: field.scrollLeft, at: event.timeStamp } : undefined
    }
    const move = (event: TouchEvent) => {
      if (!from) return
      const by = from.x - event.touches[0].clientX
      if (!dragging) {
        if (event.timeStamp - from.at > HOLD_MS) return void (from = undefined)
        if (Math.abs(by) < DRAG_PX || field.scrollWidth <= field.clientWidth) return
        dragging = true
      }
      event.preventDefault()
      field.scrollLeft = from.left + by
    }
    // After a drag the finger lifts without a tap, so the cursor stays put and no keyboard opens.
    const end = (event: TouchEvent) => {
      if (dragging && event.cancelable) event.preventDefault()
      from = undefined
      dragging = false
    }
    const mark = () => markCut(field)
    field.addEventListener('touchstart', start, { passive: true })
    field.addEventListener('touchmove', move, { passive: false })
    field.addEventListener('touchend', end)
    field.addEventListener('touchcancel', end)
    field.addEventListener('scroll', mark)
    const sized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(mark)
    sized?.observe(field)
    return () => {
      field.removeEventListener('touchstart', start)
      field.removeEventListener('touchmove', move)
      field.removeEventListener('touchend', end)
      field.removeEventListener('touchcancel', end)
      field.removeEventListener('scroll', mark)
      sized?.disconnect()
    }
  }, [input, on])
}
