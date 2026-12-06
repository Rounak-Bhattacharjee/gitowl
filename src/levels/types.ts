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

/** A short goal shown above the terminal. It is met when every goal it stands for is met. */
export type Pill = { label: string; goals: readonly number[] }

export const onePerGoal = (labels: readonly string[]): readonly Pill[] => labels.map((label, index) => ({ label, goals: [index] }))

export type ConceptId = 'terminal' | 'git' | 'staging' | 'branch'

export type Level = {
  id: number
  chapter: number
  title: string
  /** The report shown before the level: two sentences, about 25 words at most. */
  report: string
  /** One line on Stage clear: the real-world habit this level teaches. */
  takeaway: string
  /** Shown after the level is solved: what happened, why it worked, when it is unsafe. */
  debrief: string
  /**
   * A fresh starting state. Every level starts from its own folders and repositories.
   * `setupDone`: the player finished "Get ready for GitHub", so they start signed in to github.com.
   */
  start: (shell: ShellId, setupDone?: boolean) => ShellState
  goals: readonly Goal[]
  /** One to three, covering every goal once. */
  pills: readonly Pill[]
  /** Mia's message, shown when the level opens. */
  note: string
  /** The takeaway in the note, for levels without a concept card. */
  learn?: string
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
