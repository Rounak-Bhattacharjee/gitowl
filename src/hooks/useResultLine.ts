import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * State for a button's result line, such as "Saved.". Each time it gets a result, the page scrolls just enough to show
 * the line if it lies off screen: on a phone it often sits under the screen's bottom edge (owner's iPhone, 2026-12-28).
 * A line already on screen does not move anything. Setting the same result twice still shows it again.
 */
export function useResultLine<T>(initial: T) {
  const line = useRef<HTMLParagraphElement>(null)
  const [state, setState] = useState({ value: initial, count: 0 })
  useEffect(() => {
    const element = line.current
    if (!state.count || !state.value || !element) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const frame = requestAnimationFrame(() => element.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: still ? 'auto' : 'smooth' }))
    return () => cancelAnimationFrame(frame)
  }, [state])
  const set = useCallback((value: T) => setState((old) => ({ value, count: old.count + 1 })), [])
  return [state.value, set, line] as const
}
