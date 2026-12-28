// Pull requests (GitHub, `gh pr`) and merge requests (GitLab, `glab mr`) on the fake hosted repositories.
// The request lives in the world, never in the player's folder. Everything is made up: nothing is sent anywhere.
// Wording follows the real tools as closely as could be checked offline; lines not yet checked against a real
// gh or glab are listed in design/pro-p6-p7-spec.md ("[verify]").
import { strings } from '../strings'
import type { Command, CommandContext, CommandResult } from './commands'
import { GH_USER } from './gh'
import { merge3 } from './git/merge3'
import { addCommit, ancestors, findRepo, mergeBase, newestFirst, pullsOf, saveRepo, serverKey, setPulls, treeOf, type GitWorld, type PullRequest, type Repo, type Tree } from './git/model'
import type { Line } from './types'
import { table } from './table'

export type Tool = 'gh' | 'glab'

export type Kind = {
  tool: Tool
  /** The word after the tool: gh pr, glab mr. */
  group: 'pr' | 'mr'
  host: string
  hostName: string
  noun: string
  mark: string
}

export const KINDS: Record<Tool, Kind> = {
  gh: { tool: 'gh', group: 'pr', host: 'github.com', hostName: 'GitHub', noun: 'pull request', mark: '#' },
  glab: { tool: 'glab', group: 'mr', host: 'gitlab.com', hostName: 'GitLab', noun: 'merge request', mark: '!' },
}

export type Spec = { flags: Record<string, string>; valued: Record<string, string> }

const SPECS: Record<Tool, Record<string, Spec>> = {
  gh: {
    create: { flags: { '--fill': 'fill', '-f': 'fill' }, valued: { '--title': 'title', '-t': 'title', '--body': 'body', '-b': 'body', '--base': 'base', '-B': 'base', '--head': 'head', '-H': 'head' } },
    view: { flags: { '--comments': 'comments', '-c': 'comments', '--web': 'web', '-w': 'web' }, valued: {} },
    list: { flags: {}, valued: {} },
    merge: { flags: { '--merge': 'merge', '-m': 'merge', '--squash': 'squash', '-s': 'squash', '--rebase': 'rebase', '-r': 'rebase', '--delete-branch': 'delete', '-d': 'delete' }, valued: {} },
  },
  glab: {
    create: { flags: { '--fill': 'fill', '-f': 'fill', '--yes': 'yes', '-y': 'yes' }, valued: { '--title': 'title', '-t': 'title', '--description': 'body', '-d': 'body', '--target-branch': 'base', '-b': 'base', '--source-branch': 'head', '-s': 'head' } },
    view: { flags: { '--comments': 'comments', '-c': 'comments', '--web': 'web', '-w': 'web' }, valued: {} },
    list: { flags: {}, valued: {} },
    merge: { flags: { '--squash': 'squash', '-s': 'squash', '--rebase': 'rebase', '-r': 'rebase', '--remove-source-branch': 'delete', '-d': 'delete', '--yes': 'yes', '-y': 'yes' }, valued: {} },
  },
}

export type Parsed = { flags: Set<string>; values: Map<string, string>; operands: string[]; failure?: string }

export function parse(args: string[], spec: Spec): Parsed {
  const result: Parsed = { flags: new Set(), values: new Map(), operands: [] }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (!arg.startsWith('-') || arg === '-') {
      result.operands.push(arg)
      continue
    }
    const equals = arg.startsWith('--') ? arg.indexOf('=') : -1
    const name = equals < 0 ? arg : arg.slice(0, equals)
    if (Object.hasOwn(spec.valued, name)) {
      const value = equals < 0 ? args[++i] : arg.slice(equals + 1)
      if (value === undefined) result.failure ??= `flag needs an argument: ${name}`
      else result.values.set(spec.valued[name], value)
    } else if (equals < 0 && Object.hasOwn(spec.flags, name)) result.flags.add(spec.flags[name])
    else result.failure ??= `unknown flag: ${arg}`
  }
  return result
}

export const lines = (...text: string[]): Line[] => text.map((line) => [line])
export const errors = (...text: string[]): CommandResult => ({ errors: text })

export const PLACEHOLDER = /<[^<>\n]+>/

