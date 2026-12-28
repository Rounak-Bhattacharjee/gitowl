// The simulated git data. A repository lives inside its ".git" folder entry, so moving or deleting
// the folder moves or deletes the repository. Commits and servers are shared by the whole world.
import { joinPath, list, parentOf, type FileSystem } from '../fs'

/** Path relative to the repository root, then content. */
export type Tree = ReadonlyMap<string, string>

/** `author` is left out for your own commits. */
export type Commit = { id: string; parents: string[]; message: string; time: number; tree: Tree; author?: string }

export type Head = { branch: string } | { detached: string }

export type Repo = {
  head: Head
  branches: ReadonlyMap<string, string>
  index: Tree
  remotes: ReadonlyMap<string, string>
  /** Remote-tracking refs such as "origin/main". */
  tracking: ReadonlyMap<string, string>
  upstream: ReadonlyMap<string, { remote: string; branch: string }>
  /** This repository's `git config` values, such as "pull.rebase". Left out until one is set. */
  config?: ReadonlyMap<string, string>
  /** Set while a merge has stopped for you to finish it. Left out otherwise. */
  merging?: Merging
  /** Tags, by name. Left out until one is made. */
  tags?: ReadonlyMap<string, Tag>
}

/** A tag names one commit. One with a message is "annotated" (made with `-a` or `-m`); without, it is "lightweight". */
export type Tag = { target: string; message?: string }

/** A release on the host: a tag with a title and notes. */
export type Release = { tag: string; title: string; notes: string }

/**
 * The test a pull request's check runs, as a hosted repository has it: line `line` of `file` on the request's branch must read `expected`.
 * The result is worked out from the branch each time, so a push re-runs it by itself.
 */
export type CheckRule = {
  /** The job: "test" on GitHub, and on GitLab too. */
  name: string
  file: string
  /** 1-based. */
  line: number
  expected: string
  /** What the failing test calls itself in the log. */
  title: string
}

/** A merge that stopped halfway, like git's MERGE_HEAD file. */
export type Merging = {
  /** The commit being merged in: the second parent of the merge commit. */
  theirs: string
  /** The message `git commit` uses when you type none. */
  message: string
  /** Files with conflict markers that you have not yet marked as settled with `git add`. */
  conflicts: readonly string[]
  /** Conflicted files that both sides created, which status calls "both added". */
  bothAdded: readonly string[]
  /** Every file the merge changed, so `git merge --abort` can put them back. */
  touched: readonly string[]
}

/** A review or comment on a pull request (GitHub) or merge request (GitLab). */
export type Review = { author: string; kind: 'review' | 'comment'; state?: 'changes requested' | 'approved'; body: string }

/** A pull request on a fake hosted repository. Its branch is not copied: it follows the hosted branch of that name. */
export type PullRequest = {
  number: number
  title: string
  body: string
  /** The branch it merges into. */
  base: string
  /** The hosted branch it merges. */
  head: string
  author: string
  state: 'open' | 'merged' | 'closed'
  comments: readonly Review[]
  /** How many commits it carried when it was merged or closed, so it can still be described once the branch is gone. */
  size?: number
}

export type GitWorld = {
  commits: ReadonlyMap<string, Commit>
  /** Fake hosted repositories, keyed by `serverKey(url)`. Value: branch name to commit id. */
  servers: ReadonlyMap<string, ReadonlyMap<string, string>>
  /** Hosts you are signed in to, such as "github.com". A push to any other host fails with an auth error. */
  signedIn: ReadonlySet<string>
  /** `git config --global` values. Left out until one is set. */
  globalConfig?: ReadonlyMap<string, string>
  /** Pull requests (merge requests on GitLab) per hosted repository, keyed like `servers`. Left out until one exists. */
  pulls?: ReadonlyMap<string, readonly PullRequest[]>
  /** How many pull requests and issues a hosted repository has already used, so the next number is higher. Left out means none. */
  pullCount?: ReadonlyMap<string, number>
  /** Hosted branches that refuse a direct push: changes must come through a pull request. Keyed like `servers`. */
  protectedBranches?: ReadonlyMap<string, readonly string[]>
  /** Tags on a hosted repository, keyed like `servers`. Left out until one is pushed. */
  serverTags?: ReadonlyMap<string, ReadonlyMap<string, Tag>>
  /** Releases per hosted repository, oldest first, keyed like `servers`. Left out until one is made. */
  releases?: ReadonlyMap<string, readonly Release[]>
  /** The check every pull request on a hosted repository runs, keyed like `servers`. Left out means no checks. */
  checks?: ReadonlyMap<string, CheckRule>
}

/** Hosts gitowl simulates sign-in for. */
export const HOSTS = ['github.com', 'gitlab.com'] as const

