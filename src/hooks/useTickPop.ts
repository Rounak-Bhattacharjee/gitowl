import { useLayoutEffect, useRef } from 'react'
import { timing } from '../sheetMotion'
import { afterKeyboard } from './useAppHeight'

/**
 * The tick pops in once, when the last goal is met. Played from here, not by CSS: a CSS animation would play again each
 * time the goals were hidden and came back (typing on a phone, full screen). Its duration is 0 under reduced motion.
 * When the last command closes the phone's keyboard, the tick waits for that: before, it popped at the top of the screen
 * while everyone was looking at the keyboard sliding away at the bottom.
 */
export function useTickPop(met: boolean) {
  const mark = useRef<HTMLSpanElement>(null)
  const was = useRef(met)
  useLayoutEffect(() => {
    const before = was.current
    was.current = met
    const box = mark.current
    if (!met || before || !box) return
    let stop = () => {}
    const pop = () => {
      const tick = box.querySelector('.icon')?.animate?.([{ scale: 0 }, { scale: 1 }], { ...timing('--d-base', '--ease-pop'), id: 'tick-pop' })
      if (!tick) return
      // Held at its first frame, so the box stays empty until the keyboard has gone.
      tick.pause()
      const forget = afterKeyboard(() => tick.play())
      stop = () => {
        forget()
        tick.cancel()
      }
    }
    if (box.offsetWidth || typeof ResizeObserver === 'undefined') {
      pop()
      return () => stop()
    }
    // Met in full screen, where the goals are away: pop as they come back, or nobody sees it.
    const back = new ResizeObserver(() => {
      if (!box.offsetWidth) return
      back.disconnect()
      pop()
    })
    back.observe(box)
    return () => {
      back.disconnect()
      stop()
    }
  }, [met])
  return mark
}
