// One level in play: the terminal session, which goals are met, hints shown, and what the repo panel shows.
// Pure functions, so tests can play a level exactly as the screen does.
import { HOME, list, joinPath, type FileSystem } from './engine/fs'
import { gitCommands } from './engine/git'
import { inspect } from './engine/git/local'
import { sameTree } from './engine/git/diff'
import { ancestors, findRepo, newestFirst, short, subject, type Repo } from './engine/git/model'
import { profiles } from './engine/profiles'
import { createSession, enter, promptLines, type Session } from './engine/session'
import { lineText, type ShellState } from './engine/shell'
import type { ShellId } from './engine/types'
import { goalStatus, type Level } from './levels'
import { strings } from './strings'

export type Stage = {
  level: Level
  session: Session
  /** One per goal, in order. */
  goals: boolean[]
  /** 0 to 3. */
  hintsShown: number
  /** Plain sentences about what the last command changed. */
  changed: string[]
  /** What the last command printed, for the screen-reader live region. */
  said: string
  /** Set by Check it; cleared by the next command. */
  checked?: 'clear' | 'open'
}

export function createStage(level: Level, shell: ShellId): Stage {
  const state = level.start(shell)
  return { level, session: createSession(state), goals: goalStatus(level, state), hintsShown: 0, changed: [], said: '' }
}

/** Enter: runs the typed line, then re-checks the goals against the files and repositories. */
export function run(stage: Stage): Stage {
  const session = enter(stage.session, gitCommands)
  const echoed = promptLines(stage.session, stage.session.input).length
  const printed = session.scrollback.length ? session.scrollback.slice(stage.session.scrollback.length + echoed) : []
  return {
    ...stage,
    session,
    goals: goalStatus(stage.level, session.shell),
    changed: describeChanges(stage.session.shell, session.shell),
    said: printed.map(lineText).join('\n'),
    checked: undefined,
  }
}

export const setSession = (stage: Stage, session: Session): Stage => ({ ...stage, session })

export const showHint = (stage: Stage): Stage => ({ ...stage, hintsShown: Math.min(3, stage.hintsShown + 1) })

export const check = (stage: Stage): Stage => ({ ...stage, checked: stage.goals.every(Boolean) ? 'clear' : 'open' })

/** A fresh start for the same level. Hints already shown and typed history stay. */
export function reset(stage: Stage): Stage {
  const fresh = createStage(stage.level, stage.session.shell.shell)
  return { ...fresh, hintsShown: stage.hintsShown, session: { ...fresh.session, history: stage.session.history } }
}

/** Goals the player works towards, and "keep" rules that start met and must stay met. */
export function splitGoals(stage: Stage) {
  const rows = stage.level.goals.map((goal, index) => ({ text: goal.text, met: stage.goals[index], keep: !!goal.keep }))
  return { tasks: rows.filter((row) => !row.keep), keeps: rows.filter((row) => row.keep) }
}

/** Paths as the player reads them: "~/launch" in Git Bash and zsh, "C:\Users\you\launch" in PowerShell. */
export function showPath(shell: ShellId, path: string): string {
  if (shell === 'powershell') return profiles.powershell.showPath(path)
  return path === HOME || path.startsWith(`${HOME}/`) ? `~${path.slice(HOME.length)}` : profiles[shell].showPath(path)
}

// ---- What changed ----

const repos = (fs: FileSystem) => {
  const found = new Map<string, Repo>()
  for (const [path, entry] of fs) if (entry.kind === 'dir' && entry.repo) found.set(path.slice(0, -'/.git'.length), entry.repo)
  return found
}

