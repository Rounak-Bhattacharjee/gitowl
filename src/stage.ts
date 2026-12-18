// One level in play: the terminal session, which goals are met, hints shown, and what the repo panel shows.
// Pure functions, so tests can play a level exactly as the screen does.
import { HOME, list, joinPath, writeFile, type FileSystem } from './engine/fs'
import { gitCommands } from './engine/git'
import { inspect } from './engine/git/local'
import { sameTree } from './engine/git/diff'
import { ancestors, findRepo, newestFirst, short, subject, type Repo } from './engine/git/model'
import { suggest } from './engine/suggest'
import { createSession, enter, promptLines, type Session } from './engine/session'
import { lineText, type ShellState } from './engine/shell'
import type { HostId, ShellId } from './engine/types'
import { goalStatus, type Level } from './levels'
import { showPath } from './levels/setup'
import { strings } from './strings'

export type Stage = {
  level: Level
  session: Session
  setupDone: boolean
  /** Where the team repository lives. Only levels with `forHost` read it. */
  host: HostId
  /** One per goal, in order. */
  goals: boolean[]
  /** 0 to 3. */
  hintsShown: number
  /** Hints shown when every goal was met. Hints opened after that cost nothing; undoing a goal clears it. */
  clearedHints?: number
  /** The last command run, shortened to its name: "git add". Unset until something runs. */
  ran?: string
  /** The last command that was more than looking around, for the hints. Kept in memory only, never saved. */
  typed?: string
  /** Plain sentences about what the last command changed. */
  changed: string[]
  /** What the last command printed, for the screen-reader live region. */
  said: string
  /** Paths the last command added or edited. */
  fresh: string[]
  /** Set by Check it; cleared by the next command. */
  checked?: 'clear' | 'open'
}

export function createStage(listed: Level, shell: ShellId, setupDone = false, host: HostId = 'github'): Stage {
  // A level that depends on the host is played as its GitHub or GitLab version.
  const level = listed.forHost ? listed.forHost(host) : listed
  const state = level.start(shell, setupDone)
  // A real terminal often greets you; this line says what to try first.
  const session = { ...createSession(state), scrollback: [[level.welcome]] }
  return { level, session, setupDone, host, goals: goalStatus(level, state), hintsShown: 0, changed: [], said: '', fresh: [] }
}

/** "git add" for "git add .", "mkdir" for "mkdir notes". Undefined for an empty line. */
function commandName(line: string) {
  const [first, second] = line.trim().split(/\s+/)
  return first ? (first === 'git' && second ? `git ${second}` : first) : undefined
}

/** Enter: runs the typed line, then re-checks the goals against the files and repositories. */
export function run(stage: Stage, nudges = false): Stage {
  let session = enter(stage.session, gitCommands)
  // Yellow lines in the terminal teach. A command that is not one gets the one it probably meant; two errors in a row, then every second one, get what to do next.
  const failed = session.misses > stage.session.misses
  const meant = nudges && failed ? suggest(stage.session.input) : undefined
  const typed = /^\s*(ls|dir|pwd|cd|clear|cls)?(\s|$)/i.test(stage.session.input) ? stage.typed : stage.session.input
  const nudge = nudges && !meant && session.misses >= 2 && session.misses % 2 === 0 ? stage.level.step(session.shell, typed).say : undefined
  const said = meant ? strings.simulator.tryThis(meant.command, meant.does) : nudge && `${strings.simulator.stuck} ${nudge}`
  if (said) session = { ...session, scrollback: [...session.scrollback, [['nudge', said]]] }
  const echoed = promptLines(stage.session, stage.session.input).length
  const printed = session.scrollback.length ? session.scrollback.slice(stage.session.scrollback.length + echoed) : []
  const goals = goalStatus(stage.level, session.shell)
  return {
    ...stage,
    session,
    ran: commandName(stage.session.input) ?? stage.ran,
    typed,
    goals,
    // Every goal met: hints from here on are free, even before Check it. Undoing a goal makes them count again.
    clearedHints: goals.every(Boolean) ? (stage.clearedHints ?? stage.hintsShown) : undefined,
    changed: describeChanges(stage.session.shell, session.shell),
    said: printed.map(lineText).join('\n'),
    fresh: freshPaths(stage.session.shell.fs, session.shell.fs),
    checked: undefined,
  }
}

