// A terminal session: scrollback, history and the keys that act on them. Home, End and paste belong to the input itself.
import type { Command } from './commands'
import { promptBranch } from './git/model'
import { profiles } from './profiles'
import { execute, type ShellState } from './shell'
import type { Line } from './types'

export type Session = {
  shell: ShellState
  scrollback: Line[]
  history: string[]
  /** Position while walking through history; undefined when editing a new line. */
  index?: number
  /** What was typed before the first Up press. */
  draft: string
  input: string
  /** Commands in a row that printed an error. A command that works starts the count again. */
  misses: number
  /** A file `code` just asked to open. The screen shows it in the editor and the next command clears it. */
  opening?: string
}

export const createSession = (shell: ShellState): Session => ({ shell, scrollback: [], history: [], draft: '', input: '', misses: 0 })

export const setInput = (session: Session, input: string): Session => ({ ...session, input })

/** The prompt as it looks with the given text typed after it. Git Bash adds the branch when inside a repository. */
export function promptLines(session: Session, typed: string): Line[] {
  const { shell, cwd, fs } = session.shell
  const lines = profiles[shell].prompt(cwd, promptBranch(fs, cwd))
  return [...lines.slice(0, -1), [...lines[lines.length - 1], typed]]
}

const fresh = (session: Session): Session => ({ ...session, input: '', draft: '', index: undefined })

/** Enter. Pass `gitCommands` as `extra` to make git available. */
export function enter(session: Session, extra?: ReadonlyMap<string, Command>): Session {
  // A tapped word leaves a space behind it.
  const line = session.input.trimEnd()
  const result = execute(session.shell, line, extra)
  const history = line.trim() ? [...session.history, line] : session.history
  const scrollback = result.clear ? [] : [...session.scrollback, ...promptLines(session, line), ...result.output]
  const misses = !line.trim() ? session.misses : result.failed ? session.misses + 1 : 0
  return { ...fresh(session), shell: result.state, history, scrollback, misses, opening: result.open }
}

export function historyUp(session: Session): Session {
  if (!session.history.length) return session
  const index = session.index === undefined ? session.history.length - 1 : Math.max(0, session.index - 1)
  const draft = session.index === undefined ? session.input : session.draft
  return { ...session, index, draft, input: session.history[index] }
}

export function historyDown(session: Session): Session {
  if (session.index === undefined) return session
  const index = session.index + 1
  if (index >= session.history.length) return { ...session, index: undefined, input: session.draft }
  return { ...session, index, input: session.history[index] }
}

/** Ctrl+C: abandon the line, leaving it visible. */
export function cancel(session: Session): Session {
  return { ...fresh(session), scrollback: [...session.scrollback, ...promptLines(session, `${session.input}^C`)] }
}

/** Ctrl+L: clear the screen and keep what is being typed. */
export const clearScreen = (session: Session): Session => ({ ...session, scrollback: [] })
