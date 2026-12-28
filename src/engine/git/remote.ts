// git clone, remote, fetch, pull and push, against fake hosted repositories held in the world.
import { strings } from '../../strings'
import type { CommandResult } from '../commands'
import { list, makeDir, resolvePath, writeFile } from '../fs'
import type { Line } from '../types'
import { changes } from './diff'
import { error, gitPath, options, print, type GitContext, type RepoCommand, type RepoContext } from './context'
import { merge, validName } from './branches'
import { configValue } from './config'
import { ancestors, emptyRepo, findRepo, headId, HOSTS, pullsOf, resolveRev, saveRepo, serverKey, serverTagsOf, setPulls, short, treeOf, type GitWorld, type Repo, type Tag } from './model'

const COULD_NOT_READ = ['fatal: Could not read from remote repository.', '', 'Please make sure you have the correct access rights', 'and the repository exists.']

export const remote: RepoCommand = (context) => {
  const [action, ...rest] = context.args
  const { repo, fs, root } = context
  const save = (next: Partial<Repo>): CommandResult => ({ fs: saveRepo(fs, root, { ...repo, ...next }) })

  if (action === undefined || action === '-v' || action === '--verbose') {
    const names = [...repo.remotes.keys()].sort()
    if (!action) return print(...names)
    return print(...names.flatMap((name) => [`${name}\t${repo.remotes.get(name)} (fetch)`, `${name}\t${repo.remotes.get(name)} (push)`]))
  }
  if (action === 'add') {
    const { operands, failure } = options({ ...context, sub: 'remote add', args: rest })
    if (failure) return failure
    if (operands.length !== 2) return error('usage: git remote add [<options>] <name> <url>')
    const [name, url] = operands
    if (!validName(name)) return error(`fatal: '${name}' is not a valid remote name`)
    if (repo.remotes.has(name)) return error(`error: remote ${name} already exists.`)
    return save({ remotes: new Map(repo.remotes).set(name, url) })
  }
  if (action === 'remove' || action === 'rm') {
    if (rest.length !== 1) return error('usage: git remote remove <name>')
    const [name] = rest
    if (!repo.remotes.has(name)) return error(`error: No such remote: '${name}'`)
    const remotes = new Map(repo.remotes)
    remotes.delete(name)
    const tracking = new Map([...repo.tracking].filter(([ref]) => !ref.startsWith(`${name}/`)))
    const upstream = new Map([...repo.upstream].filter(([, value]) => value.remote !== name))
    return save({ remotes, tracking, upstream })
  }
  if (action === 'set-url') {
    if (rest.length !== 2) return error('usage: git remote set-url [--push] <name> <newurl> [<oldurl>]')
    const [name, url] = rest
    if (!repo.remotes.has(name)) return error(`error: No such remote '${name}'`)
    return save({ remotes: new Map(repo.remotes).set(name, url) })
  }
  if (action === 'get-url') {
    if (rest.length !== 1) return error('usage: git remote get-url [--push] [--all] <name>')
    const url = repo.remotes.get(rest[0])
    return url === undefined ? error(`error: No such remote '${rest[0]}'`) : print(url)
  }
  return error(`error: unknown subcommand: \`${action}'`, strings.simulator.gitOptions('remote'))
}

