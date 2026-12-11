import { useRef, type PointerEvent } from 'react'

/** Not a design value: how far a finger drags down before a sheet lets go. */
const PULL = 60

/** Drag a sheet's handle or head down to close it. */
export function useSwipeDown(onClose: () => void) {
  const from = useRef<number | null>(null)
  return {
    onPointerDown: (event: PointerEvent) => {
      from.current = event.pointerType === 'mouse' ? null : event.clientY
    },
    onPointerUp: (event: PointerEvent) => {
      if (from.current !== null && event.clientY - from.current > PULL) onClose()
      from.current = null
    },
  }
}
