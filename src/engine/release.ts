// Releases: `gh release` on GitHub, `glab release` on GitLab. A release is a tag with a title and notes, kept on the fake host.
// Success and error wording was compared with the gh v2.103.2 and glab source on 2026-12-19, not run live: see HANDOFF.md.
import { strings } from '../strings'
import type { Command, CommandResult } from './commands'
import { GH_USER } from './gh'
import { validName } from './git/branches'
import { ancestors, newestFirst, releasesOf, serverTagsOf, subject, type GitWorld, type Release } from './git/model'
import { errors, isTarget, KINDS, lines, locate, parse, PLACEHOLDER, type Kind, type Spec, type Target } from './pr'
import type { Line } from './types'
import { table } from './table'

const SPECS: Record<'gh' | 'glab', Record<string, Spec>> = {
  gh: {
    create: {
      flags: { '--generate-notes': 'generate', '--draft': 'draft', '-d': 'draft', '--prerelease': 'prerelease', '-p': 'prerelease', '--latest': 'latest', '--verify-tag': 'verify' },
      valued: { '--notes': 'notes', '-n': 'notes', '--title': 'title', '-t': 'title', '--target': 'target' },
    },
    list: { flags: {}, valued: {} },
    view: { flags: { '--web': 'web', '-w': 'web' }, valued: {} },
    delete: { flags: { '--yes': 'yes', '-y': 'yes', '--cleanup-tag': 'tag' }, valued: {} },
  },
  glab: {
    create: {
      flags: { '--generate-notes': 'generate' },
      valued: { '--notes': 'notes', '-N': 'notes', '--name': 'title', '-n': 'title', '--ref': 'target', '-r': 'target', '--tag-message': 'tagMessage', '-T': 'tagMessage' },
    },
    list: { flags: {}, valued: {} },
    view: { flags: {}, valued: {} },
    delete: { flags: { '--yes': 'yes', '-y': 'yes', '--with-tag': 'tag' }, valued: {} },
  },
}

const releaseLink = (target: Target, kind: Kind, tag: string) =>
  `https://${kind.host}/${target.name}${kind.tool === 'gh' ? '/releases/tag/' : '/-/releases/'}${tag}`

/** The branch a new tag lands on when you name none: the host's default branch. */
const defaultBranch = (target: Target) => (target.branches.has('main') ? 'main' : [...target.branches.keys()].sort()[0])

/** Simplified "generated release notes": the commit messages since the last tag on the host, newest first. */
function generated(world: GitWorld, key: string, tag: string, tip: string, name: string, kind: Kind): string {
  const tags = serverTagsOf(world, key)
  const known = ancestors(world, tip)
  const before = [...tags].filter(([each, found]) => each !== tag && found.target !== tip && known.has(found.target))
  const last = newestFirst(world, before.map(([, found]) => found.target))[0]
  const seen = last ? ancestors(world, last.id) : new Set<string>()
  const commits = newestFirst(world, [...known].filter((id) => !seen.has(id)))
  const from = last ? before.find(([, found]) => found.target === last.id)![0] : undefined
  const compare = from ? `https://${kind.host}/${name}/compare/${from}...${tag}` : `https://${kind.host}/${name}/commits/${tag}`
  return ["## What's Changed", ...commits.map((commit) => `* ${subject(commit)} by @${commit.author ?? GH_USER}`), '', `**Full Changelog**: ${compare}`].join('\n')
}

