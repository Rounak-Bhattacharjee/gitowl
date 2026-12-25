import { useRef, type PointerEvent } from 'react'
import { pulled, timing } from '../sheetMotion'

/** Not design values: how far down a sheet lets go, and how fast a flick is (pixels a millisecond) over how long. */
const PULL = 60
const FLICK = 0.4
const RECENT_MS = 100
/** A finger never lands perfectly still. */
const JITTER = 8

type Drag = { id: number; sheet: HTMLElement; from: number; base: number; trail: { y: number; at: number }[] }

/** Drag a sheet's handle or head down: the sheet follows the finger, then closes or goes back up. */
export function useSwipeDown(onClose: () => void) {
  const drag = useRef<Drag | null>(null)

  const offset = ({ from, base }: Drag, y: number) => Math.max(0, base + y - from)

  const goBack = (sheet: HTMLElement) => {
    const from = pulled(sheet)
    sheet.style.translate = ''
    if (from) sheet.animate([{ translate: `0 ${from}px` }, { translate: '0 0' }], { ...timing('--d-base'), id: 'sheet-back' })
  }

  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const sheet = event.currentTarget.closest<HTMLElement>('dialog, .picture')
      if (drag.current || !sheet || event.pointerType === 'mouse' || (event.target as Element).closest('button')) return
      // Caught while it still moves, the sheet stops under the finger.
      const base = pulled(sheet)
      for (const each of sheet.getAnimations()) if (each.id === 'sheet-back' || (each as CSSAnimation).animationName === 'sheet-rise') each.cancel()
      sheet.style.translate = `0 ${base}px`
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { id: event.pointerId, sheet, from: event.clientY, base, trail: [{ y: event.clientY, at: event.timeStamp }] }
    },
    onPointerMove: (event: PointerEvent) => {
      const now = drag.current
      if (now?.id !== event.pointerId) return
      now.trail = [...now.trail.filter((each) => event.timeStamp - each.at < RECENT_MS), { y: event.clientY, at: event.timeStamp }]
      now.sheet.style.translate = `0 ${offset(now, event.clientY)}px`
    },
    onPointerUp: (event: PointerEvent) => {
      const now = drag.current
      if (now?.id !== event.pointerId) return
      drag.current = null
      const first = now.trail.find((each) => event.timeStamp - each.at < RECENT_MS)
      const speed = first ? (event.clientY - first.y) / Math.max(1, event.timeStamp - first.at) : 0
      const far = event.clientY - now.from
      // Flicked down, or pulled far enough and not on its way back up.
      if ((speed > FLICK && far > JITTER) || (far > PULL && speed > -FLICK)) onClose()
      else goBack(now.sheet)
    },
    onPointerCancel: (event: PointerEvent) => {
      const now = drag.current
      if (now?.id !== event.pointerId) return
      drag.current = null
      goBack(now.sheet)
    },
  }
}
