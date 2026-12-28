// branch, switch, checkout (branches only) and merge.
import { strings } from '../../strings'
import type { CommandResult } from '../commands'
import type { FileSystem } from '../fs'
import type { Line } from '../types'
import { paths, summary } from './diff'
import { ignorer } from './ignore'
import { checkoutFiles, copy, error, gitPath, options, print, type RepoCommand, type RepoContext } from './context'
import { commit, inspect, unresolved, upstreamLines } from './local'
import { merge3 } from './merge3'
import { addCommit, ancestors, headId, mergeBase, resolveRev, saveRepo, short, treeOf, workingTree, type Repo, type Tree } from './model'

/** A simplified check-ref-format. */
export function validName(name: string) {
  if (!name || name === '@' || name === 'HEAD' || name.startsWith('-') || name.startsWith('.') || name.startsWith('/')) return false
  if (name.endsWith('/') || name.endsWith('.') || name.endsWith('.lock')) return false
  return !/\.\.|\/\/|\/\.|@\{|[\s~^:?*[\\\x00-\x1f\x7f]/.test(name)
}

const invalidBranch = (name: string) =>
  error(`fatal: '${name}' is not a valid branch name`, 'hint: See `man git check-ref-format`', 'hint: Disable this message with "git config set advice.refSyntax false"')

const exists = (name: string) => error(`fatal: a branch named '${name}' already exists`)

const current = (repo: Repo) => ('branch' in repo.head ? repo.head.branch : undefined)

const usedByWorktree = (context: RepoContext, verb: string, name: string) =>
  error(`${verb === 'delete' ? 'error' : 'fatal'}: cannot ${verb} branch '${name}' used by worktree at '${gitPath(context, context.root)}'`)

/**
 * Makes the index and working folder match `target`, carrying uncommitted changes along as git does.
 * Fails, changing nothing, when a change would be overwritten.
 */
function moveTo(context: RepoContext, repo: Repo, target: Tree, action: 'checkout' | 'merge'): { fs: FileSystem; index: Tree } | { failure: CommandResult } {
  const head = treeOf(context.git, headId(repo))
  const work = workingTree(context.fs, context.root)
  const local: string[] = []
  const untracked: string[] = []
  const update: string[] = []
  // Like git, an ignored file is overwritten without asking.
  const skip = ignorer(work)
  for (const path of paths(head, target)) {
    if (head.get(path) === target.get(path)) continue
    const index = repo.index.get(path)
    const changed = index !== head.get(path) || (repo.index.has(path) && work.get(path) !== index)
    if (changed) {
      if (index !== target.get(path) || work.get(path) !== target.get(path)) local.push(path)
    } else if (!repo.index.has(path) && work.has(path) && work.get(path) !== target.get(path) && !skip(path)) untracked.push(path)
    else update.push(path)
  }
  const where = action === 'checkout' ? 'switch branches' : 'merge'
  if (local.length) {
    return {
      failure: error(
        `error: Your local changes to the following files would be overwritten by ${action}:`,
        ...local.map((path) => `\t${path}`),
        `Please commit your changes or stash them before you ${where}.`,
        'Aborting',
      ),
    }
  }
  if (untracked.length) {
    return {
      failure: error(
        `error: The following untracked working tree files would be overwritten by ${action}:`,
        ...untracked.map((path) => `\t${path}`),
        `Please move or remove them before you ${where}.`,
        'Aborting',
      ),
    }
  }
  return { fs: checkoutFiles(context, context.fs, target, update), index: copy(repo.index, target, update) }
}

const LETTER = { new: 'A', modified: 'M', deleted: 'D', renamed: 'R' } as const

/** Moves HEAD to `head` (a branch name) and its commit, printing what git prints after a switch. */
function switchTo(context: RepoContext, repo: Repo, name: string, created?: { at: string | undefined; tracking?: string }): CommandResult {
  const target = created ? created.at : repo.branches.get(name)
  const moved = moveTo(context, repo, treeOf(context.git, target), 'checkout')
  if ('failure' in moved) return moved.failure
  let next: Repo = { ...repo, head: { branch: name }, index: moved.index }
  const out: Line[] = []
  if (created && target) next = { ...next, branches: new Map(repo.branches).set(name, target) }
  if (created?.tracking) {
    const [remote, ...rest] = created.tracking.split('/')
    next = { ...next, upstream: new Map(repo.upstream).set(name, { remote, branch: rest.join('/') }) }
    out.push([`branch '${name}' set up to track '${created.tracking}'.`])
  }
  const { staged, unstaged } = inspect({ ...context, fs: moved.fs, repo: next })
  const kept = new Map([...staged, ...unstaged].map((change) => [change.path, LETTER[change.kind]]))
  const report: Line[] = [...kept].sort().map(([path, letter]): Line => [`${letter}\t${path}`])
  const message = created ? `Switched to a new branch '${name}'` : `Switched to branch '${name}'`
  return { fs: saveRepo(moved.fs, context.root, next), out: [...report, ...out, [message], ...upstreamLines(context, next).map((line): Line => [line])] }
}

/** A remote branch with this name, for "git switch feature" when only origin/feature exists. */
const trackingFor = (repo: Repo, name: string) => [...repo.tracking.keys()].filter((ref) => ref.slice(ref.indexOf('/') + 1) === name)

function create(context: RepoContext, name: string, start: string | undefined, force = false): CommandResult {
  const { repo, git } = context
  if (!validName(name)) return invalidBranch(name)
  if (repo.branches.has(name) && !force) return exists(name)
  const at = resolveRev(git, repo, start ?? 'HEAD')
  if (start !== undefined && !at) return error(`fatal: invalid reference: ${start}`)
  return switchTo(context, repo, name, { at, tracking: start !== undefined && repo.tracking.has(start) ? start : undefined })
}

/** Shared by git switch NAME and git checkout NAME. */
function switchExisting(context: RepoContext, name: string): CommandResult {
  const { repo, git } = context
  if (repo.branches.has(name) || (current(repo) === name && !headId(repo))) {
    if (current(repo) === name) {
      return { out: [[`Already on '${name}'`], ...upstreamLines(context, repo).map((line): Line => [line])] }
    }
    return switchTo(context, repo, name)
  }
  const remote = trackingFor(repo, name)
  if (remote.length === 1) return switchTo(context, repo, name, { at: repo.tracking.get(remote[0]), tracking: remote[0] })
  if (resolveRev(git, repo, name)) {
    return error(`fatal: a branch is expected, got commit '${name}'`, 'hint: If you want to detach HEAD at the commit, try again with the --detach option.')
  }
  return error(`fatal: invalid reference: ${name}`)
}

/** Git will not change branches until the merge is finished or abandoned. */
const midMerge = (repo: Repo, how: 'switch' | 'checkout'): CommandResult | undefined => {
  if (!repo.merging) return undefined
  if (how === 'checkout' && repo.merging.conflicts.length) {
    return error('error: you need to resolve your current index first', ...repo.merging.conflicts.map((path) => `${path}: needs merge`))
  }
  return error('fatal: cannot switch branch while merging', 'Consider "git merge --quit" or "git worktree add".')
}

export const switchCommand: RepoCommand = (context) => {
  const { values, operands, failure } = options(context, {}, { '-c': 'create', '--create': 'create', '-C': 'force', '--force-create': 'force' })
  if (failure) return failure
  if (operands.length || values.size) {
    const stuck = midMerge(context.repo, 'switch')
    if (stuck) return stuck
  }
  const name = values.get('create')?.[0] ?? values.get('force')?.[0]
  if (name !== undefined) {
    if (operands.length > 1) return error(strings.simulator.gitOptions('switch'))
    return create(context, name, operands[0], values.has('force'))
  }
  if (!operands.length) return error('fatal: missing branch or commit argument')
  if (operands.length > 1) return error(strings.simulator.gitOptions('switch'))
  if (operands[0] === '-') return error('fatal: invalid reference: @{-1}')
  return switchExisting(context, operands[0])
}

export const checkout: RepoCommand = (context) => {
  const { values, operands, afterDashes, failure } = options(context, {}, { '-b': 'create', '-B': 'force' })
  if (failure) return failure
  if (operands.length || values.size) {
    const stuck = midMerge(context.repo, 'checkout')
    if (stuck) return stuck
  }
  const name = values.get('create')?.[0] ?? values.get('force')?.[0]
  if (name !== undefined) {
    if (operands.length > 1 || afterDashes) return error(strings.simulator.checkoutBranches)
    return create(context, name, operands[0], values.has('force'))
  }
  if (afterDashes || operands.length > 1) return error(strings.simulator.checkoutBranches)
  if (!operands.length) return { out: upstreamLines(context, context.repo).map((line): Line => [line]) }
  const [word] = operands
  const { repo, git } = context
  if (repo.branches.has(word) || current(repo) === word || trackingFor(repo, word).length === 1) return switchExisting(context, word)
  // Files and single commits are real uses of checkout, but gitowl teaches git restore and git switch for them.
  const { head, work } = inspect(context)
  const known = paths(head, repo.index, work)
  if (resolveRev(git, repo, word) || known.some((path) => path === word || path.startsWith(`${word.replace(/\/$/, '')}/`)) || word === '.') {
    return error(strings.simulator.checkoutBranches)
  }
  return error(`error: pathspec '${word}' did not match any file(s) known to git`)
}

function listBranches(context: RepoContext, all: boolean, remotes: boolean): CommandResult {
  const { repo } = context
  const out: Line[] = []
  if (!remotes) {
    if ('detached' in repo.head) out.push([['staged', `* (HEAD detached at ${short(repo.head.detached)})`]])
    for (const name of [...repo.branches.keys()].sort()) out.push(name === current(repo) ? [['staged', `* ${name}`]] : [`  ${name}`])
  }
  if (all || remotes) {
    for (const name of [...repo.tracking.keys()].sort()) out.push([['unstaged', `  ${remotes ? '' : 'remotes/'}${name}`]])
  }
  return { out }
}

export const branch: RepoCommand = (context) => {
  const { flags, operands, failure } = options(context, {
    '-d': 'delete', '--delete': 'delete', '-D': 'forceDelete',
    '-m': 'move', '--move': 'move', '-M': 'forceMove',
    '-a': 'all', '--all': 'all', '-r': 'remotes', '--remotes': 'remotes',
    '-f': 'force', '--force': 'force', '--show-current': 'showCurrent', '--list': 'list',
  })
  if (failure) return failure
  const { repo, git, fs, root } = context
  const save = (next: Repo, out: Line[] = []): CommandResult => ({ fs: saveRepo(fs, root, next), out })

  if (flags.has('showCurrent')) return print(...(current(repo) ? [current(repo)!] : []))

  if (flags.has('delete') || flags.has('forceDelete')) {
    if (!operands.length) return error('fatal: branch name required')
    let next = repo
    const out: Line[] = []
    const errors: string[] = []
    for (const name of operands) {
      const tip = next.branches.get(name)
      if (name === current(next)) errors.push(...usedByWorktree(context, 'delete', name).errors!)
      else if (!tip) errors.push(`error: branch '${name}' not found`)
      else if (!flags.has('forceDelete') && !ancestors(git, headId(next)).has(tip)) {
        errors.push(
          `error: the branch '${name}' is not fully merged`,
          `hint: If you are sure you want to delete it, run 'git branch -D ${name}'`,
          'hint: Disable this message with "git config set advice.forceDeleteBranch false"',
        )
      } else {
        const branches = new Map(next.branches)
        branches.delete(name)
        const upstream = new Map(next.upstream)
        upstream.delete(name)
        next = { ...next, branches, upstream }
        out.push([`Deleted branch ${name} (was ${short(tip)}).`])
      }
    }
    return { ...save(next, out), errors }
  }

  if (flags.has('move') || flags.has('forceMove')) {
    if (!operands.length || operands.length > 2) return error('fatal: branch name required')
    const [from, to] = operands.length === 2 ? operands : [current(repo), operands[0]]
    if (from === undefined) return error('fatal: cannot rename the current branch while not on any')
    if (!validName(to)) return invalidBranch(to)
    const unborn = from === current(repo) && !headId(repo)
    if (!repo.branches.has(from) && !unborn) return error(`error: refname refs/heads/${from} not found`, 'fatal: branch rename failed')
    if (repo.branches.has(to) && to !== from && !flags.has('forceMove')) return exists(to)
    const branches = new Map([...repo.branches].filter(([name]) => name !== from))
    if (repo.branches.has(from)) branches.set(to, repo.branches.get(from)!)
    const upstream = new Map([...repo.upstream].filter(([name]) => name !== from && name !== to))
    if (repo.upstream.has(from)) upstream.set(to, repo.upstream.get(from)!)
    return save({ ...repo, branches, upstream, head: current(repo) === from ? { branch: to } : repo.head })
  }

  if (!operands.length || flags.has('list')) return listBranches(context, flags.has('all'), flags.has('remotes'))
  if (operands.length > 2) return error(strings.simulator.gitOptions('branch'))

  const [name, start] = operands
  if (!validName(name)) return invalidBranch(name)
  if (repo.branches.has(name) && !flags.has('force')) return exists(name)
  if (name === current(repo) && repo.branches.has(name)) return usedByWorktree(context, 'force update', name)
  const at = resolveRev(git, repo, start ?? 'HEAD')
  if (!at) return error(`fatal: not a valid object name: '${start ?? current(repo) ?? 'HEAD'}'`)
  let next: Repo = { ...repo, branches: new Map(repo.branches).set(name, at) }
  const out: Line[] = []
  if (start !== undefined && repo.tracking.has(start)) {
    const [remote, ...rest] = start.split('/')
    next = { ...next, upstream: new Map(repo.upstream).set(name, { remote, branch: rest.join('/') }) }
    out.push([`branch '${name}' set up to track '${start}'.`])
  }
  return save(next, out)
}

const DIVERGING = [
  "hint: Diverging branches can't be fast-forwarded, you need to either:",
  'hint:',
  'hint: \tgit merge --no-ff',
  'hint:',
  'hint: or:',
  'hint:',
  'hint: \tgit rebase',
  'hint:',
  'hint: Disable this message with "git config set advice.diverging false"',
  'fatal: Not possible to fast-forward, aborting.',
]

/** git merge --abort: puts back every file the stopped merge touched, and forgets the merge. */
function abort(context: RepoContext): CommandResult {
  const { repo, git, fs, root } = context
  if (!repo.merging) return error('fatal: There is no merge to abort (MERGE_HEAD missing).')
  const head = treeOf(git, headId(repo))
  const files = repo.merging.touched
  const restored = checkoutFiles(context, fs, head, files)
  return { fs: saveRepo(restored, root, { ...repo, index: copy(repo.index, head, files), merging: undefined }) }
}

/**
 * `fallback` is the commit message to use when none is typed, as git pull has its own.
 * `pulled` is the commit a pull downloaded: git names it in conflict markers by its id, not by a branch name.
 */
export const merge = (context: RepoContext, fallback?: string, pulled?: string): CommandResult => {
  const { flags, values, operands, failure } = options(
    context,
    { '--no-ff': 'noFf', '--ff-only': 'ffOnly', '--ff': 'ff', '--abort': 'abort', '--continue': 'continue', '--no-edit': 'noEdit' },
    { '-m': 'message', '--message': 'message' },
  )
  if (failure) return failure
  if (flags.has('abort')) return abort(context)
  const { repo, git, root } = context
  if (flags.has('continue')) {
    if (!repo.merging) return error('fatal: There is no merge in progress (MERGE_HEAD missing).')
    return commit({ ...context, sub: 'commit', args: [] })
  }
  if (repo.merging) {
    if (repo.merging.conflicts.length) return unresolved(pulled ? 'Pulling' : 'Merging', repo.merging.conflicts)
    return error('fatal: You have not concluded your merge (MERGE_HEAD exists).', 'Please, commit your changes before you merge.')
  }
  if (operands.length > 1) return error(strings.simulator.gitOptions('merge'))
  let rev = operands[0]
  if (rev === undefined) {
    const upstream = current(repo) && repo.upstream.get(current(repo)!)
    if (!upstream) return error('fatal: No remote for the current branch.')
    rev = `${upstream.remote}/${upstream.branch}`
  }
  const theirs = resolveRev(git, repo, rev)
  if (!theirs) return error(`merge: ${rev} - not something we can merge`)
  const ours = headId(repo)
  const ourTree = treeOf(git, ours)

  const advance = (to: string, tree: Tree): { fs: FileSystem; repo: Repo } | { failure: CommandResult } => {
    const moved = moveTo(context, repo, tree, 'merge')
    if ('failure' in moved) return moved
    const where = current(repo)
    const branches = where ? new Map(repo.branches).set(where, to) : repo.branches
    return { fs: moved.fs, repo: { ...repo, branches, head: where ? repo.head : { detached: to }, index: moved.index } }
  }

  if (ours && ancestors(git, ours).has(theirs)) return print('Already up to date.')
  const fastForward = !ours || ancestors(git, theirs).has(ours)
  if (fastForward && (!flags.has('noFf') || !ours)) {
    const done = advance(theirs, treeOf(git, theirs))
    if ('failure' in done) return done.failure
    const out: Line[] = ours ? [[`Updating ${short(ours)}..${short(theirs)}`], ['Fast-forward'], ...summary(ourTree, treeOf(git, theirs), true)] : []
    return { fs: saveRepo(done.fs, root, done.repo), out }
  }
  if (flags.has('ffOnly')) return error(...DIVERGING)

  // A true merge: each file takes the side that changed it. A file both sides changed is merged line by line.
  const name = rev.replace(/^refs\/(heads|remotes)\//, '')
  const base = treeOf(git, mergeBase(git, ours!, theirs))
  const theirTree = treeOf(git, theirs)
  const merged = new Map<string, string>()
  const conflicted: string[] = []
  const bothAdded: string[] = []
  const stuck: string[] = []
  const notes: Line[] = []
  for (const path of paths(base, ourTree, theirTree).sort()) {
    const [b, o, t] = [base.get(path), ourTree.get(path), theirTree.get(path)]
    const pick = o === t || b === t ? o : b === o ? t : undefined
    if (o === t || b === t || b === o) {
      if (pick !== undefined) merged.set(path, pick)
    } else if (o === undefined || t === undefined) stuck.push(path)
    else {
      const result = merge3(b ?? '', o, t, 'HEAD', pulled ?? name)
      merged.set(path, result.text)
      notes.push([`Auto-merging ${path}`])
      if (result.conflicts) {
        const added = b === undefined
        conflicted.push(path)
        if (added) bothAdded.push(path)
        notes.push([`CONFLICT (${added ? 'add/add' : 'content'}): Merge conflict in ${path}`])
      }
    }
  }
  // Deleting a file one side changed is not simulated: stop before touching anything.
  if (stuck.length) return error(strings.simulator.mergeConflict(stuck))

  const into = current(repo) && !['main', 'master'].includes(current(repo)!) ? ` into ${current(repo)}` : ''
  const kind = repo.tracking.has(name) ? 'remote-tracking branch' : repo.branches.has(name) ? 'branch' : 'commit'
  const message = values.get('message')?.join('\n\n') ?? fallback ?? `Merge ${kind} '${name}'${into}`

  if (conflicted.length) {
    // Stop halfway, as git does: the files hold the markers, and nothing is committed until you finish.
    const moved = moveTo(context, repo, merged, 'merge')
    if ('failure' in moved) return moved.failure
    const touched = paths(ourTree, merged).filter((path) => ourTree.get(path) !== merged.get(path))
    const merging = { theirs, message, conflicts: conflicted, bothAdded, touched }
    return {
      fs: saveRepo(moved.fs, root, { ...repo, index: copy(moved.index, ourTree, conflicted), merging }),
      out: [...notes, ['Automatic merge failed; fix conflicts and then commit the result.']],
    }
  }

  const made = addCommit(git, [ours!, theirs], message, merged)
  const done = advance(made.id, merged)
  if ('failure' in done) return done.failure
  const note: Line[] = values.has('message') || flags.has('noEdit') ? [] : [[strings.simulator.mergeEditor]]
  return {
    fs: saveRepo(done.fs, root, done.repo),
    git: made.world,
    out: [...note, ...notes, ["Merge made by the 'ort' strategy."], ...summary(ourTree, merged, true)],
  }
}

export const branchCommands = { branch, switch: switchCommand, checkout, merge }