function create(kind: Kind, target: Target, parsed: ReturnType<typeof parse>): CommandResult {
  const { flags, values, operands } = parsed
  const tool = kind.tool
  const [tag, ...extra] = operands
  if (tag === undefined) return errors(tool === 'gh' ? 'tag required when not running interactively' : 'accepts 1 arg(s), received 0')
  if (extra.length) return errors(`accepts 1 arg(s), received ${operands.length}`)
  if (tool === 'glab' && flags.has('generate')) return { errors: [strings.simulator.releaseGenerate] }
  const notes = values.get('notes')
  if (notes === undefined && !flags.has('generate')) return { errors: [`Real ${tool} would now ask for a title and notes.`], tips: [strings.simulator.releaseNotes(tool)] }
  for (const text of [tag, notes ?? '', values.get('title') ?? '']) if (PLACEHOLDER.test(text)) return errors(strings.simulator.requestPlaceholder(text.match(PLACEHOLDER)![0]))
  if (!validName(tag)) return errors(tool === 'gh' ? `invalid tag name "${tag}"` : `invalid tag name: ${tag}`)

  const { world, key, name } = target
  const there = releasesOf(world, key).find((release) => release.tag === tag)
  if (there) {
    if (tool === 'gh') return errors(`a release with the same tag name already exists: ${tag}`)
    // glab updates the release it finds. The tag stays where it is, whatever --ref says.
    const updated: Release = { ...there, title: values.get('title') ?? there.title, notes: notes ?? there.notes }
    return {
      git: { ...world, releases: new Map(world.releases).set(key, releasesOf(world, key).map((release) => (release === there ? updated : release))) },
      out: lines(
        `• Validating tag ${tag}`,
        `• Creating or updating release repo=${name} tag=${tag}`,
        `✓ Release updated\turl=${releaseLink(target, kind, tag)}`,
        '✓ Release succeeded after 0.62 seconds.',
      ),
    }
  }
  const tags = new Map(serverTagsOf(world, key))
  let next = world
  let made: string | undefined
  let tip = tags.get(tag)?.target
  if (!tip) {
    // No such tag on the host: it makes one, on the newest commit of the branch (the host's default unless you say), and a lightweight one.
    if (flags.has('verify')) return errors(`tag ${tag} doesn't exist in the repo ${name}, aborting due to --verify-tag flag`)
    made = values.get('target') ?? defaultBranch(target)
    tip = target.branches.get(made)
    if (!tip) return errors(tool === 'gh' ? `HTTP 422: Validation Failed (https://api.github.com/repos/${name}/releases)\nrelease.target_commitish is invalid` : `could not find the ref "${made}"`)
    tags.set(tag, { target: tip })
    next = { ...next, serverTags: new Map(next.serverTags).set(key, tags) }
  }
  const text = flags.has('generate') && notes === undefined ? generated(next, key, tag, tip, name, kind) : (notes ?? '')
  const release: Release = { tag, title: values.get('title') ?? tag, notes: text }
  next = { ...next, releases: new Map(next.releases).set(key, [...releasesOf(next, key), release]) }

  const tips = [
    ...(made ? [strings.simulator.releaseTagCreated(tag, made)] : []),
    ...(flags.has('generate') && notes === undefined ? [strings.simulator.releaseGenerated] : []),
  ]
  const out: Line[] =
    tool === 'gh'
      ? lines(releaseLink(target, kind, tag))
      : lines(`• Validating tag ${tag}`, `• Creating or updating release repo=${name} tag=${tag}`, '✓ Release succeeded after 0.62 seconds.')
  return { git: next, out, tips }
}

function list(kind: Kind, target: Target): CommandResult {
  const all = releasesOf(target.world, target.key)
  if (kind.tool === 'gh') {
    if (!all.length) return errors('no releases found')
    return { out: table([['TITLE', 'TYPE', 'TAG NAME', 'PUBLISHED'], ...[...all].reverse().map((release, at) => [release.title, at === 0 ? 'Latest' : '', release.tag, 'about 1 minute ago'])], [0]) }
  }
  if (!all.length) return { out: lines('', `No releases available on ${target.name}.`, '') }
  return { out: [...lines(`Showing ${all.length} release${all.length === 1 ? '' : 's'} on ${target.name}.`, ''), ...table([['Name', 'Tag', 'Created'], ...[...all].reverse().map((release) => [release.title, release.tag, 'about 1 minute ago'])], [0]), ['']] }
}

