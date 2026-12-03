// Helpers for building starting states and writing checks.
import { createFs, HOME, joinPath } from '../engine/fs'
import { gitCommands } from '../engine/git'
import { ancestors, createWorld, headId, newestFirst, subject, treeOf, workingTree, type Repo } from '../engine/git/model'
import { profiles } from '../engine/profiles'
import { createShell, execute, lineText, type ShellState } from '../engine/shell'
import type { ShellId } from '../engine/types'

export { HOME }

/**
 * Builds a starting state. `files` are relative to the home folder (null means a folder).
 * `history` runs in Git Bash before the player arrives, so levels can start with commits;
 * any command that prints an error stops the build, so a broken level fails loudly.
 */
export function build(
  shell: ShellId,
  files: Record<string, string | null>,
  cwd: string,
  history: readonly string[] = [],
  remotes: readonly string[] = [],
): ShellState {
  let state = createShell('gitbash', createFs(files), cwd, createWorld([...remotes]))
  for (const line of history) {
    const result = execute(state, line, gitCommands)
    const text = result.output.map(lineText).join('\n')
    if (/^(fatal|error)/m.test(text)) throw new Error(`Level setup failed at "${line}": ${text}`)
    state = result.state
  }
  return { ...state, shell, previousCwd: undefined }
}

export const fileAt = (state: ShellState, path: string) => {
  const entry = state.fs.get(path)
  return entry?.kind === 'file' ? entry.content : undefined
}

export const isDir = (state: ShellState, path: string) => state.fs.get(path)?.kind === 'dir'

/** The repository whose root is exactly this folder. */
export function repoAt(state: ShellState, root: string): Repo | undefined {
  const entry = state.fs.get(joinPath(root, '.git'))
  return entry?.kind === 'dir' ? entry.repo : undefined
}

/** Files in the commit HEAD points at, for the repository rooted at this folder. */
export function headTree(state: ShellState, root: string) {
  const repo = repoAt(state, root)
  return repo ? treeOf(state.git, headId(repo)) : new Map<string, string>()
}

const sameTree = (a: ReadonlyMap<string, string>, b: ReadonlyMap<string, string>) =>
  a.size === b.size && [...a].every(([path, content]) => b.get(path) === content)

/** Nothing staged and nothing changed: folder, staging area and last commit all match. */
export function isClean(state: ShellState, root: string) {
  const repo = repoAt(state, root)
  if (!repo) return false
  const head = treeOf(state.git, headId(repo))
  return sameTree(repo.index, head) && sameTree(workingTree(state.fs, root), head)
}

/**
 * The folder to light up on the way to `target`: the next folder to step into,
 * whether that is down from where you stand or across from a shared parent. Undefined once you are there.
 */
export function stepToward(state: ShellState, target: string): string | undefined {
  if (state.cwd === target) return undefined
  const mine = state.cwd.split('/')
  const theirs = target.split('/')
  let shared = 0
  while (shared < mine.length && shared < theirs.length && mine[shared] === theirs[shared]) shared++
  return theirs.slice(0, shared + 1).join('/') || '/'
}

/** First lines of the messages of a commit and everything before it, newest first. */
export const subjects = (state: ShellState, id: string | undefined) =>
  newestFirst(state.git, ancestors(state.git, id)).map(subject)

/** Paths as the player reads them: "~/launch" in Git Bash and zsh, "C:\Users\you\launch" in PowerShell. */
export function showPath(shell: ShellId, path: string): string {
  if (shell === 'powershell') return profiles.powershell.showPath(path)
  return path === HOME || path.startsWith(`${HOME}/`) ? `~${path.slice(HOME.length)}` : profiles[shell].showPath(path)
}

/** Where the player stands, as they read it. */
export const where = (state: ShellState) => showPath(state.shell, state.cwd)
