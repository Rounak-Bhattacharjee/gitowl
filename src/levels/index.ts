import type { ShellState } from '../engine/shell'
import { l1 } from './l1'
import { l2 } from './l2'
import { l3 } from './l3'
import { l4 } from './l4'
import { l5 } from './l5'
import { l6 } from './l6'
import { l7 } from './l7'
import { l8 } from './l8'
import type { Level } from './types'

export { inSet, isLastInSet, numberIn, type SetId } from './sets'
export { hintsOf, type ConceptId, type Goal, type Hint, type Level, type Step } from './types'

export const levels: readonly Level[] = [l1, l2, l3, l4, l5, l6, l7, l8]

/** Which goals are met right now, in order. */
export const goalStatus = (level: Level, state: ShellState) => level.goals.map((goal) => goal.check(state))

export const isSolved = (level: Level, state: ShellState) => goalStatus(level, state).every(Boolean)
