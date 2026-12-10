import { useEffect } from 'react'

/** An iPhone keyboard covers the page without resizing it, so the level takes its height from what is still visible. */
export function useAppHeight() {
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const root = document.documentElement
    const fit = () => {
      // Zoomed in, the visible height is the zoom's, not the keyboard's.
      if (view.scale > 1.01) root.style.removeProperty('--app-h')
      else root.style.setProperty('--app-h', `${view.height}px`)
    }
    fit()
    view.addEventListener('resize', fit)
    return () => {
      view.removeEventListener('resize', fit)
      root.style.removeProperty('--app-h')
    }
  }, [])
}
