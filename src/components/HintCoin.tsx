import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'

/** A coin drops from the hint button each time a hint is used. Decoration only: the count beside it is the real state, and the motion is 0 ms under reduced motion. */
export function HintCoin({ hints }: { hints: number }) {
  const last = useRef(hints)
  const [drops, setDrops] = useState(0)
  useEffect(() => {
    if (hints > last.current) setDrops((count) => count + 1)
    last.current = hints
  }, [hints])
  return drops > 0 ? (
    <span key={drops} className="hint-coin" aria-hidden="true" onAnimationEnd={() => setDrops(0)}>
      <Icon name="coin" />
    </span>
  ) : null
}
