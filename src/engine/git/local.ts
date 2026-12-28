// init, status, add, commit, diff, log, restore and reset.
import { strings } from '../../strings'
import type { CommandResult } from '../commands'
import { joinPath, makeDir, resolvePath } from '../fs'
import type { Line } from '../types'
import { changes, patch, paths, sameTree, summary, type Change } from './diff'
import { graph } from './graph'
import { ignorer } from './ignore'
import { checkoutFiles, copy, error, gitPath, matches, options, pathspec, print, relative, select, type GitContext, type RepoCommand, type RepoContext } from './context'
import {
  addCommit, aheadBehind, ancestors, emptyRepo, headId, newestFirst, resolveRev, saveRepo, short, subject, treeOf, workingTree,
  type Commit, type Repo,
} from './model'

export function init(context: GitContext): CommandResult {
  const { flags, values, operands, failure } = options(context, { '-q': 'quiet', '--quiet': 'quiet' }, { '-b': 'branch', '--initial-branch': 'branch' })
  if (failure) return failure
  const folder = operands[0] === undefined ? context.cwd : resolvePath(context.cwd, context.profile.readPath(operands[0]))
  const made = makeDir(context.fs, folder, true)
  if (!made.ok) return error(`fatal: cannot mkdir ${operands[0]}: File exists`)
  const dotGit = joinPath(folder, '.git')
  const existing = made.fs.get(dotGit)
  if (existing?.kind === 'file') return error(`fatal: invalid gitfile format: ${gitPath(context, dotGit)}`)
  const again = existing?.repo !== undefined
  const fs = again ? made.fs : saveRepo(made.fs, folder, emptyRepo(values.get('branch')?.[0]))
  const message = `${again ? 'Reinitialized existing' : 'Initialized empty'} Git repository in ${gitPath(context, dotGit)}/`
  return { fs, ...(flags.has('quiet') ? {} : print(message)) }
}

/** What differs, in the three places git cares about. */
export function inspect({ git, fs, root, repo }: Pick<RepoContext, 'git' | 'fs' | 'root' | 'repo'>) {
  const head = treeOf(git, headId(repo))
  const work = workingTree(fs, root)
  // Files with conflicts are listed on their own, as "unmerged", never as staged or unstaged changes.
  const unmerged = repo.merging?.conflicts ?? []
  const staged = changes(head, repo.index).filter((change) => !unmerged.includes(change.path))
  const unstaged = changes(repo.index, copy(repo.index, work, repo.index.keys())).filter((change) => !unmerged.includes(change.path))
  const skip = ignorer(work)
  const outside = [...work.keys()].filter((path) => !repo.index.has(path)).sort()
  const untracked = outside.filter((path) => !skip(path))
  const ignored = outside.filter(skip)
  return { head, work, staged, unstaged, untracked, ignored, unmerged }
}

/** Untracked folders with nothing tracked inside are listed once, as "folder/". */
function collapse(repo: Repo, untracked: string[]): string[] {
  const names = untracked.map((path) => {
    const parts = path.split('/')
    for (let depth = 1; depth < parts.length; depth++) {
      const folder = `${parts.slice(0, depth).join('/')}/`
      if (![...repo.index.keys()].some((tracked) => tracked.startsWith(folder))) return folder
    }
    return path
  })
  return [...new Set(names)]
}

export function upstreamLines(context: Pick<RepoContext, 'git'>, repo: Repo): string[] {
  if (!('branch' in repo.head)) return []
  const upstream = repo.upstream.get(repo.head.branch)
  if (!upstream) return []
  const name = `${upstream.remote}/${upstream.branch}`
  const local = headId(repo)
  const remote = repo.tracking.get(name)
  if (!local || !remote) return []
  const { ahead, behind } = aheadBehind(context.git, local, remote)
  const commits = (count: number) => `${count} commit${count === 1 ? '' : 's'}`
  if (ahead && behind) {
    return [`Your branch and '${name}' have diverged,`, `and have ${ahead} and ${behind} different commits each, respectively.`, '  (use "git pull" if you want to integrate the remote branch with yours)']
  }
  if (ahead) return [`Your branch is ahead of '${name}' by ${commits(ahead)}.`, '  (use "git push" to publish your local commits)']
  if (behind) return [`Your branch is behind '${name}' by ${commits(behind)}, and can be fast-forwarded.`, '  (use "git pull" to update your local branch)']
  return [`Your branch is up to date with '${name}'.`]
}

