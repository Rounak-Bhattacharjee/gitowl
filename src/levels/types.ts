import type { ShellState } from '../engine/shell'
import type { HostId, ShellId } from '../engine/types'
import type { SetId } from './sets'

/** A hint's words, and the commands it shows. Tests type these commands to prove each hint works. */
export type Hint = { text: string; commands?: readonly string[] }

/**
 * Where the player stands. `say` is hint 1: what is wrong or next. `how` is hint 2: the command and its shape.
 * `then` and `commands` are hint 3: only what is left to type, from the folder the player is in.
 * No commands means nothing left to do, or something a terminal cannot undo.
 * `focus` is what lights up in the picture: absolute paths, "zone:working|staging|commits", or "branch:<name>".
 */
export type Step = { say: string; how: string; then: string; commands?: readonly string[]; focus?: readonly string[] }

export const hintsOf = (step: Step): readonly [Hint, Hint, Hint] => [{ text: step.say }, { text: step.how }, { text: step.then, commands: step.commands }]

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

/**
 * A mistake one shell invites, taught the moment it happens and recalled afterwards.
 * Before one ships: run the mistake and the fix in the real shell and state which versions it holds for (Windows PowerShell 5.1
 * is not PowerShell 7); open `why` with "This happens because of your terminal."; give the other terminals' behaviour in `other`
 * and `otherClean`; cover every spelling of the mistake in `after`. `levels.test.ts` checks the structure; the facts are checked by hand.
 */
export type Lesson = {
  after: (state: ShellState, command: string) => boolean
  /** What to type instead of what bit, one command a line. */
  right: (typed: string) => readonly string[]
  /** Stands in for the typed command when the player never fell for it. */
  example: string
  /** Whether a command was the right way, so a clean run can say why it worked. */
  used: (command: string) => boolean
  why: string
  worked: string
  /** The other path: said after the mistake, and after a clean run. */
  other: string
  otherClean: string
}

/** Where one shell behaves differently. */
export type ShellNote = { lesson?: Lesson }

/** A word this level uses for the first time, and what it means in plain words. */
export type Word = readonly [term: string, meaning: string]

export type ConceptId = 'terminal' | 'git' | 'staging' | 'branch'

export type Level = {
  id: number
  set: SetId
  chapter: number
  title: string
  /** The report shown before the level: two sentences, about 25 words at most. */
  report: string
  /** One line on Level clear: the real-world habit this level teaches. */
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
  /** Listed, folded, in Mia's note. */
  words?: readonly Word[]
  /** Mia's message, shown when the level opens. */
  note: string
  /** The takeaway in the note, for levels without a concept card. */
  learn?: string
  /** Tap-to-insert commands. */
  chips: (shell: ShellId) => readonly string[]
  /** First line in the terminal: what to try first. */
  welcome: string
  /**
   * The three hints and what they light, for where the player stands right now.
   * `last`: the last command that was more than looking around, so a hint can follow what the player is trying.
   */
  step: (state: ShellState, last?: string) => Step
  /** Where a shell differs: taught when it bites, or on Level clear after a clean run. */
  shellNotes?: Partial<Record<ShellId, ShellNote>>
  /** A new idea this level introduces: a short card opens with the level. */
  concept?: ConceptId
  /** "Do it for real" steps on the player's own machine. */
  realWorld: (shell: ShellId) => readonly string[]
  /**
   * Only for levels whose words and starting state depend on where the team repository lives (GitHub or GitLab).
   * Gives the same level for the other host. The level in the list is the GitHub one.
   */
  forHost?: (host: HostId) => Level
}
