import { useEffect, useRef, useState, type ReactNode } from 'react'
import { lean } from './SampleTerm'

/** The closing terminal: its cursor starts to blink once most of the card is on screen, and the card follows the mouse a little. */
export function RealTerm({ label, children }: { label: string; children: ReactNode }) {
  const card = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !card.current) return
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setSeen(true)
        watcher.disconnect()
      },
      { threshold: 0.7 },
    )
    watcher.observe(card.current)
    return () => watcher.disconnect()
  }, [])
  return (
    <figure ref={card} className={seen ? 'real-term is-in' : 'real-term'} aria-label={label} onPointerMove={lean}>
      {children}
    </figure>
  )
}