export const unknownPath = (word: string) => error(`error: pathspec '${word}' did not match any file(s) known to git`)

const LABELS ={ new: 'new file:   ', modified: 'modified:   ', deleted: 'deleted:    ', renamed: 'renamed:    ' }

function statusLines(context: RepoContext, forCommit = false): Line[] {
  const { repo } = context
  const { staged, unstaged, untracked, unmerged } = inspect(context)
  const born = headId(repo) !== undefined
  const lines: Line[] = ['branch' in repo.head ? [`On branch ${repo.head.branch}`] : [`HEAD detached at ${short(repo.head.detached)}`]]
  const upstream = upstreamLines(context, repo)
  if (upstream.length) lines.push(...upstream.map((line): Line => [line]), [''])
  if (!born) lines.push([''], [forCommit ? 'Initial commit' : 'No commits yet'], [''])
  if (repo.merging) {
    lines.push(
      ...(unmerged.length
        ? ['You have unmerged paths.', '  (fix conflicts and run "git commit")', '  (use "git merge --abort" to abort the merge)']
        : ['All conflicts fixed but you are still merging.', '  (use "git commit" to conclude merge)']
      ).map((line): Line => [line]),
      [''],
    )
  }

  const section = (title: string, advice: string[], rows: Line[]) => {
    if (rows.length) lines.push([title], ...advice.map((line): Line => [`  (${line})`]), ...rows, [''])
  }
  const row = (tone: 'staged' | 'unstaged') => (change: Change): Line => [
    '\t',
    [tone, LABELS[change.kind] + (change.from ? `${relative(context, change.from)} -> ` : '') + relative(context, change.path)],
  ]
  // While a merge is open git leaves this advice out.
  section('Changes to be committed:', repo.merging ? [] : [born ? 'use "git restore --staged <file>..." to unstage' : 'use "git rm --cached <file>..." to unstage'], staged.map(row('staged')))
  section(
    'Unmerged paths:',
    ['use "git add <file>..." to mark resolution'],
    unmerged.map((path): Line => ['\t', ['unstaged', `${repo.merging!.bothAdded.includes(path) ? 'both added:      ' : 'both modified:   '}${relative(context, path)}`]]),
  )
  section(
    'Changes not staged for commit:',
    [`use "git ${unstaged.some((change) => change.kind === 'deleted') ? 'add/rm' : 'add'} <file>..." to update what will be committed`, 'use "git restore <file>..." to discard changes in working directory'],
    unstaged.map(row('unstaged')),
  )
  section('Untracked files:', ['use "git add <file>..." to include in what will be committed'], collapse(repo, untracked).map((path): Line => ['\t', ['unstaged', relative(context, path)]]))

  if (!staged.length) {
    if (unstaged.length || unmerged.length) lines.push(['no changes added to commit (use "git add" and/or "git commit -a")'])
    else if (untracked.length) lines.push(['nothing added to commit but untracked files present (use "git add" to track)'])
    else lines.push([born ? 'nothing to commit, working tree clean' : 'nothing to commit (create/copy files and use "git add" to track)'])
  }
  return lines
}

export const status: RepoCommand = (context) => {
  const { failure } = options(context, { '-u': 'untracked' })
  if (failure) return failure
  return { out: statusLines(context) }
}

