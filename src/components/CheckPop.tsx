import { useEffect, useRef, useState } from 'react'
import { afterKeyboard } from '../hooks/useAppHeight'

/** Check it jumps with a few sparks, once, when the last goal is met and the keyboard has gone. Decoration only: the goal line says it in words. */
export function CheckPop({ ready }: { ready: boolean }) {
  const was = useRef(ready)
  const [pops, setPops] = useState(0)
  useEffect(() => {
    const before = was.current
    was.current = ready
    if (!ready) setPops(0)
    if (!ready || before) return
    return afterKeyboard(() => setPops((count) => count + 1))
  }, [ready])
  return pops > 0 ? (
    <span key={pops} className="check-sparks" aria-hidden="true" onAnimationEnd={(event) => event.target === event.currentTarget.lastElementChild && setPops(0)}>
      <i /><i /><i /><i /><i /><i />
    </span>
  ) : null
}