export type Target = { world: GitWorld; repo: Repo; root: string; key: string; url: string; name: string; branches: ReadonlyMap<string, string> }

/** Finds the hosted repository the folder's `origin` points at, or says why not. */
export function locate(context: CommandContext, kind: Kind): Target | CommandResult {
  const found = findRepo(context.fs, context.cwd)
  if (!found) return errors(kind.tool === 'gh' ? 'failed to run git: fatal: not a git repository (or any of the parent directories): .git' : 'fatal: not a git repository (or any of the parent directories): .git')
  const { repo, root } = found
  const remoteName = repo.remotes.has('origin') ? 'origin' : [...repo.remotes.keys()][0]
  if (remoteName === undefined) return errors('no git remotes found')
  const url = repo.remotes.get(remoteName)!
  const key = serverKey(url)
  if (!key || key.split('/')[0] !== kind.host) {
    return errors(
      kind.tool === 'gh'
        ? 'none of the git remotes configured for this repository point to a known GitHub host. To tell gh about a new GitHub host, please use `gh auth login`'
        : 'none of the git remotes configured for this repository point to a known GitLab host. Please use `glab auth login` to authenticate and configure a new host for glab',
    )
  }
  const world = context.git
  if (!world.signedIn.has(kind.host)) {
    return errors(
      ...(kind.tool === 'gh'
        ? ['To get started with GitHub CLI, please run:  gh auth login', 'Alternatively, populate the GH_TOKEN environment variable with a GitHub API authentication token.']
        : ['glab: you are not signed in to gitlab.com. Run `glab auth login` to sign in.']),
    )
  }
  const branches = world.servers.get(key)
  if (!branches) return errors(`Could not resolve to a Repository with the name '${key.split('/').slice(1).join('/')}'. (repository)`)
  return { world, repo, root, key, url: url.replace(/\.git\/?$/, '').replace(/^git@([^:]+):/, 'https://$1/'), name: key.split('/').slice(1).join('/'), branches }
}

export const isTarget = (found: Target | CommandResult): found is Target => 'key' in found

export const address = (target: Target, kind: Kind, number: number) =>
  `https://${kind.host}/${target.name}${kind.tool === 'gh' ? '/pull/' : '/-/merge_requests/'}${number}`

/** Commits on `head` that `base` does not have, newest first. */
export function ahead(world: GitWorld, head: string, base: string) {
  const known = ancestors(world, base)
  return newestFirst(world, [...ancestors(world, head)].filter((id) => !known.has(id)))
}

export function resolve(target: Target, kind: Kind, operand: string | undefined): PullRequest | CommandResult {
  const all = pullsOf(target.world, target.key)
  if (operand === undefined) {
    const branch = 'branch' in target.repo.head ? target.repo.head.branch : undefined
    const mine = all.filter((pull) => pull.head === branch)
    const pick = [...mine].reverse().find((pull) => pull.state === 'open') ?? mine.at(-1)
    return pick ?? errors(`no ${kind.noun}s found for branch "${branch ?? 'HEAD'}"`)
  }
  const number = /^\D*(\d+)\/?$/.exec(operand)
  const pick = number ? all.find((pull) => pull.number === Number(number[1])) : [...all].reverse().find((pull) => pull.head === operand)
  if (pick) return pick
  return errors(number ? `Could not resolve to a ${kind.tool === 'gh' ? 'PullRequest' : 'MergeRequest'} with the number of ${number[1]}. (repository.pullRequest)` : `no ${kind.noun}s found for branch "${operand}"`)
}

export const isPull = (found: PullRequest | CommandResult): found is PullRequest => 'number' in found

const replace = (world: GitWorld, key: string, pull: PullRequest) =>
  setPulls(world, key, pullsOf(world, key).map((each) => (each.number === pull.number ? pull : each)))

/** The first line of a branch name turned into words, as gh does for a title when there are several commits. */
const wordsOf = (branch: string) => branch.replace(/[-_]/g, ' ')