/** `signedIn` true means every host, false none, or name the hosts. */
export const createWorld = (remoteUrls: string[] = [], signedIn: boolean | readonly string[] = true): GitWorld => ({
  commits: new Map(),
  servers: new Map(remoteUrls.map((url) => [serverKey(url)!, new Map<string, string>()])),
  signedIn: new Set(signedIn === true ? HOSTS : signedIn === false ? [] : signedIn),
})

/** HTTPS and SSH addresses of a hosted repository point at the same place. */
export function serverKey(url: string): string | undefined {
  const match = /^(?:https:\/\/|git@|ssh:\/\/git@)([\w.-]+\.\w+)[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(url)
  return match ? `${match[1]}/${match[2]}/${match[3]}`.toLowerCase() : undefined
}

export const emptyRepo = (branch = 'main'): Repo => ({
  head: { branch },
  branches: new Map(),
  index: new Map(),
  remotes: new Map(),
  tracking: new Map(),
  upstream: new Map(),
})

export type Found = { root: string; repo: Repo }

/** The repository containing this folder, looking upwards as git does. */
export function findRepo(fs: FileSystem, cwd: string): Found | undefined {
  for (let dir = cwd; ; dir = parentOf(dir)) {
    const entry = fs.get(joinPath(dir, '.git'))
    if (entry?.kind === 'dir' && entry.repo) return { root: dir, repo: entry.repo }
    if (dir === '/') return undefined
  }
}

export const saveRepo = (fs: FileSystem, root: string, repo: Repo): FileSystem =>
  new Map(fs).set(joinPath(root, '.git'), { kind: 'dir', repo })

export const headId = (repo: Repo): string | undefined =>
  'branch' in repo.head ? repo.branches.get(repo.head.branch) : repo.head.detached

export const treeOf = (world: GitWorld, id: string | undefined): Tree => (id ? world.commits.get(id)!.tree : new Map())

export const short = (id: string) => id.slice(0, 7)

/** First line of a commit message. */
export const subject = (commit: Commit) => commit.message.split('\n')[0]

/** What the Git Bash prompt shows in brackets. */
export function promptBranch(fs: FileSystem, cwd: string): string | undefined {
  const found = findRepo(fs, cwd)
  if (!found) return undefined
  const { head } = found.repo
  return 'branch' in head ? head.branch : `(${short(head.detached)}...)`
}

export function repoNames(fs: FileSystem, cwd: string): { branches: string[]; remotes: string[]; tags: string[] } {
  const repo = findRepo(fs, cwd)?.repo
  if (!repo) return { branches: [], remotes: [], tags: [] }
  return { branches: [...repo.branches.keys()].sort(), remotes: [...repo.remotes.keys()].sort(), tags: [...(repo.tags?.keys() ?? [])].sort() }
}

/** Every file under the repository root, except ".git" and nested repositories. */
export function workingTree(fs: FileSystem, root: string): Map<string, string> {
  const files = new Map<string, string>()
  const walk = (dir: string, prefix: string) => {
    for (const name of list(fs, dir)) {
      if (name === '.git') continue
      const path = joinPath(dir, name)
      const entry = fs.get(path)!
      if (entry.kind === 'file') files.set(prefix + name, entry.content)
      else if (!fs.has(joinPath(path, '.git'))) walk(path, `${prefix}${name}/`)
    }
  }
  walk(root, '')
  return files
}

/** FNV-1a over five seeds: a stable, made-up 40 character id. Not cryptography. */
function hash(text: string): string {
  let id = ''
  for (let seed = 0; seed < 5; seed++) {
    let value = (0x811c9dc5 ^ (seed * 0x9e3779b1)) >>> 0
    for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 0x01000193) >>> 0
    id += value.toString(16).padStart(8, '0')
  }
  return id
}

export const blobId = (content: string | undefined) => (content === undefined ? '0000000' : short(hash(`blob ${content}`)))

export function addCommit(world: GitWorld, parents: string[], message: string, tree: Tree, author?: string): { world: GitWorld; id: string } {
  const time = world.commits.size
  const id = hash(JSON.stringify([parents, message, time, [...tree].sort(), ...(author ? [author] : [])]))
  return { id, world: { ...world, commits: new Map(world.commits).set(id, { id, parents, message, time, tree, ...(author && { author }) }) } }
}

export const MIA = 'Mia <mia@example.com>'

/** A teammate commits on a hosted branch from their own computer. `changes` maps a path to new content, or null to delete it. */
export function teammatePush(world: GitWorld, url: string, branch: string, message: string, changes: Record<string, string | null>, author = MIA): GitWorld {
  const key = serverKey(url)!
  const server = world.servers.get(key)!
  const tip = server.get(branch) ?? server.get('main')
  const tree = new Map(treeOf(world, tip))
  for (const [path, content] of Object.entries(changes)) {
    if (content === null) tree.delete(path)
    else tree.set(path, content)
  }
  const made = addCommit(world, tip ? [tip] : [], message, tree, author)
  return { ...made.world, servers: new Map(made.world.servers).set(key, new Map(server).set(branch, made.id)) }
}

