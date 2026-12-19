import type { ShellState } from '../engine/shell'
import { l1 } from './l1'
import { l2 } from './l2'
import { l3 } from './l3'
import { l4 } from './l4'
import { l5 } from './l5'
import { l6 } from './l6'
import { l7 } from './l7'
import { l8 } from './l8'
import { l9 } from './l9'
import { l10 } from './l10'
import { l11 } from './l11'
import { l12 } from './l12'
import { l13 } from './l13'
import { l14 } from './l14'
import { l15 } from './l15'
import { l16 } from './l16'
import { l17 } from './l17'
import { numberIn } from './sets'
import type { Level } from './types'

export { inSet, isLastInSet, numberIn, type SetId } from './sets'
export { hintsOf, type ConceptId, type Goal, type Hint, type Level, type Step, type Word } from './types'

export const levels: readonly Level[] = [l1, l2, l3, l4, l5, l6, l7, l8, l9, l10, l11, l12, l13, l14, l15, l16, l17]

/** The Rookie level that pushes: the one the practice sign-in is for. */
export const PUSH_LEVEL = l8

/** The number the player sees: each set counts from 1. */
export const levelNumber = (level: Level) => numberIn(levels, level)

/** A level named where both sets can show up: "3" for Rookie, "Pro 1" for Pro. */
export const levelTag = (level: Level) => (level.set === 'rookie' ? `${levelNumber(level)}` : `Pro ${levelNumber(level)}`)

/** Which goals are met right now, in order. */
export const goalStatus = (level: Level, state: ShellState) => level.goals.map((goal) => goal.check(state))

export const isSolved = (level: Level, state: ShellState) => goalStatus(level, state).every(Boolean)