function create(kind: Kind, target: Target, parsed: Parsed): CommandResult {
  const { flags, values } = parsed
  const { world, repo, key } = target
  if (parsed.operands.length) return errors(`unknown argument "${parsed.operands[0]}"; please quote all values that have spaces`)
  if (kind.tool === 'glab' && !flags.has('yes')) return errors(strings.simulator.requestYes('glab', 'create'))
  if (!flags.has('fill') && values.get('title') === undefined) return errors(strings.simulator.requestFill(kind.tool))

  const given = values.get('head')
  const head = given ?? ('branch' in repo.head ? repo.head.branch : undefined)
  if (head === undefined) return errors('aborted: you are not currently on a branch')
  const onServer = target.branches.get(head)
  if (!onServer) return errors(`aborted: you must first push the current branch to a remote, or use the --${kind.tool === 'gh' ? 'head' : 'source-branch'} flag`)
  const base = values.get('base') ?? (target.branches.has('main') ? 'main' : [...target.branches.keys()].sort()[0])
  const baseTip = target.branches.get(base)
  if (!baseTip) return errors(`${kind.tool === 'gh' ? 'Base ref must be a branch' : 'invalid target branch'}: ${base}`)
  if (head === base) return errors(`head branch "${head}" is the same as base branch "${base}", cannot create a ${kind.noun}`)

  const existing = pullsOf(world, key).find((pull) => pull.state === 'open' && pull.head === head && pull.base === base)
  if (existing) {
    return errors(
      kind.tool === 'gh'
        ? `a pull request for branch "${head}" into branch "${base}" already exists:`
        : `failed to create merge request: Another open merge request already exists for this source branch: !${existing.number}`,
      ...(kind.tool === 'gh' ? [address(target, kind, existing.number)] : []),
    )
  }
  const commits = ahead(world, onServer, baseTip)
  if (!commits.length) return errors(`${kind.tool === 'gh' ? 'pull request create failed: GraphQL: ' : 'failed to create merge request: '}No commits between ${base} and ${head}${kind.tool === 'gh' ? ' (createPullRequest)' : ''}`)

  const filled = commits.length === 1 ? commits[0].message.split('\n') : [wordsOf(head)]
  const title = values.get('title') ?? filled[0]
  const body = values.get('body') ?? (flags.has('fill') ? filled.slice(1).join('\n').trim() : '')
  for (const text of [title, body]) if (PLACEHOLDER.test(text)) return errors(strings.simulator.requestPlaceholder(text.match(PLACEHOLDER)![0]))

  const number = Math.max(world.pullCount?.get(key) ?? 0, ...pullsOf(world, key).map((pull) => pull.number)) + 1
  const pull: PullRequest = { number, title, body, base, head, author: GH_USER, state: 'open', comments: [] }
  const next = setPulls(world, key, [...pullsOf(world, key), pull])
  const out: Line[] =
    kind.tool === 'gh'
      ? lines('', `Creating pull request for ${head} into ${base} in ${target.name}`, '', address(target, kind, number))
      : lines('', `Creating merge request for ${head} into ${base} in ${target.name}`, '', `!${number} ${title} (${head})`, ` ${address(target, kind, number)}`)
  return { git: next, out }
}

function view(kind: Kind, target: Target, pull: PullRequest, parsed: Parsed): CommandResult {
  const link = address(target, kind, pull.number)
  if (parsed.flags.has('web')) return { out: lines(`Opening ${link.replace('https://', '')} in your browser.`) }
  const [headTip, baseTip] = [target.branches.get(pull.head), target.branches.get(pull.base)]
  const count = pull.size ?? (headTip && baseTip ? ahead(target.world, headTip, baseTip).length : 0)
  const comments = parsed.flags.has('comments')
  const note = (each: PullRequest['comments'][number]) => `${each.author} (Member)${each.state ? ` • ${each.state[0].toUpperCase()}${each.state.slice(1)}` : ' • Commented'}`
  if (kind.tool === 'gh') {
    const state = pull.state === 'merged' ? 'Merged' : pull.state === 'closed' ? 'Closed' : 'Open'
    const verb = pull.state === 'merged' ? 'merged' : 'wants to merge'
    const header = lines(
      `${pull.title} ${kind.mark}${pull.number}`,
      `${state} • ${pull.author} ${verb} ${count === 1 ? '1 commit' : `${count} commits`} into ${pull.base} from ${pull.head}`,
      '',
    )
    const body = lines(pull.body ? `  ${pull.body.split('\n').join('\n  ')}` : '  No description provided', '')
    const talk = comments ? pull.comments.flatMap((each) => lines(note(each), `  ${each.body}`, '')) : []
    return { out: [...header, ...body, ...talk, ...lines(`View this pull request on GitHub: ${link}`)] }
  }
  const state = pull.state === 'open' ? 'opened' : pull.state
  const meta = lines(
    `title:\t${pull.title}`,
    `state:\t${state}`,
    `author:\t${pull.author}`,
    `comments:\t${pull.comments.length}`,
    `number:\t${pull.number}`,
    `url:\t${link}`,
    '--',
    pull.body || 'No description provided',
  )
  const talk = comments ? pull.comments.flatMap((each) => lines('', note(each), each.body)) : []
  return { out: [...meta, ...talk] }
}

