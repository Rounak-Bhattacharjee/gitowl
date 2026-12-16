// What every level's `step` shares: finished, beyond repair, and "you have left the project folder".
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { showPath, stepToward, where } from './setup'
import { SITE } from './story'
import type { Step } from './types'

const text = strings.step

export const done = (say: string): Step => ({ say, how: text.doneHow, then: text.doneHow })

/** Something a terminal cannot undo, so the only way forward is Reset level. */
export const lost = (say: string): Step => ({ say, how: text.resetHow, then: text.resetThen })

/** `cd` to a folder, written the way every shell here accepts it. */
export function cdTo(path: string) {
  const short = showPath('gitbash', path)
  return /\s/.test(short) ? `cd "${path}"` : `cd ${short}`
}

/** For levels played in the bakery folder: its commands name files from there, so hint 3 steps back first. */
export function inProject(state: ShellState, step: Step): Step {
  if (state.cwd === SITE || !step.commands) return step
  const commands = [cdTo(SITE), ...step.commands]
  if (state.cwd.startsWith(`${SITE}/`)) return { ...step, commands }
  const toward = stepToward(state, SITE)
  return { ...step, commands, say: text.away(where(state)), how: text.awayHow, focus: toward ? [toward] : [] }
}
