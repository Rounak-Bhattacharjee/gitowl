import { useLayoutEffect, useRef } from 'react'
import { timing } from '../sheetMotion'

const tall = (element?: Element | null) => element?.getBoundingClientRect().height ?? 0
const wordsAbove = (foot: HTMLElement) => tall(foot.closest('.level-frame')?.querySelector('.words'))

/**
 * Phone and tablet: the "Not yet" bar grows into place, so the terminal above glides up instead of jumping.
 * Call `mark` just before the check. Its duration is 0 under reduced motion.
 */
export function useFootGrow(open: boolean) {
  const foot = useRef<HTMLDivElement>(null)
  const before = useRef<number | null>(null)
  useLayoutEffect(() => {
    const bar = foot.current
    const room = before.current
    before.current = null
    if (!open || !bar || room === null) return
    // The words fold to one row in the same moment. The bar starts with the room they gave up, so the command line starts where it was.
    const from = room - wordsAbove(bar)
    const to = tall(bar)
    if (from < to) bar.animate?.([{ height: `${from}px` }, { height: `${to}px` }], { ...timing('--d-base'), id: 'foot-grow' })
  }, [open])
  const mark = () => {
    if (foot.current) before.current = tall(foot.current) + wordsAbove(foot.current)
  }
  return { foot, mark }
}
