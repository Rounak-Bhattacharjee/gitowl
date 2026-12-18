import { describe, expect, it } from 'vitest'
import { levels } from '.'
import { strings } from '../strings'
import { inSet, isLastInSet, numberIn, type SetId } from './sets'

const two: { id: number; set: SetId }[] = [
  ...[1, 2, 3].map((id) => ({ id, set: 'rookie' as const })),
  ...[4, 5].map((id) => ({ id, set: 'pro' as const })),
]

describe('level sets', () => {
  it('counts each set from 1', () => {
    expect(two.map((level) => numberIn(two, level))).toEqual([1, 2, 3, 1, 2])
    expect(inSet(two, 'pro').map((level) => level.id)).toEqual([4, 5])
  })

  it('ends each set on its own last level', () => {
    expect(two.filter((level) => isLastInSet(two, level)).map((level) => level.id)).toEqual([3, 5])
  })

  it('holds eight Rookie levels and the Pro ones built so far', () => {
    expect(inSet(levels, 'rookie')).toHaveLength(8)
    expect(inSet(levels, 'pro')).toHaveLength(8)
  })

  it('gives every level a command tag for its card, so the Logbook and homepage can draw it', () => {
    expect(strings.home.path.tags).toHaveLength(levels.length)
  })
})
