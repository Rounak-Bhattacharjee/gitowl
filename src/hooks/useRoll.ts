import { useEffect, useRef } from 'react'

export const CALM = '(prefers-reduced-motion: reduce)'

const SPEED = 34 // pixels a second
const SPEED_PHONE = 26
const APART = 180 // each line starts a little further on, so the pictures do not stand in columns
const GLIDE = 130 // milliseconds; how softly the lines stop and start

/** Where a line stands after moving: always within one copy of its words, so the loop has no seam. */
export const wrap = (at: number, width: number) => -(((-at % width) + width) % width)

/** Rolls all lines with one clock and one speed, so they glide to a stop together. `ways`: 1 to the right, -1 to the left. */
export function useRoll(paused: boolean, ways: readonly number[]) {
  const box = useRef<HTMLDivElement>(null)
  const want = useRef({ paused, held: false, wake: () => {} })

  useEffect(() => {
    want.current.paused = paused
    want.current.wake()
  }, [paused])

  useEffect(() => {
    const lines = box.current
    if (!lines || typeof IntersectionObserver === 'undefined' || typeof ResizeObserver === 'undefined') return
    const asked = want.current
    const calm = matchMedia(CALM)
    const phone = matchMedia('(max-width: 40rem)')
    const tracks = [...lines.querySelectorAll<HTMLElement>('.band-track')]
    const at = tracks.map((_, line) => line * -APART)
    let widths: number[] = []
    let rate = 0
    let last = 0
    let frame = 0
    let seen = false

    const place = () =>
      tracks.forEach((track, line) => {
        if (calm.matches) track.style.transform = ''
        else if (widths[line]) {
          at[line] = wrap(at[line], widths[line])
          track.style.transform = `translate3d(${at[line]}px, 0, 0)`
        }
      })
    const step = (now: number) => {
      const ms = last ? Math.min(50, now - last) : 16
      const goal = seen && !asked.paused && !asked.held ? 1 : 0
      last = now
      rate += (goal - rate) * (1 - Math.exp(-ms / GLIDE))
      if (Math.abs(goal - rate) < 0.01) rate = goal
      lines.toggleAttribute('data-still', rate === 0)
      ways.forEach((way, line) => {
        at[line] += (way * (phone.matches ? SPEED_PHONE : SPEED) * rate * ms) / 1000
      })
      place()
      frame = rate || goal ? requestAnimationFrame(step) : 0
    }
    asked.wake = () => {
      if (frame || calm.matches) return
      last = 0
      frame = requestAnimationFrame(step)
    }
    const measure = () => {
      widths = tracks.map((track) => (track.firstElementChild as HTMLElement).offsetWidth)
      place()
    }
    const change = () => {
      cancelAnimationFrame(frame)
      frame = 0
      rate = 0
      measure()
      asked.wake()
    }
    const size = new ResizeObserver(measure)
    // Off the screen nothing moves, so the band costs nothing there.
    const near = new IntersectionObserver((entries) => {
      seen = entries[entries.length - 1].isIntersecting
      asked.wake()
    })
    for (const track of tracks) size.observe(track.firstElementChild!)
    near.observe(lines)
    calm.addEventListener('change', change)
    measure()
    return () => {
      cancelAnimationFrame(frame)
      size.disconnect()
      near.disconnect()
      calm.removeEventListener('change', change)
      asked.wake = () => {}
    }
    // `ways` is a constant of the band
  }, [])

  const hold = (held: boolean) => {
    want.current.held = held
    want.current.wake()
  }
  return [box, hold] as const
}