/** Saving a file from the editor sheet: the file changes, the goals are checked again, and nothing is printed. */
export function saveFile(stage: Stage, path: string, content: string): Stage {
  const before = stage.session.shell
  const written = writeFile(before.fs, path, content)
  const old = before.fs.get(path)
  if (!written.ok || (old?.kind === 'file' && old.content === content)) return stage
  const shell = { ...before, fs: written.fs }
  const goals = goalStatus(stage.level, shell)
  return {
    ...stage,
    session: { ...stage.session, shell, opening: undefined },
    goals,
    clearedHints: goals.every(Boolean) ? (stage.clearedHints ?? stage.hintsShown) : undefined,
    changed: describeChanges(before, shell),
    said: '',
    fresh: freshPaths(before.fs, shell.fs),
    checked: undefined,
  }
}

/** The hints and highlights for where the player stands. */
export const stepFor = (stage: Stage) => stage.level.step(stage.session.shell, stage.typed)

/**
 * What the hint lights up in the picture: paths, zones ("zone:staging") or branches ("branch:main"). Only while a hint is shown.
 * A file that is not there yet lights the folder it belongs in.
 */
export function hintFocus(stage: Stage): string[] {
  if (!stage.hintsShown) return []
  const { fs } = stage.session.shell
  const places = (stepFor(stage).focus ?? []).map((target) => {
    if (!target.startsWith('/')) return target
    let path = target
    while (path !== '/' && !fs.has(path)) path = path.slice(0, path.lastIndexOf('/')) || '/'
    return path
  })
  return [...new Set(places)]
}

export const setSession = (stage: Stage, session: Session): Stage => ({ ...stage, session })

export const showHint = (stage: Stage): Stage => ({ ...stage, hintsShown: Math.min(3, stage.hintsShown + 1) })

export const check = (stage: Stage): Stage => {
  const clear = stage.goals.every(Boolean)
  return { ...stage, checked: clear ? 'clear' : 'open', clearedHints: clear ? (stage.clearedHints ?? stage.hintsShown) : undefined }
}

/** The hints that count for stars, XP and the saved record: frozen once the level is cleared. */
export const hintsSpent = (stage: Stage) => stage.clearedHints ?? stage.hintsShown

/** A fresh start for the same level. Hints already shown and typed history stay. */
export function reset(stage: Stage): Stage {
  const fresh = createStage(stage.level, stage.session.shell.shell, stage.setupDone, stage.host)
  return { ...fresh, hintsShown: stage.hintsShown, session: { ...fresh.session, history: stage.session.history } }
}

/** Goals the player works towards, and "keep" rules that start met and must stay met. */
export function splitGoals(stage: Stage) {
  const rows = stage.level.goals.map((goal, index) => ({ text: goal.text, met: stage.goals[index], keep: !!goal.keep }))
  return { tasks: rows.filter((row) => !row.keep), keeps: rows.filter((row) => row.keep) }
}

export type PillRow = { label: string; met: boolean; keep: boolean }

export const pillRows = (stage: Stage): PillRow[] =>
  stage.level.pills.map((pill) => ({
    label: pill.label,
    met: pill.goals.every((index) => stage.goals[index]),
    keep: pill.goals.every((index) => stage.level.goals[index].keep),
  }))

/** True for the command that takes a level from "goals open" to "every goal met". */
export const justFinished = (before: Stage, after: Stage): boolean => !pillRows(before).every((pill) => pill.met) && pillRows(after).every((pill) => pill.met)

/** Puts away the Check it result. */
export const dismiss = (stage: Stage): Stage => ({ ...stage, checked: undefined })

export type View = 'repo' | 'folder' | 'graph'

/** The view that shows what a hint points at. */
export function viewFor(focus: string, inRepo: boolean): View {
  if (focus.startsWith('branch:')) return 'graph'
  return focus.startsWith('zone:') || !inRepo ? (inRepo ? 'repo' : 'folder') : 'folder'
}

export { showPath }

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
    for (const [name, id] of repo.tracking) if (was.tracking.get(name) !== id) out.push(text.trackingMoved(name, subject(after.git.commits.get(id)!)))
  }
  for (const root of old.keys()) if (!now.has(root)) out.push(text.removedRepo(show(root)))
  return out
}

// ---- Visual panel ----