function list(kind: Kind, target: Target): CommandResult {
  const open = pullsOf(target.world, target.key).filter((pull) => pull.state === 'open')
  if (!open.length) return { out: lines('', `No open ${kind.noun}s in ${target.name}`, '') }
  if (kind.tool === 'gh') {
    return {
      out: [...lines('', `Showing ${open.length} of ${open.length} open pull request${open.length === 1 ? '' : 's'} in ${target.name}`, ''), ...table(open.map((pull) => [`${kind.mark}${pull.number}`, pull.title, pull.head, 'about 1 minute ago']), [1, 2])],
    }
  }
  return { out: [...lines(`Showing ${open.length} open merge request${open.length === 1 ? '' : 's'} on ${target.name}. (Page 1)`, ''), ...table(open.map((pull) => [`!${pull.number}`, `${target.name}!${pull.number}`, pull.title, `(${pull.base}) ← (${pull.head})`]), [2]), ['']] }
}

/** Each file takes the side that changed it; a file both sides changed is merged line by line. Undefined when that is not clean. */
function mergeTrees(base: Tree, ours: Tree, theirs: Tree): Tree | undefined {
  const merged = new Map<string, string>()
  for (const path of new Set([...base.keys(), ...ours.keys(), ...theirs.keys()])) {
    const [b, o, t] = [base.get(path), ours.get(path), theirs.get(path)]
    if (o === t || b === t) {
      if (o !== undefined) merged.set(path, o)
    } else if (b === o) {
      if (t !== undefined) merged.set(path, t)
    } else if (o === undefined || t === undefined) return undefined
    else {
      const result = merge3(b ?? '', o, t, 'base', 'branch')
      if (result.conflicts) return undefined
      merged.set(path, result.text)
    }
  }
  return merged
}

