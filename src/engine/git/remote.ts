// git clone, remote and push, against fake hosted repositories held in the world.
import { strings } from '../../strings'
import type { CommandResult } from '../commands'
import { list, makeDir, resolvePath, writeFile } from '../fs'
import type { Line } from '../types'
import { changes } from './diff'
import { error, gitPath, options, print, type GitContext, type RepoCommand } from './context'
import { validName } from './branches'
import { ancestors, emptyRepo, headId, HOSTS, resolveRev, saveRepo, serverKey, short, treeOf, type GitWorld, type Repo } from './model'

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
    '-u': 'upstream', '--set-upstream': 'upstream', '-f': 'force', '--force': 'force',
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

  // Which local commits go to which remote branches.
  let specs = operands.slice(1)
  if (!specs.length) {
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
    if (old === id) {
      lines.push([`= [up to date]      ${label}`])
    } else if (old && !ancestors(git, id).has(old) && !force) {
      const known = ancestors(git, headId(repo)).has(old) || [...repo.tracking.values()].includes(old)
      lines.push([['unstaged', ` ! [rejected]        ${label} (${known ? 'non-fast-forward' : 'fetch first'})`]])
      if (!errors.length) errors.push(
        `error: failed to push some refs to '${url}'`,
        'hint: Updates were rejected because the remote contains work that you do not',
        "hint: have locally. This is usually caused by another repository pushing to",
        "hint: the same ref. If you want to integrate the remote changes, use",
        "hint: 'git pull' before pushing again.",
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

  const world: GitWorld = { ...git, servers: new Map(git.servers).set(key, server) }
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
  const repo: Repo = {
    ...emptyRepo(branch),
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

export const remoteCommands = { remote, push }
