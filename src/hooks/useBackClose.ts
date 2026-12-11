import { useEffect, useId, useRef, useSyncExternalStore } from 'react'

/** Phone and tablet only: desktop keeps its Back button for pages. */
export const isNarrow = () => !!window.matchMedia?.('(max-width: 64rem)').matches

/** isNarrow that follows rotation and resizing. */
export function useNarrow() {
  return useSyncExternalStore((change) => {
    const query = window.matchMedia?.('(max-width: 64rem)')
    query?.addEventListener('change', change)
    return () => query?.removeEventListener('change', change)
  }, isNarrow, () => false)
}

/** The phone's Back button or swipe closes an open sheet before it leaves the page. Returns the way to close it. */
export function useBackClose(open: boolean, onClose: () => void): () => void {
  // Marks this sheet's own history entry, so closing never steps back over somebody else's.
  const id = useId()
  const latest = useRef(onClose)
  latest.current = onClose
  // Stepping back takes a moment: a second close in that moment must not leave the page.
  const closing = useRef(false)
  const live = useRef(false)
  useEffect(() => {
    closing.current = false
    if (!open || !isNarrow()) return
    live.current = true
    const page = location.href
    const here = history.state?.sheet
    // A sheet that hands over to another one (hint to picture) takes over the entry instead of stacking a second.
    if (here && here !== id) history.replaceState({ sheet: id }, '')
    else if (!here) history.pushState({ sheet: id }, '')
    const onPop = () => {
      closing.current = false
      latest.current()
    }
    window.addEventListener('popstate', onPop)
    return () => {
      live.current = false
      window.removeEventListener('popstate', onPop)
      // Closed by a button inside it, not by Back: drop its entry so the next Back leaves the page at once.
      // Never when the page itself changed (a menu link, a level pick): that entry is the new page.
      setTimeout(() => {
        if (!live.current && location.href === page && history.state?.sheet === id) history.back()
      }, 50)
    }
  }, [open, id])
  return () => {
    if (closing.current) return
    if (history.state?.sheet === id) {
      closing.current = true
      history.back()
    } else latest.current()
  }
}