export const add: RepoCommand = (context) => {
  const { flags, operands, afterDashes = [], failure } = options(context, { '-A': 'all', '--all': 'all', '-u': 'update', '--update': 'update', '-f': 'force', '--force': 'force' })
  if (failure) return failure
  let typed = [...operands, ...afterDashes]
  if (!typed.length && !flags.has('all') && !flags.has('update')) {
    return error('Nothing specified, nothing added.', "hint: Maybe you wanted to say 'git add .'?", 'hint: Disable this message with "git config set advice.addEmptyPathspec false"')
  }
  const { repo, fs, root } = context
  const work = workingTree(fs, root)
  const skip = ignorer(work)
  const wanted = (path: string) => flags.has('force') || repo.index.has(path) || !skip(path)
  const known = flags.has('update') ? [...repo.index.keys()] : paths(repo.index, work).filter(wanted)
  // Naming an ignored file or folder is refused; "git add ." just leaves ignored files out.
  const refused: string[] = []
  if (!flags.has('force')) {
    typed = typed.filter((word) => {
      const spec = pathspec(context, word)
      if ('failure' in spec || !spec.inside) return true
      const folder = fs.get(joinPath(root, spec.inside))?.kind === 'dir'
      const exists = folder || work.has(spec.inside)
      const tracked = [...repo.index.keys()].some((path) => matches(spec, path))
      if (!exists || tracked || !skip(folder ? `${spec.inside}/` : spec.inside)) return true
      refused.push(spec.inside)
      return false
    })
  }
  let files = typed.length || refused.length ? [] : known
  if (typed.length) {
    const chosen = select(context, typed, known, (word) => error(`fatal: pathspec '${word}' did not match any files`))
    if ('failure' in chosen) return chosen.failure
    files = chosen.files
  }
  // Adding a file with conflicts tells git it is settled, whatever it now says.
  const merging = repo.merging && { ...repo.merging, conflicts: repo.merging.conflicts.filter((path) => !files.includes(path)) }
  const next = saveRepo(fs, root, { ...repo, index: copy(repo.index, work, files), ...(merging && { merging }) })
  if (!refused.length) return { fs: next }
  return {
    fs: next,
    ...error(
      'The following paths are ignored by one of your .gitignore files:',
      ...refused.sort(),
      'hint: Use -f if you really want to add them.',
      'hint: Disable this message with "git config set advice.addIgnoredFile false"',
    ),
  }
}

/** What git prints when a commit would record files that still have conflicts. */
export const unresolved = (verb: string, paths: readonly string[], listed = false) =>
  error(
    `error: ${verb} is not possible because you have unmerged files.`,
    "hint: Fix them up in the work tree, and then use 'git add/rm <file>'",
    'hint: as appropriate to mark resolution and make a commit.',
    'fatal: Exiting because of an unresolved conflict.',
    ...(listed ? paths.map((path) => `U\t${path}`) : []),
  )

export const commit: RepoCommand = (context) => {
  const { flags, values, operands, failure } = options(context, { '-a': 'all', '--all': 'all' }, { '-m': 'message', '--message': 'message' })
  if (failure) return failure
  // A message without -m, such as git commit "Fix typo", is read as a file name.
  if (operands.length) return unknownPath(operands[0])
  let { repo } = context
  const { merging } = repo
  if (merging?.conflicts.length && !flags.has('all')) return unresolved('Committing', merging.conflicts, true)
  if (flags.has('all')) {
    repo = { ...repo, index: copy(repo.index, workingTree(context.fs, context.root), repo.index.keys()), ...(merging && { merging: { ...merging, conflicts: [] } }) }
  }
  const parent = headId(repo)
  const before = treeOf(context.git, parent)
  if (!merging && sameTree(before, repo.index)) return { out: statusLines({ ...context, repo }, true) }
  const messages = values.get('message')
  // Finishing a merge needs no message: git offers the one it wrote.
  if (!messages && !merging) return error(strings.simulator.commitMessage)
  const message = messages ? messages.join('\n\n').trim() : merging!.message
  if (!message) return error('Aborting commit due to an empty commit message.')

  const made = addCommit(context.git, parent ? (merging ? [parent, merging.theirs] : [parent]) : [], message, repo.index)
  const base: Repo = { ...repo, merging: undefined }
  const next: Repo =
    'branch' in repo.head ? { ...base, branches: new Map(repo.branches).set(repo.head.branch, made.id) } : { ...base, head: { detached: made.id } }
  const where = 'branch' in repo.head ? repo.head.branch : 'detached HEAD'
  const title = `[${where}${parent ? '' : ' (root-commit)'} ${short(made.id)}] ${message.split('\n')[0]}`
  const note: Line[] = merging && !messages ? [[strings.simulator.mergeEditor]] : []
  return { fs: saveRepo(context.fs, context.root, next), git: made.world, out: [...note, [title], ...(merging ? [] : summary(before, repo.index))] }
}

