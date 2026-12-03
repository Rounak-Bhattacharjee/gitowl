import type { ShellState } from '../engine/shell'
import { l1 } from './l1'
import { l2 } from './l2'
import { l3 } from './l3'
import type { Level } from './types'

export type { Goal, Hint, Level } from './types'

export const levels: readonly Level[] = [l1, l2, l3]

/** Which goals are met right now, in order. */
export const goalStatus = (level: Level, state: ShellState) => level.goals.map((goal) => goal.check(state))

export const isSolved = (level: Level, state: ShellState) => goalStatus(level, state).every(Boolean)