export function describeChanges(before: ShellState, after: ShellState): string[] {
  const text = strings.changes
  const show = (path: string) => showPath(after.shell, path)
  const out: string[] = []
  if (before.cwd !== after.cwd) out.push(text.moved(show(after.cwd)))

  const paths = new Set([...before.fs.keys(), ...after.fs.keys()])
  for (const path of [...paths].sort()) {
    if (path.endsWith('/.git') || path.includes('/.git/')) continue
    const was = before.fs.get(path)
    const now = after.fs.get(path)
    if (!was && now) out.push(now.kind === 'dir' ? text.newFolder(show(path)) : text.newFile(show(path)))
    else if (was && !now) out.push(was.kind === 'dir' ? text.removedFolder(show(path)) : text.removedFile(show(path)))
    else if (was?.kind === 'file' && now?.kind === 'file' && was.content !== now.content) out.push(text.edited(show(path)))
  }

  const old = repos(before.fs)
  const now = repos(after.fs)
  for (const [root, repo] of now) {
    const was = old.get(root)
    if (!was) {
      out.push(text.newRepo(show(root)))
      continue
    }
    for (const [name, id] of repo.branches) {
      const previous = was.branches.get(name)
      // A repository's first commit also creates its first branch; the commit is the news.
      if (previous === undefined && !was.branches.size) out.push(text.newCommit(name, subject(after.git.commits.get(id)!)))
      else if (previous === undefined) out.push(text.newBranch(name))
      else if (previous !== id) {
        const commit = after.git.commits.get(id)!
        out.push(ancestors(after.git, id).has(previous) ? text.newCommit(name, subject(commit)) : text.branchMoved(name, short(id)))
      }
    }
    for (const name of was.branches.keys()) if (!repo.branches.has(name)) out.push(text.deletedBranch(name))
    const head = 'branch' in repo.head ? repo.head.branch : undefined
    const wasHead = 'branch' in was.head ? was.head.branch : undefined
    if (head !== wasHead && head) out.push(text.switched(head))
    if (!sameTree(repo.index, was.index)) out.push(text.staging)
  }
  for (const root of old.keys()) if (!now.has(root)) out.push(text.removedRepo(show(root)))
  return out
}

// ---- Repo panel ----

export type GraphRow = { branch: string; head: boolean; columns: number[] }
export type RepoView =
  | { kind: 'folder'; path: string; entries: string[] }
  | {
      kind: 'repo'
      path: string
      head: string
      /** Oldest first. */
      commits: { id: string; subject: string }[]
      rows: GraphRow[]
      working: string[]
      staged: string[]
    }

/** Shown commits are capped so the graph stays readable on a phone. */
export const MAX_COMMITS = 6

const changeLine = (change: { kind: string; path: string }) => `${strings.repo.kinds[change.kind as keyof typeof strings.repo.kinds]}: ${change.path}`

export function repoView(state: ShellState): RepoView {
  const show = (path: string) => showPath(state.shell, path)
  const found = findRepo(state.fs, state.cwd)
  if (!found) {
    const entries = list(state.fs, state.cwd).map((name) => (state.fs.get(joinPath(state.cwd, name))?.kind === 'dir' ? `${name}/` : name))
    return { kind: 'folder', path: show(state.cwd), entries }
  }
  const { root, repo } = found
  const tips = [...repo.branches]
  const reach = new Map(tips.map(([name, id]) => [name, ancestors(state.git, id)]))
  const all = new Set(tips.flatMap(([name]) => [...reach.get(name)!]))
  const ordered = newestFirst(state.git, all).slice(0, MAX_COMMITS).reverse().map((commit) => commit.id)
  const commits = ordered.map((id) => ({ id: short(id), subject: subject(state.git.commits.get(id)!) }))
  const head = 'branch' in repo.head ? repo.head.branch : short(repo.head.detached)
  const rows = tips.map(([name]) => ({
    branch: name,
    head: head === name,
    columns: ordered.flatMap((id, column) => (reach.get(name)!.has(id) ? [column] : [])),
  }))
  const seen = inspect({ git: state.git, fs: state.fs, root, repo })
  const working = [...seen.unstaged.map(changeLine), ...seen.untracked.map((path) => `${strings.repo.kinds.untracked}: ${path}`)]
  return { kind: 'repo', path: show(root), head, commits, rows, working, staged: seen.staged.map(changeLine) }
}

/** One line for the closed phone sheet, and the graph's screen-reader text. */
export function repoSummary(view: RepoView): string {
  const text = strings.repo
  if (view.kind === 'folder') return text.noRepo(view.path)
  const clean = !view.working.length && !view.staged.length
  return text.summary(view.head, view.commits.length, view.rows.length, clean)
}