/** A folder or file in the folder map. Folders on the way to where you stand start open; the others start closed and open on a tap, so looking inside is the player's choice. */
export type TreeNode = { path: string; name: string; dir: boolean; here: boolean; open: boolean; children: TreeNode[]; state?: FileState }
/** How a file in a repository stands: not staged, in the next commit, or the same as the last one. */
export type FileState = 'changed' | 'staged' | 'saved' | 'ignored'
export type FileKind = 'clean' | 'new' | 'modified' | 'deleted' | 'renamed' | 'untracked'
/** A file in one of the three git zones. `path` is relative to the repository. */
export type FileChip = { path: string; kind: FileKind }
export type Point = { col: number; row: number }
export type GraphNode = Point & { id: string; subject: string; incoming?: boolean }
/** A branch name shown on a commit: the one you are on, another of yours, or your copy's note of a hosted one ("origin/main"). */
export type Ref = { name: string; kind: 'head' | 'branch' | 'remote' | 'tag' }
/** `who` is a teammate's name; left out for your own commits. */
export type LogEntry = { id: string; subject: string; refs: Ref[]; who?: string }
/** One row per branch. A branch with no commits of its own is drawn as a label joined to its tip. */
export type Lane = { branch: string; head: boolean; row: number; tip?: Point }

export type RepoView =
  | { kind: 'folder'; path: string; tree: TreeNode }
  | {
      kind: 'repo'
      path: string
      tree: TreeNode
      /** The commits on the branch you are on, newest first. */
      log: LogEntry[]
      /** Commits fetched from the upstream branch that yours does not have yet. */
      incoming: LogEntry[]
      /** Remote-tracking names, such as "origin/main". */
      remotes: { name: string; tip?: Point }[]
      /** Tags of your copy, drawn like `git log` does: "tag: v1.0.0". */
      tags: { name: string; tip?: Point }[]
      /** Files .gitignore keeps out of git, relative to the repository. */
      ignored: string[]
      /** Absolute path of the repository folder. */
      root: string
      head: string
      /** Oldest first. */
      commits: GraphNode[]
      /** `merge`: the parent is the branch that was merged in, not the one you were on. */
      edges: { from: Point; to: Point; merge?: boolean }[]
      lanes: Lane[]
      working: FileChip[]
      staged: FileChip[]
    }

/** The repo panel's commit list is capped so it stays short. */
export const MAX_COMMITS = 6
/** The graph shows more, enough for every level's whole history: a cut branch would float with nothing under it. */
export const MAX_GRAPH = 12

const isInside = (path: string, folder: string) => path === folder || path.startsWith(folder === '/' ? '/' : `${folder}/`)

function folderTree(state: ShellState, stateOf: (path: string) => FileState | undefined = () => undefined): TreeNode {
  const { fs, cwd } = state
  const node = (path: string, name: string): TreeNode => {
    const dir = fs.get(path)?.kind === 'dir'
    const open = dir && isInside(cwd, path)
    const children = dir
      ? list(fs, path)
          // ".env" and ".gitignore" matter to git, so dot files show. The repository folder is drawn separately.
          .filter((child) => child !== '.git')
          .map((child) => node(joinPath(path, child), child))
      : []
    return { path, name, dir, here: path === cwd, open, children, state: dir ? undefined : stateOf(path) }
  }
  const top = isInside(cwd, HOME) ? HOME : '/'
  return node(top, showPath(state.shell, top))
}

/** "main" first, then the other branches by name. */
const laneOrder = (names: string[]) => [...names].sort((a, b) => (a === 'main' ? -1 : b === 'main' ? 1 : a.localeCompare(b)))

