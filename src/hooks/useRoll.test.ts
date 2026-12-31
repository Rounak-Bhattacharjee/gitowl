import { expect, it } from 'vitest'
import { wrap } from './useRoll'

it('keeps a rolling line within one copy of its words, both ways, so the loop has no gap', () => {
  expect(wrap(-180, 1000)).toBe(-180)
  expect(wrap(-1010, 1000)).toBe(-10)
  expect(wrap(10, 1000)).toBe(-990)
  for (let at = -2500; at < 2500; at += 7) {
    expect(wrap(at, 1000)).toBeGreaterThan(-1000)
    expect(wrap(at, 1000)).toBeLessThanOrEqual(0)
  }
})