function merge(context: CommandContext, kind: Kind, target: Target, pull: PullRequest, parsed: Parsed, runGit: Command): CommandResult {
  const { flags } = parsed
  const label = kind.tool === 'gh' ? `${target.name}#${pull.number}` : `!${pull.number}`
  if (flags.has('rebase')) return errors(strings.simulator.requestRebase())
  if (kind.tool === 'glab' && !flags.has('yes')) return errors(strings.simulator.requestYes('glab', 'merge'))
  if (kind.tool === 'gh' && !['merge', 'squash'].some((flag) => flags.has(flag))) {
    return { errors: ['--merge, --rebase, or --squash required when not running interactively'], tips: [strings.simulator.requestMethod('gh', '--merge')] }
  }
  if (pull.state === 'merged') return errors(kind.tool === 'gh' ? `! Pull request ${label} was already merged` : 'this merge request has already been merged')
  if (pull.state === 'closed') return errors(kind.tool === 'gh' ? `Pull request ${label} is closed` : `merge request !${pull.number} is closed`)

  const { world, key } = target
  const [baseTip, headTip] = [target.branches.get(pull.base), target.branches.get(pull.head)]
  if (!baseTip || !headTip) return errors(`${kind.noun} ${kind.mark}${pull.number} has no branch to merge`)
  const common = mergeBase(world, baseTip, headTip)
  const tree = mergeTrees(treeOf(world, common), treeOf(world, baseTip), treeOf(world, headTip))
  if (!tree) {
    return errors(kind.tool === 'gh' ? `X Pull request ${label} is not mergeable: the merge commit cannot be cleanly created.` : 'merge conflicts exist; resolve the conflicts and try again, or merge locally')
  }
  const squash = flags.has('squash')
  const message = squash
    ? `${pull.title} (${kind.mark}${pull.number})`
    : kind.tool === 'gh'
      ? `Merge pull request #${pull.number} from ${target.name.split('/')[0]}/${pull.head}\n\n${pull.title}`
      : `Merge branch '${pull.head}' into '${pull.base}'\n\n${pull.title}\n\nSee merge request ${target.name}!${pull.number}`
  const made = addCommit(world, squash ? [baseTip] : [baseTip, headTip], message, tree)
  const server = new Map(target.branches).set(pull.base, made.id)
  if (flags.has('delete')) server.delete(pull.head)
  let next: GitWorld = { ...made.world, servers: new Map(made.world.servers).set(key, server) }
  next = replace(next, key, { ...pull, state: 'merged', size: ahead(world, headTip, baseTip).length })

  const out: Line[] = kind.tool === 'gh' ? lines(`✓ ${squash ? 'Squashed and merged' : 'Merged'} pull request ${label} (${pull.title})`) : lines(`- Merging merge request !${pull.number}`, '✓ Merged!')
  // glab removes the hosted branch only: your copy and your branch are yours to tidy. (Not checked against a real glab.)
  if (!flags.has('delete') || kind.tool === 'glab') return { git: next, out }

  // gh does more: switch off the branch, bring main up to date, remove your copy, then the hosted one.
  let state = { ...context, git: next }
  const run = (...args: string[]) => {
    const result = runGit({ ...state, name: 'git', args })
    state = { ...state, fs: result.fs ?? state.fs, git: result.git ?? state.git }
    return result
  }
  const problems: string[] = []
  const found = findRepo(state.fs, state.cwd)
  const current = found && 'branch' in found.repo.head ? found.repo.head.branch : undefined
  let switched = false
  if (found && current === pull.head) {
    const moved = run('switch', pull.base)
    if (moved.errors?.length) problems.push(...moved.errors)
    else {
      switched = true
      const pulled = run('pull')
      if (pulled.errors?.length) problems.push(...pulled.errors)
    }
  }
  const after = findRepo(state.fs, state.cwd)
  if (after && after.repo.branches.has(pull.head) && (current !== pull.head || switched)) {
    run('branch', '-D', pull.head)
    out.push([switched ? `✓ Deleted local branch ${pull.head} and switched to branch ${pull.base}` : `✓ Deleted local branch ${pull.head}`])
  }
  const last = findRepo(state.fs, state.cwd)
  if (last) {
    const remoteName = last.repo.remotes.has('origin') ? 'origin' : [...last.repo.remotes.keys()][0]
    const tracking = new Map(last.repo.tracking)
    tracking.delete(`${remoteName}/${pull.head}`)
    state = { ...state, fs: saveRepo(state.fs, last.root, { ...last.repo, tracking }) }
  }
  out.push([`✓ Deleted remote branch ${pull.head}`])
  return { fs: state.fs, git: state.git, out, errors: problems }
}

/**
 * The `pr` (gh) or `mr` (glab) part of the command. `runGit` runs the real git simulation, which `--delete-branch` uses
 * to switch branches and remove yours; it is passed in so this file does not import the git commands.
 */
export const requests = (tool: Tool, runGit: Command): Command => (context) => {
  const kind = KINDS[tool]
  const [, action, ...rest] = context.args
  const spec = action === undefined ? undefined : Object.hasOwn(SPECS[tool], action) ? SPECS[tool][action] : undefined
  const scope = strings.simulator.requestScope(tool, kind.group)
  if (!spec) {
    return action === undefined
      ? { out: lines(`Work with ${kind.hostName} ${kind.noun}s.`, '', 'USAGE', `  ${tool} ${kind.group} <command> [flags]`), tips: [scope] }
      : { errors: [`unknown command "${action}" for "${tool} ${kind.group}"`], tips: [scope] }
  }
  const parsed = parse(rest, spec)
  if (parsed.failure) return errors(parsed.failure)
  const target = locate(context, kind)
  if (!isTarget(target)) return target
  if (action === 'create') return create(kind, target, parsed)
  if (action === 'list') return list(kind, target)
  const pull = resolve(target, kind, parsed.operands[0])
  if (!isPull(pull)) return pull
  return action === 'view' ? view(kind, target, pull, parsed) : merge(context, kind, target, pull, parsed, runGit)
}