export function repoView(state: ShellState): RepoView {
  const found = findRepo(state.fs, state.cwd)
  if (!found) return { kind: 'folder', path: showPath(state.shell, state.cwd), tree: folderTree(state) }

  const { root, repo } = found
  const { git } = state
  const names = laneOrder([...repo.branches.keys()])
  const own = names.map((name) => ancestors(git, repo.branches.get(name)))
  const mine = new Set(own.flatMap((ids) => [...ids]))
  // A fetched commit that is on no branch of yours gets a column of its own.
  const fetched = [...repo.tracking.keys()].sort().map((name) => ancestors(git, repo.tracking.get(name)))
  const reach = [...own, ...fetched.filter((ids) => [...ids].some((id) => !mine.has(id)))]
  const all = new Set(reach.flatMap((ids) => [...ids]))
  const ordered = newestFirst(git, all).slice(0, MAX_GRAPH).reverse()
  // Columns, as `git log --graph` lays them: each branch follows its first parents down, and a merged-in line keeps its own.
  const lane = new Map<string, number>()
  let used = 0
  const claim = (from: string | undefined) => {
    let id = from
    if (id === undefined || lane.has(id)) return
    for (; id !== undefined && !lane.has(id); id = git.commits.get(id)!.parents[0]) lane.set(id, used)
    used++
  }
  names.forEach((name) => claim(repo.branches.get(name)))
  ;[...repo.tracking.keys()].sort().forEach((name) => claim(repo.tracking.get(name)))
  // What is left was merged in from a branch that is gone.
  for (const commit of [...ordered].reverse()) commit.parents.forEach(claim)
  const place = new Map<string, Point>()
  const commits = ordered.map((commit, col) => {
    const row = lane.get(commit.id) ?? 0
    place.set(commit.id, { col, row })
    return { id: short(commit.id), subject: subject(commit), col, row, ...(!mine.has(commit.id) && { incoming: true }) }
  })
  const edges = ordered.flatMap((commit) =>
    commit.parents.flatMap((parent, at) => (place.has(parent) ? [{ from: place.get(parent)!, to: place.get(commit.id)!, ...(at > 0 && { merge: true }) }] : [])),
  )
  const head = 'branch' in repo.head ? repo.head.branch : short(repo.head.detached)
  const lanes = names.map((branch, row) => ({ branch, head: head === branch, row, tip: place.get(repo.branches.get(branch)!) }))

  const seen = inspect({ git, fs: state.fs, root, repo })
  const unstaged = new Map(seen.unstaged.map((change) => [change.path, change.kind as FileKind]))
  const untracked = new Set(seen.untracked)
  const ignored = new Set(seen.ignored)
  // Ignored files are listed apart: they are neither changes nor anything to add.
  const paths = [...new Set([...seen.work.keys(), ...unstaged.keys()])].filter((path) => !ignored.has(path)).sort()
  const working = paths.map((path) => ({ path, kind: untracked.has(path) ? 'untracked' : (unstaged.get(path) ?? 'clean') }) as FileChip)
  const staged = seen.staged.map((change) => ({ path: change.path, kind: change.kind as FileKind }))
  const changed = new Set(working.filter((file) => file.kind !== 'clean').map((file) => `${root}/${file.path}`))
  const ready = new Set(staged.map((file) => `${root}/${file.path}`))
  const tree = folderTree(state, (file) => (!file.startsWith(`${root}/`) ? undefined : ignored.has(file.slice(root.length + 1)) ? 'ignored' : changed.has(file) ? 'changed' : ready.has(file) ? 'staged' : 'saved'))
  const tip = 'branch' in repo.head ? repo.branches.get(repo.head.branch) : repo.head.detached
  const refsAt = (id: string): Ref[] => [
    ...names.filter((name) => repo.branches.get(name) === id).map((name): Ref => ({ name, kind: name === head ? 'head' : 'branch' })),
    ...[...repo.tracking.keys()].sort().filter((name) => repo.tracking.get(name) === id).map((name): Ref => ({ name, kind: 'remote' })),
    ...[...(repo.tags ?? [])].filter(([, found]) => found.target === id).map(([name]): Ref => ({ name: `tag: ${name}`, kind: 'tag' })),
  ]
  const entries = (ids: Iterable<string>): LogEntry[] =>
    newestFirst(git, ids)
      .slice(0, MAX_COMMITS)
      .map((commit) => ({ id: short(commit.id), subject: subject(commit), refs: refsAt(commit.id), ...(commit.author && { who: commit.author.split(' <')[0] }) }))
  const onHead = ancestors(git, tip)
  const upstream = 'branch' in repo.head ? repo.upstream.get(repo.head.branch) : undefined
  const theirs = upstream && repo.tracking.get(`${upstream.remote}/${upstream.branch}`)
  const incoming = entries([...ancestors(git, theirs)].filter((id) => !onHead.has(id)))
  const remotes = [...repo.tracking.keys()].sort().map((name) => ({ name, tip: place.get(repo.tracking.get(name)!) }))
  const tags = [...(repo.tags ?? [])].sort(([a], [b]) => a.localeCompare(b)).map(([name, found]) => ({ name: `tag: ${name}`, tip: place.get(found.target) }))
  return { kind: 'repo', path: showPath(state.shell, root), root, head, tree, log: entries(onHead), incoming, remotes, tags, ignored: [...ignored].sort(), commits, edges, lanes, working, staged }
}

/** One line for the closed phone sheet, and the graph's screen-reader text. */
export function repoSummary(view: RepoView): string {
  const text = strings.repo
  if (view.kind === 'folder') return text.noRepo(view.path)
  const clean = view.working.every((file) => file.kind === 'clean') && !view.staged.length
  return text.summary(view.head, view.commits.length, view.lanes.length, clean)
}

/** Files and folders added or edited by the last command, so the picture can flash them. */
export function freshPaths(before: FileSystem, after: FileSystem): string[] {
  const out: string[] = []
  for (const [path, entry] of after) {
    if (path.endsWith('/.git') || path.includes('/.git/')) continue
    const was = before.get(path)
    if (!was || (was.kind === 'file' && entry.kind === 'file' && was.content !== entry.content)) out.push(path)
  }
  return out
}
