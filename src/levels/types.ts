import type { ShellState } from '../engine/shell'
import type { ShellId } from '../engine/types'

/** A hint's words, and the commands it shows. Tests type these commands to prove each hint works. */
export type Hint = { text: string; commands?: readonly string[] }

/** One goal. The check looks only at the files and repositories, never at what was typed. */
export type Goal = {
  text: string
  check: (state: ShellState) => boolean
  /** A rule that starts met and must stay met, such as "main is untouched". Shown as "Keep", never as a task. */
  keep?: boolean
}

export type ConceptId = 'terminal' | 'git' | 'staging' | 'branch'

export type Level = {
  id: number
  chapter: number
  title: string
  /** The report shown before the level: two sentences, about 25 words at most. */
  report: string
  /** Shown after the level is solved: what happened, why it worked, when it is unsafe. */
  debrief: string
  /** A fresh starting state. Every level starts from its own folders and repositories. */
  start: (shell: ShellId) => ShellState
  goals: readonly Goal[]
  /** Nudge, command family, full answer. */
  hints: (shell: ShellId) => readonly [Hint, Hint, Hint]
  /** Tap-to-insert commands. */
  chips: (shell: ShellId) => readonly string[]
  /** First line in the terminal: what to try first. */
  welcome: string
  /** What hint 1 lights up in the picture: an absolute path, "zone:working|staging|commits", or "branch:<name>". */
  focus?: (state: ShellState) => string | undefined
  /** Hint 1 in words that fit where the player stands right now. Falls back to the first hint's text. */
  nudge?: (state: ShellState) => string
  /** A new idea this level introduces: a short card opens with the level. */
  concept?: ConceptId
  /** "Do it for real" steps on the player's own machine. */
  realWorld: (shell: ShellId) => readonly string[]
}
