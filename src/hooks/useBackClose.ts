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

// Closing a sheet steps back to the page's own history entry, and the browser would put back the scroll it saved when
// the sheet opened: a page that changed meanwhile, as after Erase progress, jumped (owner's iPhone, 2026-12-28). So
// while a sheet's entry is on top the page keeps its own scroll; the browser's usual restore comes back after the step.
let kept: ScrollRestoration | undefined
const keepScroll = () => {
  if (kept !== undefined) return
  kept = history.scrollRestoration
  history.scrollRestoration = 'manual'
}
const releaseScroll = () => {
  if (kept === undefined) return
  history.scrollRestoration = kept
  kept = undefined
}

// After a reload just as a sheet opened, Chromium leaves the sheet's mark on the page's own entry, and closing the next
// sheet stepped back to the homepage. Each mark therefore says where in the history it was made. Found somewhere else, it
// goes, and the next sheet adds its own entry. Found in its place, the next sheet takes it over.
type Entry = { index: number; key: string; url: string | null }
type Navigation = { currentEntry: Entry | null; entries(): Entry[]; traverseTo(key: string): Record<'committed' | 'finished', Promise<unknown>> }
// Newer browsers only; the others go by the length of the history.
const navigation = typeof window === 'undefined' ? undefined : (window as { navigation?: Navigation }).navigation
const place = () => navigation?.currentEntry?.index ?? history.length
if (typeof window !== 'undefined' && history.state?.sheet && history.state.place !== place()) history.replaceState(null, '')

// history.back() only lands later. Until then the entry on top still belongs to the sheet that is leaving.
let stepping = false
if (typeof window !== 'undefined') window.addEventListener('popstate', () => {
  stepping = false
  // Safari puts the scroll back a little after this event, so the usual restore waits until it has passed.
  requestAnimationFrame(() => requestAnimationFrame(releaseScroll))
})
const stepBack = () => {
  stepping = true
  // After such a reload Chromium's back() can also skip the page's entry, so where the browser can, name the entry.
  const under = navigation?.entries()[place() - 1]
  if (navigation && under?.url === location.href) {
    const step = navigation.traverseTo(under.key)
    // Cut short by another move, such as a link: that move wins, as it does over back().
    step.committed.catch(() => {})
    step.finished.catch(() => {})
  } else history.back()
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
    const onPop = () => {
      closing.current = false
      latest.current()
    }
    const claim = () => {
      const here = history.state?.sheet
      // A sheet that hands over to another one (hint to picture) takes over the entry instead of stacking a second.
      // Before the new entry, which takes the page entry's setting.
      keepScroll()
      if (!here) history.pushState({ sheet: id }, '')
      // The place is only known once the entry is there.
      if (here !== id) history.replaceState({ sheet: id, place: place() }, '')
      window.addEventListener('popstate', onPop)
    }
    // Opened while the last sheet is still stepping back: taking its entry now would get this one closed too.
    if (stepping) window.addEventListener('popstate', claim, { once: true })
    else claim()
    return () => {
      live.current = false
      window.removeEventListener('popstate', claim)
      window.removeEventListener('popstate', onPop)
      // Closed by a button inside it, not by Back: drop its entry so the next Back leaves the page at once.
      // Never when the page itself changed (a menu link, a level pick): that entry is the new page.
      setTimeout(() => {
        if (!live.current && location.href === page && history.state?.sheet === id) stepBack()
      }, 50)
    }
  }, [open, id])
  return () => {
    if (closing.current) return
    if (history.state?.sheet === id) {
      closing.current = true
      stepBack()
    } else latest.current()
  }
}
