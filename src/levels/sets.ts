// The sets (Rookie, Pro, Master). Counts and "last level" are per set: the first Pro level reads as 1, not 9.
export type SetId = 'rookie' | 'pro'

type InASet = { id: number; set: SetId }

export const inSet = <T extends InASet>(list: readonly T[], set: SetId): T[] => list.filter((level) => level.set === set)

/** Where a level stands in its own set, counting from 1. */
export const numberIn = (list: readonly InASet[], level: InASet) => inSet(list, level.set).findIndex((each) => each.id === level.id) + 1

/** The end of a set: the player goes to the Logbook from here, not on to the next set. */
export const isLastInSet = (list: readonly InASet[], level: InASet) => numberIn(list, level) === inSet(list, level.set).length
