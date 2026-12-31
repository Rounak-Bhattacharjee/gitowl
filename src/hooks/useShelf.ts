import { useEffect, useRef, useState } from 'react'
import { earnedSets, SET_IDS } from '../badges'
import { inSet, levels, type SetId } from '../levels'
import { record, type Progress } from '../progress'
import { strings } from '../strings'

/** The shelf stays away until a first level is passed: there is nothing to show before that. */
export const hasShelf = (progress: Progress) => levels.some((level) => record(progress, level.id).passed)

/** What the pin shelf says: which pins are won, how far the others are, and whether the shelf has scrolled into view yet. */
export function useShelf(progress: Progress) {
  const text = strings.badge
  const [arrival, setArrival] = useState(() => (typeof IntersectionObserver === 'undefined' ? '' : 'is-waiting'))
  const list = useRef<HTMLUListElement>(null)
  const earned = earnedSets(progress)
  const passedIn = (set: SetId) => inSet(levels, set).filter((level) => record(progress, level.id).passed).length
  const names = earned.map((set) => strings.sets.names[set])
  const next = SET_IDS.find((set) => !earned.includes(set))
  const left = next ? inSet(levels, next).length - passedIn(next) : 0
  const lead = !next ? text.allWon(names) : earned.length ? text.toNext(names, left, strings.sets.names[next]) : text.toFirst(left, strings.sets.names[next])
  const state = (set: SetId) => (earned.includes(set) ? text.yours : text.progress(passedIn(set), inSet(levels, set).length))

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !list.current) return
    const watcher = new IntersectionObserver(
      ([hit]) => {
        if (!hit.isIntersecting) return
        setArrival('is-in')
        watcher.disconnect()
      },
      { threshold: 0.6 },
    )
    watcher.observe(list.current)
    return () => watcher.disconnect()
  }, [])

  return { arrival, list, earned, lead, state }
}