/** The pull requests of a hosted repository, oldest first. */
export const pullsOf = (world: GitWorld, key: string): readonly PullRequest[] => world.pulls?.get(key) ?? []

export const setPulls = (world: GitWorld, key: string, pulls: readonly PullRequest[]): GitWorld => {
  const used = Math.max(world.pullCount?.get(key) ?? 0, ...pulls.map((pull) => pull.number))
  return { ...world, pulls: new Map(world.pulls).set(key, pulls), pullCount: new Map(world.pullCount).set(key, used) }
}

/** A pull request opened by someone else, such as a teammate, or one already in progress when a level begins. */
export function seedPull(world: GitWorld, url: string, pull: Omit<PullRequest, 'number' | 'state' | 'comments'> & { number?: number; state?: PullRequest['state']; comments?: readonly Review[] }): GitWorld {
  const key = serverKey(url)!
  const number = pull.number ?? Math.max(world.pullCount?.get(key) ?? 0, ...pullsOf(world, key).map((each) => each.number)) + 1
  return setPulls(world, key, [...pullsOf(world, key), { state: 'open', comments: [], ...pull, number }])
}

/** Makes a hosted repository count its next pull request from `used + 1`, as a repository with older ones would. */
export const startPulls = (world: GitWorld, url: string, used: number): GitWorld =>
  ({ ...world, pullCount: new Map(world.pullCount).set(serverKey(url)!, used) })

/** Makes a hosted branch refuse direct pushes. */
export const protectBranch = (world: GitWorld, url: string, branch: string): GitWorld => {
  const key = serverKey(url)!
  return { ...world, protectedBranches: new Map(world.protectedBranches).set(key, [...(world.protectedBranches?.get(key) ?? []), branch]) }
}

/** What the hosted repository's check says about a commit: undefined when the repository has no check. */
export function checkAt(world: GitWorld, key: string, tip: string): { rule: CheckRule; passed: boolean; received: string | undefined } | undefined {
  const rule = world.checks?.get(key)
  if (!rule) return undefined
  const received = (treeOf(world, tip).get(rule.file) ?? '').split('\n')[rule.line - 1]
  return { rule, passed: received === rule.expected, received }
}

/** Tags on a hosted repository. */
export const serverTagsOf = (world: GitWorld, key: string): ReadonlyMap<string, Tag> => world.serverTags?.get(key) ?? new Map()

export const releasesOf = (world: GitWorld, key: string): readonly Release[] => world.releases?.get(key) ?? []

/** Makes every pull request on a hosted repository run this check. */
export const setCheck = (world: GitWorld, url: string, rule: CheckRule): GitWorld =>
  ({ ...world, checks: new Map(world.checks).set(serverKey(url)!, rule) })

/** The commit and everything before it. */
export function ancestors(world: GitWorld, id: string | undefined): Set<string> {
  const seen = new Set<string>()
  const queue = id ? [id] : []
  while (queue.length) {
    const next = queue.pop()!
    if (seen.has(next)) continue
    seen.add(next)
    queue.push(...world.commits.get(next)!.parents)
  }
  return seen
}

export const newestFirst = (world: GitWorld, ids: Iterable<string>) =>
  [...ids].map((id) => world.commits.get(id)!).sort((a, b) => b.time - a.time)

export function mergeBase(world: GitWorld, a: string, b: string): string | undefined {
  const mine = ancestors(world, a)
  return newestFirst(world, ancestors(world, b)).find((commit) => mine.has(commit.id))?.id
}

/** How many commits each side has that the other does not. */
export function aheadBehind(world: GitWorld, local: string, other: string) {
  const mine = ancestors(world, local)
  const theirs = ancestors(world, other)
  return { ahead: [...mine].filter((id) => !theirs.has(id)).length, behind: [...theirs].filter((id) => !mine.has(id)).length }
}

/** Branch, remote-tracking name, tag, HEAD, HEAD~2, HEAD^ or a commit id of at least four characters. */
export function resolveRev(world: GitWorld, repo: Repo, rev: string): string | undefined {
  const match = /^(.+?)((?:[~^]\d*)*)$/.exec(rev)
  if (!match) return undefined
  const [, name, steps] = match
  let id = name === 'HEAD' || name === '@' ? headId(repo) : (repo.branches.get(name) ?? repo.tracking.get(name) ?? repo.tags?.get(name)?.target)
  if (!id && /^[0-9a-f]{4,40}$/.test(name)) {
    const matches = [...world.commits.keys()].filter((key) => key.startsWith(name))
    if (matches.length === 1) id = matches[0]
  }
  for (const [, kind, count] of steps.matchAll(/([~^])(\d*)/g)) {
    const n = count === '' ? 1 : Number(count)
    if (kind === '^') {
      if (n > 0) id = id && world.commits.get(id)!.parents[n - 1]
    } else for (let i = 0; i < n && id; i++) id = world.commits.get(id)!.parents[0]
  }
  return id
}
