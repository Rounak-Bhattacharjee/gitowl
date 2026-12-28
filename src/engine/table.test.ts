import { describe, expect, it } from 'vitest'
import { table } from './table'

const text = (rows: string[][], shrink: number[], width: number) => table(rows, shrink, width).map((line) => line.join(''))

describe('table', () => {
  const rows = [
    ['#7', 'Add gift card page for the holiday sale', 'gift-cards', 'about 1 minute ago'],
    ['#12', 'Fix total', 'order-total', 'about 1 minute ago'],
  ]

  it('pads columns with two spaces and no tabs when there is room', () => {
    const out = text(rows, [1], 120)
    expect(out[0]).toBe('#7   Add gift card page for the holiday sale  gift-cards   about 1 minute ago')
    expect(out.join('')).not.toContain('\t')
  })

  it('cuts the shrinking column with an ellipsis when the terminal is narrow', () => {
    const out = text(rows, [1], 60)
    expect(out[0]).toContain('…')
    expect(out[0].length).toBeLessThanOrEqual(60)
    expect(out[1]).toContain('Fix total')
  })

  it('never shrinks the columns it was not asked to, so a link stays whole', () => {
    const wide = [['X', 'test', '12s', 'https://github.com/juniper-studio/juniper-bakery/actions/runs/9100090006/job/9100090007']]
    expect(text(wide, [1], 36)[0]).toContain('https://github.com/juniper-studio/juniper-bakery/actions/runs/9100090006/job/9100090007')
  })

  it('cuts nothing when the row cannot fit even at the readable minimum, so the terminal wraps whole words', () => {
    expect(text(rows, [1], 30)[0]).toBe('#7   Add gift card page for the holiday sale  gift-cards   about 1 minute ago')
  })
})