const ambiguous = (rev: string) =>
  error(
    `fatal: ambiguous argument '${rev}': unknown revision or path not in the working tree.`,
    "Use '--' to separate paths from revisions, like this:",
    "'git <command> [<revision>...] -- [<file>...]'",
  )

export const diff: RepoCommand = (context) => {
  const { flags, operands, afterDashes = [], failure } = options(context, { '--staged': 'staged', '--cached': 'staged' })
  if (failure) return failure
  const { head, work } = inspect(context)
  const { repo } = context
  // "git diff main origin/main" or "git diff main..origin/main": two commits instead of your folder.
  let [files, pair] = [operands, undefined as (string | undefined)[] | undefined]
  const commitOf = (rev: string) => resolveRev(context.git, repo, rev)
  const range = /^([^.]*(?:\.[^.]+)*)\.\.(?!\.)(.*)$/.exec(operands[0] ?? '')
  if (range && commitOf(range[1] || 'HEAD') && commitOf(range[2] || 'HEAD')) [pair, files] = [[commitOf(range[1] || 'HEAD'), commitOf(range[2] || 'HEAD')], operands.slice(1)]
  else if (operands.length > 1 && commitOf(operands[0]) && commitOf(operands[1])) [pair, files] = [[commitOf(operands[0]), commitOf(operands[1])], operands.slice(2)]
  if (pair && flags.has('staged')) return error(strings.simulator.diffRevision)
  let before = pair ? treeOf(context.git, pair[0]) : flags.has('staged') ? head : repo.index
  let after = pair ? treeOf(context.git, pair[1]) : flags.has('staged') ? repo.index : copy(repo.index, work, repo.index.keys())
  // Files with conflicts have no plain diff here; the staged diff only names them.
  const unmerged = repo.merging?.conflicts ?? []
  if (unmerged.length) {
    before = copy(before, new Map(), unmerged)
    after = copy(after, new Map(), unmerged)
  }
  const typed = [...files, ...afterDashes]
  if (typed.length) {
    const known = paths(head, repo.index, work, before, after)
    for (const word of files) {
      const spec = pathspec(context, word)
      if ('failure' in spec) return spec.failure
      if (known.some((path) => matches(spec, path)) || context.fs.has(joinPath(context.root, spec.inside))) continue
      return resolveRev(context.git, repo, word) ? error(strings.simulator.diffRevision) : ambiguous(word)
    }
    const chosen = select(context, typed, known, ambiguous)
    if ('failure' in chosen) return chosen.failure
    before = copy(new Map(), before, chosen.files)
    after = copy(new Map(), after, chosen.files)
  }
  const named: Line[] = flags.has('staged') && !pair && !typed.length ? unmerged.map((path): Line => [`* Unmerged path ${path}`]) : []
  return { out: [...named, ...patch(before, after)] }
}

