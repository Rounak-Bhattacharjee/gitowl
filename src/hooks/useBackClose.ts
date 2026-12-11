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
  useEffect(() => {
    closing.current = false
    if (!open || !isNarrow()) return
    if (history.state?.sheet !== id) history.pushState({ sheet: id }, '')
    const onPop = () => {
      closing.current = false
      latest.current()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [open, id])
  return () => {
    if (closing.current) return
    if (history.state?.sheet === id) {
      closing.current = true
      history.back()
    } else latest.current()
  }
}
