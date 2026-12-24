import { useEffect } from 'react'

/** How long after the keyboard moves the screen keeps checking where the visible area ended up. */
const SETTLE_MS = 1000

/** An iPhone keyboard covers the page without resizing it, so the level takes its height from what is still visible. */
export function useAppHeight() {
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const root = document.documentElement
    let shown = ''
    const fit = () => {
      // Zoomed in, the visible height is the zoom's, not the keyboard's.
      const next = view.scale > 1.01 ? '' : `${view.height}|${view.offsetTop}`
      if (next === shown) return
      shown = next
      if (!next) {
        root.style.removeProperty('--app-h')
        root.style.removeProperty('--app-top')
      } else {
        root.style.setProperty('--app-h', `${view.height}px`)
        // iOS slides the visible area down to show the focused line; the screen follows so nothing jumps.
        root.style.setProperty('--app-top', `${view.offsetTop}px`)
      }
    }
    // iOS keeps sliding the visible area after its last resize or scroll event while the keyboard opens,
    // which left the screen too high: cut off at the top and a gap above the keyboard. So keep checking for a moment.
    let frame = 0
    let until = 0
    const settle = () => {
      fit()
      frame = performance.now() < until ? requestAnimationFrame(settle) : 0
    }
    const watch = () => {
      until = performance.now() + SETTLE_MS
      if (!frame) settle()
    }
    fit()
    const events = ['resize', 'scroll'] as const
    events.forEach((type) => view.addEventListener(type, watch))
    // Focus moving into or out of a field is when the keyboard comes and goes.
    window.addEventListener('focusin', watch)
    window.addEventListener('focusout', watch)
    return () => {
      events.forEach((type) => view.removeEventListener(type, watch))
      window.removeEventListener('focusin', watch)
      window.removeEventListener('focusout', watch)
      cancelAnimationFrame(frame)
      root.style.removeProperty('--app-top')
      root.style.removeProperty('--app-h')
    }
  }, [])
}