function view(kind: Kind, target: Target, parsed: ReturnType<typeof parse>): CommandResult {
  const all = releasesOf(target.world, target.key)
  const typed = parsed.operands[0]
  const found = typed === undefined ? all.at(-1) : all.find((release) => release.tag === typed)
  if (!found) return errors(typed === undefined ? 'no releases found' : kind.tool === 'gh' ? 'release not found' : `release "${typed}" not found`)
  const link = releaseLink(target, kind, found.tag)
  if (parsed.flags.has('web')) return { out: lines(`Opening ${link.replace('https://', '')} in your browser.`) }
  const body = found.notes ? found.notes.split('\n').map((line) => `  ${line}`) : ['  No description provided']
  if (kind.tool === 'gh') return { out: lines(found.tag, `${GH_USER} released this about 1 minute ago`, '', ...body, '', `View on GitHub: ${link}`) }
  return { out: lines(`title:\t${found.title}`, `tag:\t${found.tag}`, `author:\t${GH_USER}`, `url:\t${link}`, '--', ...body) }
}

/** Takes a release away, and with the tag flag the tag it made too. The way back from a release on the wrong commit. */
function remove(kind: Kind, target: Target, parsed: ReturnType<typeof parse>): CommandResult {
  const { world, key, name } = target
  const tool = kind.tool
  const [tag, ...extra] = parsed.operands
  if (tag === undefined) return errors(tool === 'gh' ? 'release tag required when not running interactively' : 'accepts 1 arg(s), received 0')
  if (extra.length) return errors(`accepts 1 arg(s), received ${parsed.operands.length}`)
  if (!parsed.flags.has('yes')) return { errors: [`Real ${tool} would now ask you to confirm.`], tips: [strings.simulator.requestYes(tool, 'delete')] }
  const all = releasesOf(world, key)
  const found = all.find((release) => release.tag === tag)
  if (!found) return errors(tool === 'gh' ? 'release not found' : `release "${tag}" not found`)
  let next: GitWorld = { ...world, releases: new Map(world.releases).set(key, all.filter((release) => release.tag !== tag)) }
  let dropped = false
  if (parsed.flags.has('tag')) {
    const tags = new Map(serverTagsOf(world, key))
    dropped = tags.delete(tag)
    if (dropped) next = { ...next, serverTags: new Map(next.serverTags).set(key, tags) }
  }
  // gh says it in one line; glab names the release, not the tag, in both of its success lines.
  const out: Line[] =
    tool === 'gh'
      ? lines(`✓ Deleted release${dropped ? ' and tag' : ''} ${tag}`, ...(dropped ? [] : [`! Note that the ${tag} git tag still remains in the repository`]))
      : lines(
          `• Validating tag repo=${name} tag=${tag}`,
          `• Deleting release repo=${name} tag=${tag}`,
          `✓ Release "${found.title}" deleted.`,
          ...(dropped ? [`• Deleting associated tag "${tag}".`, `✓ Tag "${found.title}" deleted.`] : []),
        )
  return { git: next, out }
}

/** gh release ... and glab release ... */
export const releases = (tool: 'gh' | 'glab'): Command => (context) => {
  const kind = KINDS[tool]
  const [, action, ...rest] = context.args
  const spec = action === undefined ? undefined : Object.hasOwn(SPECS[tool], action) ? SPECS[tool][action] : undefined
  const scope = strings.simulator.releaseScope(tool)
  if (!spec) {
    return action === undefined
      ? { out: lines(`Manage ${kind.hostName} releases.`, '', 'USAGE', `  ${tool} release <command> [flags]`), tips: [scope] }
      : { errors: [`unknown command "${action}" for "${tool} release"`], tips: [scope] }
  }
  const parsed = parse(rest, spec)
  if (parsed.failure) return errors(parsed.failure)
  const target = locate(context, kind)
  if (!isTarget(target)) return target
  if (action === 'create') return create(kind, target, parsed)
  if (action === 'delete') return remove(kind, target, parsed)
  return action === 'list' ? list(kind, target) : view(kind, target, parsed)
}
