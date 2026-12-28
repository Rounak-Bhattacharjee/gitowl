// git tag and git show: names for commits, and looking at one. Tags are kept in the repository like branches.
import { strings } from '../../strings'
import type { Line } from '../types'
import { saveRepo, resolveRev, short, treeOf, type Tag } from './model'
import { error, options, print, type RepoCommand } from './context'
import { validName } from './branches'
import { patch } from './diff'
import { commitDate, fullEntry } from './local'

/** A name with * in it, as `git tag -l "v1.*"` takes. */
const pattern = (text: string) => new RegExp(`^${text.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`)

export const tag: RepoCommand = (context) => {
  const { flags, values, operands, failure } = options(
    context,
    { '-a': 'annotate', '--annotate': 'annotate', '-d': 'delete', '--delete': 'delete', '-l': 'list', '--list': 'list', '-f': 'force', '--force': 'force' },
    { '-m': 'message', '--message': 'message' },
  )
  if (failure) return failure
  const { repo, git, fs, root } = context
  const tags = repo.tags ?? new Map<string, Tag>()
  const save = (next: ReadonlyMap<string, Tag>) => saveRepo(fs, root, { ...repo, tags: next })

  if (flags.has('delete')) {
    if (!operands.length) return error('fatal: tag name required')
    const next = new Map(tags)
    const out: Line[] = []
    const errors: string[] = []
    for (const name of operands) {
      const found = next.get(name)
      if (!found) errors.push(`error: tag '${name}' not found.`)
      else {
        next.delete(name)
        out.push([`Deleted tag '${name}' (was ${short(found.target)})`])
      }
    }
    return { fs: save(next), out, errors }
  }

  const creating = flags.has('annotate') || values.has('message')
  if (flags.has('list') || (!creating && !operands.length)) {
    if (creating) return error('fatal: -a and -m make no sense with a list')
    const only = operands.length ? operands.map(pattern) : undefined
    return print(...[...tags.keys()].sort().filter((name) => !only || only.some((each) => each.test(name))))
  }

  const [name, rev, ...more] = operands
  if (name === undefined) return error('fatal: tag name required')
  if (more.length) return error('usage: git tag [-a | -s | -u <key-id>] [-f] [-m <msg> | -F <file>] <tagname> [<commit> | <object>]')
  if (!validName(name)) return error(`fatal: '${name}' is not a valid tag name.`)
  const target = resolveRev(git, repo, rev ?? 'HEAD')
  if (!target) return error(`fatal: Failed to resolve '${rev ?? 'HEAD'}' as a valid ref.`)
  const old = tags.get(name)
  if (old && !flags.has('force')) return error(`fatal: tag '${name}' already exists`)

  let message: string | undefined
  if (creating) {
    message = values.get('message')?.join('\n\n').trim()
    if (message === undefined) return error(strings.simulator.tagMessage)
    if (!message) return error('fatal: no tag message?')
  }
  const next = new Map(tags).set(name, message === undefined ? { target } : { target, message })
  return { fs: save(next), out: old ? [[`Updated tag '${name}' (was ${short(old.target)})`]] : [] }
}

export const show: RepoCommand = (context) => {
  const { operands, failure } = options(context)
  if (failure) return failure
  const { repo, git } = context
  if (operands.length > 1) return error(strings.simulator.gitOptions('show'))
  const rev = operands[0] ?? 'HEAD'
  const id = resolveRev(git, repo, rev)
  const commit = id && git.commits.get(id)
  if (!commit) {
    return error(
      `fatal: ambiguous argument '${rev}': unknown revision or path not in the working tree.`,
      "Use '--' to separate paths from revisions, like this:",
      "'git <command> [<revision>...] -- [<file>...]'",
    )
  }
  const named = repo.branches.has(rev) ? undefined : repo.tags?.get(rev)
  const head: Line[] = named?.message
    ? [[['hash', `tag ${rev}`]], ['Tagger: you <you@example.com>'], [`Date:   ${commitDate(commit.time)}`], [''], ...named.message.split('\n').map((line): Line => [line]), ['']]
    : []
  const before = treeOf(git, commit.parents[0])
  return { out: [...head, ...fullEntry(repo, commit), [''], ...patch(before, commit.tree)] }
}

export const tagCommands = { tag, show }