/** The "(HEAD -> main, origin/main)" labels next to a commit. */
function decoration(repo: Repo, id: string): Line {
  const current = 'branch' in repo.head ? repo.head.branch : undefined
  const names: Line[] = []
  if ('detached' in repo.head && repo.head.detached === id) names.push([['head', 'HEAD']])
  if (current && repo.branches.get(current) === id) names.push([['head', 'HEAD -> '], ['ref', current]])
  // Tags come straight after HEAD, as git lists them.
  for (const name of [...(repo.tags?.keys() ?? [])].sort()) if (repo.tags!.get(name)!.target === id) names.push([['hash', `tag: ${name}`]])
  // Git lists the other labels in reverse name order, remote-tracking ones first.
  const others: Line[] = []
  for (const name of [...repo.branches.keys()].sort()) if (repo.branches.get(name) === id && name !== current) others.push([['ref', name]])
  for (const name of [...repo.tracking.keys()].sort()) if (repo.tracking.get(name) === id) others.push([['unstaged', name]])
  names.push(...others.reverse())
  if (!names.length) return []
  return [' ', ['hash', '('], ...names.flatMap((name, index): Line => (index ? [['hash', ', '], ...name] : name)), ['hash', ')']]
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
/** Made-up clock: one minute per commit, starting 3 Dec 2026 at 18:00. */
export function commitDate(time: number) {
  const date = new Date(Date.UTC(2026, 11, 3, 18, time))
  const two = (value: number) => String(value).padStart(2, '0')
  return `${DAYS[date.getUTCDay()]} Dec ${date.getUTCDate()} ${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:00 ${date.getUTCFullYear()} +0000`
}

export function fullEntry(repo: Repo, entry: Commit): Line[] {
  return [
    [['hash', `commit ${entry.id}`], ...decoration(repo, entry.id)],
    ...(entry.parents.length > 1 ? [[`Merge: ${entry.parents.map(short).join(' ')}`] as Line] : []),
    [`Author: ${entry.author ?? 'you <you@example.com>'}`],
    [`Date:   ${commitDate(entry.time)}`],
    [''],
    ...entry.message.split('\n').map((line): Line => [`    ${line}`]),
  ]
}

export const log: RepoCommand = (context) => {
  const args = context.args.map((arg) => arg.replace(/^-(\d+)$/, '-n$1'))
  const { flags, values, operands, failure } = options(
    { ...context, args },
    { '--oneline': 'oneline', '--all': 'all', '--decorate': 'decorate', '--graph': 'graph' },
    { '-n': 'count', '--max-count': 'count' },
  )
  if (failure) return failure
  const { repo, git } = context
  const starts: string[] = []
  for (const rev of operands) {
    const id = resolveRev(git, repo, rev)
    if (!id) return ambiguous(rev)
    starts.push(id)
  }
  if (flags.has('all')) starts.push(...repo.branches.values(), ...repo.tracking.values())
  if (!operands.length) {
    const head = headId(repo)
    if (head) starts.push(head)
    else if (!flags.has('all')) {
      return error(`fatal: your current branch '${'branch' in repo.head ? repo.head.branch : 'HEAD'}' does not have any commits yet`)
    }
  }
  const count = values.get('count')?.at(-1)
  if (count !== undefined && !/^\d+$/.test(count)) return error(`fatal: '${count}': not an integer`)
  const commits = newestFirst(git, new Set(starts.flatMap((id) => [...ancestors(git, id)]))).slice(0, count === undefined ? undefined : Number(count))
  const drawn = flags.has('graph') ? graph(commits) : undefined
  if (flags.has('oneline')) {
    return {
      out: commits.flatMap((entry, index): Line[] => [
        [...(drawn ? [drawn[index].commit] : []), ['hash', short(entry.id)], ...decoration(repo, entry.id), ` ${subject(entry)}`],
        ...(drawn ? drawn[index].after.map((edge): Line => [edge]) : []),
      ]),
    }
  }
  if (!drawn) return { out: commits.flatMap((entry, index) => [...(index ? [[''] as Line] : []), ...fullEntry(repo, entry)]) }
  // With a graph, every line of an entry carries the columns; a merge's leaning edges share the line that names its parents.
  return {
    out: commits.flatMap((entry, index): Line[] => {
      const { commit, merge, padding, after } = drawn[index]
      const text = fullEntry(repo, entry)
      const lines = text.map((line, at): Line => [at === 0 ? commit : at === 1 && merge ? merge : padding, ...line])
      return [...lines, ...(index < commits.length - 1 || after.length ? [[padding.trimEnd()] as Line] : []), ...after.filter((edge) => edge !== merge).map((edge): Line => [edge])]
    }),
  }
}

export const restore: RepoCommand = (context) => {
  const { flags, operands, afterDashes = [], failure } = options(context, { '--staged': 'staged', '-S': 'staged', '--worktree': 'worktree', '-W': 'worktree' })
  if (failure) return failure
  const typed = [...operands, ...afterDashes]
  if (!typed.length) return error('fatal: you must specify path(s) to restore')
  const { repo, git, fs, root } = context
  const staged = flags.has('staged')
  const born = headId(repo) !== undefined
  if (staged && !born) return error('fatal: could not resolve HEAD')
  const source = staged ? treeOf(git, headId(repo)) : repo.index
  const chosen = select(context, typed, paths(source, repo.index), unknownPath)
  if ('failure' in chosen) return chosen.failure
  // A file with conflicts has no version in the staging area to restore from. Restoring it from the last commit settles it.
  const open = chosen.files.filter((path) => repo.merging?.conflicts.includes(path))
  if (open.length && (!staged || flags.has('worktree'))) return error(...open.map((path) => `error: path '${path}' is unmerged`))
  const index = staged ? copy(repo.index, source, chosen.files) : repo.index
  const touched = !staged || flags.has('worktree') ? checkoutFiles(context, fs, source, chosen.files) : fs
  const merging = repo.merging && { ...repo.merging, conflicts: repo.merging.conflicts.filter((path) => !open.includes(path)) }
  return { fs: saveRepo(touched, root, { ...repo, index, ...(merging && { merging }) }) }
}

function unstagedAfterReset(context: RepoContext, fs: RepoContext['fs'], repo: Repo): Line[] {
  const { unstaged } = inspect({ ...context, fs, repo })
  if (!unstaged.length) return []
  return [['Unstaged changes after reset:'], ...unstaged.map((change): Line => [`${change.kind === 'deleted' ? 'D' : 'M'}\t${change.path}`])]
}

export const reset: RepoCommand = (context) => {
  const { flags, operands, afterDashes, failure } = options(context, { '--soft': 'soft', '--mixed': 'mixed', '--hard': 'hard', '-q': 'quiet', '--quiet': 'quiet' })
  if (failure) return failure
  const { repo, git, fs, root } = context
  let rev: string | undefined
  let typed: string[]
  if (afterDashes) {
    rev = operands[0]
    typed = afterDashes
  } else {
    // Like git: a name that is a commit wins, then a file; anything else is ambiguous.
    const [first] = operands
    const isRev = first !== undefined && (resolveRev(git, repo, first) !== undefined || first === 'HEAD')
    if (first !== undefined && !isRev) {
      const { head, work } = inspect(context)
      const spec = pathspec(context, first)
      const known = !('failure' in spec) && paths(head, repo.index, work).some((path) => matches(spec, path))
      if (!known) return ambiguous(first)
    }
    rev = isRev ? first : undefined
    typed = isRev ? operands.slice(1) : operands
  }
  if (repo.merging && flags.has('soft') && !typed.length) return error('fatal: Cannot do a soft reset in the middle of a merge.')
  const target = resolveRev(git, repo, rev ?? 'HEAD')
  if (rev !== undefined && !target && !(rev === 'HEAD' && typed.length)) return ambiguous(rev)
  const tree = treeOf(git, target)
  const quiet = flags.has('quiet')

  if (typed.length) {
    const kind = ['hard', 'soft'].find((flag) => flags.has(flag))
    if (kind) return error(`fatal: Cannot do ${kind} reset with paths.`)
    const chosen = select(context, typed, paths(tree, repo.index), ambiguous)
    if ('failure' in chosen) return chosen.failure
    const next = { ...repo, index: copy(repo.index, tree, chosen.files) }
    return { fs: saveRepo(fs, root, next), out: quiet ? [] : unstagedAfterReset(context, fs, next) }
  }

  // Any reset that moves the whole branch ends a merge that was in progress.
  let next: Repo = { ...repo, merging: undefined }
  if (target) {
    next = 'branch' in repo.head ? { ...next, branches: new Map(repo.branches).set(repo.head.branch, target) } : { ...next, head: { detached: target } }
  }
  if (flags.has('soft')) return { fs: saveRepo(fs, root, next) }
  next = { ...next, index: tree }
  if (flags.has('hard')) {
    const files = paths(tree, repo.index, treeOf(git, headId(repo)))
    const written = checkoutFiles(context, fs, tree, files)
    const out: Line[] = target && !quiet ? [[`HEAD is now at ${short(target)} ${subject(git.commits.get(target)!)}`]] : []
    return { fs: saveRepo(written, root, next), out }
  }
  return { fs: saveRepo(fs, root, next), ...(quiet ? {} : { out: unstagedAfterReset(context, fs, next) }) }
}

export const localCommands = { status, add, commit, diff, log, restore, reset }