/** The page where a new branch becomes a pull request (GitHub) or merge request (GitLab). */
function requestLink(url: string, branch: string): Line[] {
  const match = /^(?:https:\/\/|git@|ssh:\/\/git@)([\w.-]+)[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(url)
  if (!match) return []
  const [, host, owner, name] = match
  if (host === 'github.com') {
    return [['remote: '], [`remote: Create a pull request for '${branch}' on GitHub by visiting:`], [`remote:      https://github.com/${owner}/${name}/pull/new/${branch}`], ['remote: ']]
  }
  if (host === 'gitlab.com') {
    const link = `https://gitlab.com/${owner}/${name}/-/merge_requests/new?merge_request%5Bsource_branch%5D=${encodeURIComponent(branch)}`
    return [['remote: '], [`remote: To create a merge request for ${branch}, visit:`], [`remote:   ${link}`], ['remote: ']]
  }
  return []
}

/** Whether a server key, "host/owner/name", is on GitLab: the whole host, so gitlab.com.example is not. */
const onGitLab = (key: string) => key.split('/')[0] === 'gitlab.com'

/** What the host says when a branch only takes pull requests. Not checked against a real GitHub or GitLab. */
const protectedLines = (url: string, branch: string): Line[] =>
  onGitLab(serverKey(url)!)
    ? [['remote: GitLab: You are not allowed to push code to protected branches on this project.']]
    : [[`remote: error: GH006: Protected branch update failed for refs/heads/${branch}.`], ['remote: error: Changes must be made through a pull request.']]

/** How many commits a hosted branch has that its base does not. */
function carried(world: GitWorld, key: string, head: string, base: string) {
  const known = ancestors(world, world.servers.get(key)?.get(base))
  return [...ancestors(world, world.servers.get(key)?.get(head))].filter((id) => !known.has(id)).length
}

/** git push --delete: removes branches from the hosted repository. */
function deleteRemote(context: RepoContext, remoteName: string, url: string, names: string[]): CommandResult {
  const { repo, git, fs, root } = context
  if (!names.length) return error('fatal: --delete doesn\'t make sense without any refs')
  const blocked = unreachable(git, url)
  if (blocked) return error(...blocked)
  const key = serverKey(url)!
  const server = new Map(git.servers.get(key)!)
  const tracking = new Map(repo.tracking)
  const lines: Line[] = []
  const errors: string[] = []
  const serverTags = new Map(serverTagsOf(git, key))
  for (const typed of names) {
    const name = typed.replace(/^refs\/tags\//, '')
    if (!server.has(name) && serverTags.has(name)) {
      serverTags.delete(name)
      lines.push([` - [deleted]         ${name}`])
    } else if (!server.has(name)) {
      errors.push(`error: unable to delete '${name}': remote ref does not exist`, `error: failed to push some refs to '${url}'`)
    } else if (git.protectedBranches?.get(key)?.includes(name)) {
      lines.push(...protectedLines(url, name), [` ! [remote rejected] ${name} (protected branch hook declined)`])
      errors.push(`error: failed to push some refs to '${url}'`)
    } else {
      server.delete(name)
      tracking.delete(`${remoteName}/${name}`)
      lines.push([` - [deleted]         ${name}`])
    }
  }
  const remoteLines = lines.filter((line) => typeof line[0] === 'string' && line[0].startsWith('remote:'))
  const refLines = lines.filter((line) => !remoteLines.includes(line))
  let world: GitWorld = { ...git, servers: new Map(git.servers).set(key, server), serverTags: new Map(git.serverTags).set(key, serverTags) }
  // Like the real hosts: taking away the branch of an open pull request closes it, unmerged.
  const gone = names.filter((name) => !server.has(name))
  const open = pullsOf(world, key).filter((pull) => pull.state === 'open' && gone.includes(pull.head))
  if (open.length) world = setPulls(world, key, pullsOf(world, key).map((pull) => (open.includes(pull) ? { ...pull, state: 'closed' as const, size: carried(git, key, pull.head, pull.base) } : pull)))
  return { fs: saveRepo(fs, root, { ...repo, tracking }), git: world, out: [...remoteLines, [`To ${url}`], ...refLines, ...errors.map((line): Line => [line])] }
}

const isSsh = (url: string) => /^(git@|ssh:\/\/)/.test(url)

function unreachable(world: GitWorld, url: string): string[] | undefined {
  const key = serverKey(url)
  if (!key) return [`fatal: '${url}' does not appear to be a git repository`, ...COULD_NOT_READ]
  const host = key.split('/')[0]
  if ((HOSTS as readonly string[]).includes(host) && !world.signedIn.has(host)) {
    if (isSsh(url)) return [`git@${host}: Permission denied (publickey).`, ...COULD_NOT_READ]
    const reason = host === 'gitlab.com' ? 'remote: HTTP Basic: Access denied.' : 'remote: Invalid username or token. Password authentication is not supported for Git operations.'
    return [reason, `fatal: Authentication failed for '${url.replace(/\/?$/, '/')}'`]
  }
  if (!world.servers.has(key)) {
    if (isSsh(url)) return ['ERROR: Repository not found.', ...COULD_NOT_READ]
    return ['remote: Repository not found.', `fatal: repository '${url.replace(/\/?$/, '/')}' not found`]
  }
  return undefined
}

/** Objects a push would send: each new commit, its folder listing and its changed files. */
function objectCount(world: GitWorld, tips: string[], known: Iterable<string>): number {
  const have = new Set<string>()
  for (const id of known) for (const old of ancestors(world, id)) have.add(old)
  const fresh = new Set<string>()
  for (const tip of tips) for (const id of ancestors(world, tip)) if (!have.has(id)) fresh.add(id)
  let count = 0
  for (const id of fresh) {
    const commit = world.commits.get(id)!
    const parent = commit.parents[0] ? world.commits.get(commit.parents[0])!.tree : new Map<string, string>()
    count += 2 + changes(parent, commit.tree).filter((change) => change.kind !== 'deleted').length
  }
  return count
}

function transferLines(count: number): Line[] {
  const total: Line = [`Total ${count} (delta 0), reused 0 (delta 0), pack-reused 0 (from 0)`]
  if (!count) return [total]
  const bytes = count * 87
  return [
    [`Enumerating objects: ${count}, done.`],
    [`Counting objects: 100% (${count}/${count}), done.`],
    [`Writing objects: 100% (${count}/${count}), ${bytes} bytes | ${bytes}.00 KiB/s, done.`],
    total,
  ]
}

const currentBranch = (repo: Repo) => ('branch' in repo.head ? repo.head.branch : undefined)

export const push: RepoCommand = (context) => {
  const { flags, operands, failure } = options(context, {
    '-u': 'upstream', '--set-upstream': 'upstream', '-f': 'force', '--force': 'force', '-d': 'delete', '--delete': 'delete', '--tags': 'tags',
  })
  if (failure) return failure
  const { repo, git, fs, root } = context
  const branch = currentBranch(repo)
  const upstream = branch ? repo.upstream.get(branch) : undefined

  let remoteName = operands[0] ?? upstream?.remote
  if (remoteName === undefined) {
    if (!repo.remotes.size) {
      return error(
        'fatal: No configured push destination.',
        'Either specify the URL from the command-line or configure a remote repository using',
        '',
        '    git remote add <name> <url>',
        '',
        'and then push using the remote name',
        '',
        '    git push <name>',
        '',
      )
    }
    remoteName = repo.remotes.has('origin') ? 'origin' : [...repo.remotes.keys()][0]
  }
  const named = repo.remotes.has(remoteName)
  const url = repo.remotes.get(remoteName) ?? remoteName
  if (!named && !serverKey(url)) return error(`fatal: '${remoteName}' does not appear to be a git repository`, ...COULD_NOT_READ)

  if (flags.has('delete')) return deleteRemote(context, remoteName, url, operands.slice(1))

  // Which local commits go to which remote branches. A name that is a tag and not a branch sends the tag.
  let specs = operands.slice(1)
  if (specs[0] === 'tag' && specs.length > 1) specs = specs.slice(1)
  const tagNames = [
    ...(flags.has('tags') ? [...(repo.tags?.keys() ?? [])].sort() : []),
    ...specs.map((spec) => spec.replace(/^\+/, '').replace(/^refs\/tags\//, '')).filter((name, at) => repo.tags?.has(name) && (!repo.branches.has(name) || specs[at].startsWith('refs/tags/'))),
  ]
  specs = specs.filter((spec) => !tagNames.includes(spec.replace(/^\+/, '').replace(/^refs\/tags\//, '')))
  if (!specs.length && !flags.has('tags') && !tagNames.length) {
    if (!branch) {
      return error('fatal: You are not currently on a branch.', 'To push the history leading to the current (detached HEAD)', 'state now, use', '', `    git push ${remoteName} HEAD:<name-of-remote-branch>`, '')
    }
    const usual = upstream?.remote ?? 'origin'
    if (!upstream && remoteName === usual && !flags.has('upstream')) {
      return error(
        `fatal: The current branch ${branch} has no upstream branch.`,
        'To push the current branch and set the remote as upstream, use',
        '',
        `    git push --set-upstream ${remoteName} ${branch}`,
        '',
        "To have this happen automatically for branches without a tracking",
        "upstream, see 'push.autoSetupRemote' in 'git help config'.",
        '',
      )
    }
    specs = [upstream && upstream.remote === remoteName ? `${branch}:${upstream.branch}` : branch]
  }

  const plan: { source: string; target: string; id: string; force: boolean }[] = []
  for (const spec of specs) {
    const force = spec.startsWith('+') || flags.has('force')
    const [source, target = source] = spec.replace(/^\+/, '').split(':')
    const id = resolveRev(git, repo, source)
    if (!id) return error(`error: src refspec ${source} does not match any`, `error: failed to push some refs to '${url}'`)
    const destination = target === 'HEAD' || target === '@' ? branch : target
    if (!destination || !validName(destination)) {
      return error(`error: The destination you provided is not a full refname (i.e.,`, 'starting with "refs/"). gitowl only pushes branches.', `error: failed to push some refs to '${url}'`)
    }
    plan.push({ source: source === 'HEAD' || source === '@' ? (branch ?? source) : source, target: destination, id, force })
  }

  const blocked = unreachable(git, url)
  if (blocked) return error(...blocked)

  const key = serverKey(url)!
  const server = new Map(git.servers.get(key)!)
  const hadBranches = server.size > 0
  const lines: Line[] = []
  const errors: string[] = []
  const tracking = new Map(repo.tracking)
  const upstreams = new Map(repo.upstream)
  const after: Line[] = []
  const sending: string[] = []
  const before = [...server.values()]
  for (const { source, target, id, force } of plan) {
    const old = server.get(target)
    const local = repo.branches.has(source) ? source : undefined
    const label = `${source} -> ${target}`
    if (old !== id && git.protectedBranches?.get(key)?.includes(target)) {
      // The host takes the objects, then refuses to move the branch.
      sending.push(id)
      lines.push(...protectedLines(url, target), [` ! [remote rejected] ${label} (${onGitLab(key) ? 'pre-receive' : 'protected branch'} hook declined)`])
      errors.push(`error: failed to push some refs to '${url}'`)
      continue
    }
    if (old === id) {
      lines.push([`= [up to date]      ${label}`])
    } else if (old && !ancestors(git, id).has(old) && !force) {
      const known = ancestors(git, headId(repo)).has(old) || [...repo.tracking.values()].includes(old)
      lines.push([['unstaged', ` ! [rejected]        ${label} (${known ? 'non-fast-forward' : 'fetch first'})`]])
      // Git words it differently once you have downloaded the work you lack.
      if (!errors.length) errors.push(
        `error: failed to push some refs to '${url}'`,
        ...(known
          ? ['hint: Updates were rejected because the tip of your current branch is behind', 'hint: its remote counterpart. If you want to integrate the remote changes,', "hint: use 'git pull' before pushing again."]
          : ['hint: Updates were rejected because the remote contains work that you do not', 'hint: have locally. This is usually caused by another repository pushing to', 'hint: the same ref. If you want to integrate the remote changes, use', "hint: 'git pull' before pushing again."]),
        "hint: See the 'Note about fast-forwards' in 'git push --help' for details.",
      )
      continue
    } else {
      sending.push(id)
      server.set(target, id)
      if (!old) lines.push([` * [new branch]      ${label}`])
      else if (ancestors(git, id).has(old)) lines.push([`   ${short(old)}..${short(id)}  ${label}`])
      else lines.push([` + ${short(old)}...${short(id)} ${label} (forced update)`])
      if (!old && hadBranches && local) lines.unshift(...requestLink(url, target))
    }
    if (named) tracking.set(`${remoteName}/${target}`, id)
    if (flags.has('upstream') && named && local) {
      upstreams.set(local, { remote: remoteName, branch: target })
      after.push([`branch '${local}' set up to track '${remoteName}/${target}'.`])
    }
  }

  // Tags: new ones go up; one that is already there with another meaning needs --force.
  const serverTags = new Map(serverTagsOf(git, key))
  for (const name of new Set(tagNames)) {
    const mine = repo.tags!.get(name)!
    const old = serverTags.get(name)
    const same = (a: Tag, b: Tag) => a.target === b.target && a.message === b.message
    if (old && same(old, mine)) lines.push([`= [up to date]      ${name} -> ${name}`])
    else if (old && !flags.has('force') && !specs.concat(operands).some((spec) => spec === `+${name}`)) {
      lines.push([['unstaged', ` ! [rejected]        ${name} -> ${name} (already exists)`]])
      if (!errors.length) errors.push(`error: failed to push some refs to '${url}'`, 'hint: Updates were rejected because the tag already exists in the remote.')
    } else {
      sending.push(mine.target)
      serverTags.set(name, mine)
      lines.push(old ? [` + ${short(old.target)}...${short(mine.target)} ${name} -> ${name} (forced update)`] : [` * [new tag]         ${name} -> ${name}`])
    }
  }

  const world: GitWorld = { ...git, servers: new Map(git.servers).set(key, server), ...(tagNames.length && { serverTags: new Map(git.serverTags).set(key, serverTags) }) }
  const next = saveRepo(fs, root, { ...repo, tracking, upstream: upstreams })
  if (lines.every((line) => typeof line[0] === 'string' && line[0].startsWith('='))) {
    return { fs: next, git: world, out: [['Everything up-to-date'], ...after] }
  }
  const transfer = sending.length ? transferLines(objectCount(git, sending, before)) : []
  const remoteLines = lines.filter((line) => typeof line[0] === 'string' && line[0].startsWith('remote:'))
  const refLines = lines.filter((line) => !remoteLines.includes(line))
  // Git prints the rejection advice after the list of branches, so it goes at the end of the output.
  return { fs: next, git: world, out: [...transfer, ...remoteLines, [`To ${url}`], ...refLines, ...errors.map((line): Line => [line]), ...after] }
}

type Fetched = { repo: Repo; lines: Line[] } | { failure: CommandResult }

/** Brings remote-tracking refs up to date with the hosted repository. Your branches and files stay as they are. */
function download({ git, repo }: RepoContext, remoteName: string, only: string | undefined, prune: boolean, everyTag = false): Fetched {
  const url = repo.remotes.get(remoteName)
  if (url === undefined) return { failure: error(`fatal: '${remoteName}' does not appear to be a git repository`, ...COULD_NOT_READ) }
  const blocked = unreachable(git, url)
  if (blocked) return { failure: error(...blocked) }
  const server = git.servers.get(serverKey(url)!)!
  if (only !== undefined && !server.has(only)) return { failure: error(`fatal: couldn't find remote ref ${only}`) }

  const tracking = new Map(repo.tracking)
  const refs: Line[] = []
  const tips: string[] = []
  for (const branch of only === undefined ? [...server.keys()].sort() : [only]) {
    const ref = `${remoteName}/${branch}`
    const [old, id] = [tracking.get(ref), server.get(branch)!]
    if (old === id) continue
    tracking.set(ref, id)
    tips.push(id)
    const label = `${branch.padEnd(10)} -> ${ref}`
    if (!old) refs.push([` * [new branch]      ${label}`])
    else if (ancestors(git, id).has(old)) refs.push([`   ${short(old)}..${short(id)}  ${label}`])
    else refs.push([` + ${short(old)}...${short(id)} ${label}  (forced update)`])
  }
  if (prune) {
    for (const ref of [...tracking.keys()].sort()) {
      if (!ref.startsWith(`${remoteName}/`) || server.has(ref.slice(remoteName.length + 1))) continue
      tracking.delete(ref)
      refs.push([` - [deleted]         ${'(none)'.padEnd(10)} -> ${ref}`])
    }
  }
  // Tags come along as with real git: the ones on history you now have, or every one with --tags. A tag you already have stays as it is.
  const reached = new Set((only === undefined ? [...server.values()] : [server.get(only)!]).flatMap((id) => [...ancestors(git, id)]))
  const tags = new Map(repo.tags)
  for (const [name, found] of [...serverTagsOf(git, serverKey(url)!)].sort(([a], [b]) => a.localeCompare(b))) {
    if (tags.has(name) || !(everyTag || reached.has(found.target))) continue
    tags.set(name, found)
    refs.push([` * [new tag]         ${name.padEnd(10)} -> ${name}`])
  }
  const count = objectCount(git, tips, repo.tracking.values())
  const sent: Line[] = count
    ? [[`remote: Enumerating objects: ${count}, done.`], [`remote: Total ${count} (delta 0), reused ${count} (delta 0), pack-reused 0 (from 0)`], [`Unpacking objects: 100% (${count}/${count}), done.`]]
    : []
  return { repo: { ...repo, tracking, ...(tags.size && { tags }) }, lines: refs.length ? [...sent, [`From ${url.replace(/\.git\/?$/, '')}`], ...refs] : [] }
}

/** The remote a bare "git fetch" or "git pull" talks to. */
function usualRemote(repo: Repo): string | undefined {
  const branch = currentBranch(repo)
  const upstream = branch ? repo.upstream.get(branch) : undefined
  return upstream?.remote ?? (repo.remotes.has('origin') ? 'origin' : [...repo.remotes.keys()][0])
}

const NO_REMOTE = ['fatal: No remote repository specified.  Please, specify either a URL or a', 'remote name from which new revisions should be fetched.']

export const fetch: RepoCommand = (context) => {
  const { flags, operands, failure } = options(context, { '-p': 'prune', '--prune': 'prune', '--all': 'all', '-t': 'tags', '--tags': 'tags' })
  if (failure) return failure
  if (operands.length > 2) return error(strings.simulator.gitOptions('fetch'))
  const { repo, fs, root } = context
  const usual = operands[0] ?? usualRemote(repo)
  const names = flags.has('all') ? [...repo.remotes.keys()].sort() : usual === undefined ? [] : [usual]
  if (!names.length) return error(...NO_REMOTE)

  let next = repo
  const lines: Line[] = []
  for (const name of names) {
    const got = download({ ...context, repo: next }, name, operands[1], flags.has('prune'), flags.has('tags'))
    if ('failure' in got) return got.failure
    next = got.repo
    lines.push(...got.lines)
  }
  return { fs: saveRepo(fs, root, next), out: lines }
}

const DIVERGENT = [
  'hint: You have divergent branches and need to specify how to reconcile them.',
  'hint: You can do so by running one of the following commands sometime before',
  'hint: your next pull:',
  'hint:',
  'hint:   git config pull.rebase false  # merge',
  'hint:   git config pull.rebase true   # rebase',
  'hint:   git config pull.ff only       # fast-forward only',
  'hint:',
  'hint: You can replace "git config" with "git config --global" to set a default',
  'hint: preference for all repositories. You can also pass --rebase, --no-rebase,',
  'hint: or --ff-only on the command line to override the configured default per',
  'hint: invocation.',
  'fatal: Need to specify how to reconcile divergent branches.',
]

/** git fetch, then merge what arrived into the branch you are on. */
export const pull: RepoCommand = (context) => {
  const { flags, operands, failure } = options(context, { '--no-rebase': 'noRebase', '--rebase': 'rebase', '-r': 'rebase', '--ff-only': 'ffOnly', '--ff': 'ff', '--no-ff': 'noFf', '--no-edit': 'noEdit' })
  if (failure) return failure
  if (operands.length > 2) return error(strings.simulator.gitOptions('pull'))
  const { repo, fs, root } = context
  const branch = currentBranch(repo)
  const remoteName = operands[0] ?? usualRemote(repo)
  if (remoteName === undefined) return error(...NO_REMOTE)

  const got = download(context, remoteName, operands[1], false)
  if ('failure' in got) return got.failure
  const fetched = saveRepo(fs, root, got.repo)
  // The shell prints errors first, so once something has been fetched they join the output, after it, as in real git.
  const after = (result: CommandResult): CommandResult =>
    got.lines.length
      ? { ...result, errors: undefined, out: [...got.lines, ...(result.errors ?? []).map((line): Line => [line]), ...(result.out ?? [])] }
      : result
  const stop = (...messages: string[]) => after({ fs: fetched, errors: messages })

  if (!branch) return stop('You are not currently on a branch.', 'Please specify which branch you want to merge with.')
  const upstream = repo.upstream.get(branch)
  const target = operands[1] ?? (upstream?.remote === remoteName ? upstream.branch : undefined)
  if (target === undefined) {
    return stop(
      'There is no tracking information for the current branch.',
      'Please specify which branch you want to merge with.',
      'See git-pull(1) for details.',
      '',
      `    git pull ${remoteName} <branch>`,
    )
  }
  const theirs = got.repo.tracking.get(`${remoteName}/${target}`)
  if (!theirs) return stop(`fatal: couldn't find remote ref ${target}`)

  const ours = headId(repo)
  // What you typed beats what you configured: git pull --no-rebase over pull.rebase, --ff-only over pull.ff.
  const setting = configValue(context.git, repo, 'pull.rebase')
  const rebase = flags.has('rebase') ? true : flags.has('noRebase') ? false : setting === undefined ? undefined : setting !== 'false'
  const how = configValue(context.git, repo, 'pull.ff')
  const ffOnly = flags.has('ffOnly') || (!['noFf', 'ff'].some((flag) => flags.has(flag)) && how === 'only')
  const noFf = flags.has('noFf') || (!['ffOnly', 'ff'].some((flag) => flags.has(flag)) && how === 'false')
  const decided = rebase !== undefined || ['ffOnly', 'noFf', 'ff'].some((flag) => flags.has(flag)) || how !== undefined

  const diverged = ours && !ancestors(context.git, ours).has(theirs) && !ancestors(context.git, theirs).has(ours)
  if (diverged && !decided) return stop(...DIVERGENT)
  if (diverged && rebase) return stop(strings.simulator.pullRebase)

  const passed = [...(ffOnly ? ['--ff-only'] : []), ...(noFf ? ['--no-ff'] : []), ...(flags.has('noEdit') ? ['--no-edit'] : [])]
  const url = repo.remotes.get(remoteName)!.replace(/\.git\/?$/, '')
  const into = branch === 'main' || branch === 'master' ? '' : ` into ${branch}`
  const merged = merge(
    { ...context, ...findRepo(fetched, root)!, fs: fetched, sub: 'merge', args: [...passed, `${remoteName}/${target}`] },
    `Merge branch '${target}' of ${url}${into}`,
    theirs,
  )
  return after({ ...merged, fs: merged.fs ?? fetched })
}

/** Makes a folder holding a copy of a hosted repository, connected to it as "origin". */
export function clone(context: GitContext): CommandResult {
  const { operands, failure } = options(context)
  if (failure) return failure
  const [url, typed] = operands
  if (url === undefined) return error('fatal: You must specify a repository to clone.', '', 'usage: git clone [<options>] [--] <repo> [<dir>]')
  if (operands.length > 2) return error('fatal: Too many arguments.', '', 'usage: git clone [<options>] [--] <repo> [<dir>]')
  if (!serverKey(url)) return error(`fatal: repository '${url}' does not exist`)

  const name = typed ?? url.replace(/\/+$/, '').replace(/\.git$/, '').split(/[/:]/).pop()!
  const folder = resolvePath(context.cwd, context.profile.readPath(name))
  const existing = context.fs.get(folder)
  if (existing && (existing.kind === 'file' || list(context.fs, folder).length)) {
    return error(`fatal: destination path '${name}' already exists and is not an empty directory.`)
  }
  const made = makeDir(context.fs, folder, true)
  if (!made.ok) return error(`fatal: could not create work tree dir '${name}': File exists`)

  const started = `Cloning into '${name}'...`
  const { git } = context
  const blocked = unreachable(git, url)
  if (blocked) return error(started, ...blocked)

  const server = git.servers.get(serverKey(url)!)!
  const branch = server.has('main') ? 'main' : [...server.keys()].sort()[0]
  if (branch === undefined) {
    const empty = saveRepo(made.fs, folder, { ...emptyRepo(), remotes: new Map([['origin', url]]) })
    return { fs: empty, ...print(started, 'warning: You appear to have cloned an empty repository.') }
  }

  const id = server.get(branch)!
  const tree = treeOf(git, id)
  let fs = made.fs
  for (const [path, content] of tree) {
    const full = `${folder}/${path}`
    const parent = makeDir(fs, full.slice(0, full.lastIndexOf('/')), true)
    if (parent.ok) fs = parent.fs
    const written = writeFile(fs, full, content)
    if (!written.ok) return error(`error: unable to create file ${gitPath(context, full)}`)
    fs = written.fs
  }
  const tags = serverTagsOf(git, serverKey(url)!)
  const repo: Repo = {
    ...emptyRepo(branch),
    ...(tags.size && { tags: new Map(tags) }),
    branches: new Map([[branch, id]]),
    index: new Map(tree),
    remotes: new Map([['origin', url]]),
    tracking: new Map([...server].map(([each, tip]) => [`origin/${each}`, tip])),
    upstream: new Map([[branch, { remote: 'origin', branch }]]),
  }
  const count = objectCount(git, [...server.values()], [])
  return {
    fs: saveRepo(fs, folder, repo),
    ...print(
      started,
      `remote: Enumerating objects: ${count}, done.`,
      `remote: Total ${count} (delta 0), reused ${count} (delta 0), pack-reused 0 (from 0)`,
      `Receiving objects: 100% (${count}/${count}), done.`,
    ),
  }
}

export const remoteCommands = { remote, fetch, pull, push }
