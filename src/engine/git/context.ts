// Shared plumbing for the git commands: option parsing, paths, and writing to the working folder.
import { strings } from '../../strings'
import type { CommandContext, CommandResult } from '../commands'
import { joinPath, list, parentOf, resolvePath, type FileSystem } from '../fs'
import type { Line } from '../types'
import type { Found, Tree } from './model'

/** What each git subcommand receives. `args` are the words after the subcommand. */
export type GitContext = CommandContext & { sub: string }
export type RepoContext = GitContext & Found
export type RepoCommand = (context: RepoContext) => CommandResult

export const print = (...lines: (string | Line)[]): CommandResult => ({ out: lines.map((line) => (typeof line === 'string' ? [line] : line)) })
export const error = (...lines: string[]): CommandResult => ({ errors: lines })

type Options = { flags: Set<string>; values: Map<string, string[]>; operands: string[]; afterDashes?: string[]; failure?: CommandResult }

/** `flags` and `valued` map every spelling ("-u", "--set-upstream") to one name. */
export function options(context: GitContext, flags: Record<string, string> = {}, valued: Record<string, string> = {}): Options {
  const result: Options = { flags: new Set(), values: new Map(), operands: [] }
  const { args, sub } = context
  const unknown = (option: string) =>
    (result.failure ??= error(option.startsWith('--') ? `error: unknown option \`${option.slice(2)}'` : `error: unknown switch \`${option[1]}'`, strings.simulator.gitOptions(sub)))
  const store = (key: string, value: string | undefined, spelled: string) => {
    if (value === undefined) {
      const label = spelled.startsWith('--') ? `option \`${spelled.slice(2)}'` : `switch \`${spelled.slice(1)}'`
      result.failure ??= error(`error: ${label} requires a value`)
    } else result.values.set(key, [...(result.values.get(key) ?? []), value])
  }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--') {
      result.afterDashes = args.slice(i + 1)
      break
    }
    if (arg === '-' || !arg.startsWith('-')) result.operands.push(arg)
    else if (arg.startsWith('--')) {
      const equals = arg.indexOf('=')
      const name = equals < 0 ? arg : arg.slice(0, equals)
      if (Object.hasOwn(valued, name)) store(valued[name], equals < 0 ? args[++i] : arg.slice(equals + 1), name)
      else if (equals < 0 && Object.hasOwn(flags, name)) result.flags.add(flags[name])
      else unknown(arg)
    } else {
      // Short options can be bundled, as in -am "message".
      for (let at = 1; at < arg.length; at++) {
        const name = `-${arg[at]}`
        if (Object.hasOwn(valued, name)) {
          store(valued[name], arg.slice(at + 1) || args[++i], name)
          break
        }
        if (Object.hasOwn(flags, name)) result.flags.add(flags[name])
        else unknown(name)
      }
    }
  }
  return result
}

/** An absolute path as git prints it. Git for Windows uses forward slashes after the drive letter. */
export const gitPath = ({ profile }: CommandContext, path: string) => (profile.id === 'zsh' ? path : `C:${path}`)

/** A path inside the repository, written relative to the current folder. */
export function relative({ root, cwd }: RepoContext, inside: string): string {
  const from = cwd.split('/').filter(Boolean)
  const to = `${root}/${inside}`.split('/').filter(Boolean)
  const folder = inside.endsWith('/')
  let shared = 0
  while (shared < from.length && shared < to.length - (folder ? 0 : 1) && from[shared] === to[shared]) shared++
  const path = [...from.slice(shared).map(() => '..'), ...to.slice(shared)].join('/') || '.'
  return folder ? `${path}/` : path
}

type Spec = { typed: string; inside: string; folder: boolean }

/** Turns a typed path into one relative to the repository root. */
export function pathspec(context: RepoContext, typed: string): Spec | { failure: CommandResult } {
  const { root, cwd, profile } = context
  const read = profile.readPath(typed)
  const full = resolvePath(cwd, read)
  if (full !== root && !full.startsWith(`${root}/`)) {
    return { failure: error(`fatal: ${typed}: '${typed}' is outside repository at '${gitPath(context, root)}'`) }
  }
  return { typed, inside: full.slice(root.length + 1), folder: /\/\.?$/.test(read) }
}

export const matches = (spec: Spec, path: string) =>
  spec.inside === '' || path.startsWith(`${spec.inside}/`) || (!spec.folder && path === spec.inside)

/** Resolves several typed paths against known files. `missing` builds the error for the first with no match. */
export function select(
  context: RepoContext,
  typed: string[],
  known: string[],
  missing: (typed: string) => CommandResult,
): { files: string[] } | { failure: CommandResult } {
  const files = new Set<string>()
  for (const word of typed) {
    const spec = pathspec(context, word)
    if ('failure' in spec) return spec
    const found = known.filter((path) => matches(spec, path))
    const folder = spec.inside === '' || context.fs.get(joinPath(context.root, spec.inside))?.kind === 'dir'
    if (!found.length && !folder) return { failure: missing(word) }
    for (const path of found) files.add(path)
  }
  return { files: [...files].sort() }
}

export const copy = (tree: Tree, from: Tree, files: Iterable<string>): Map<string, string> => {
  const next = new Map(tree)
  for (const path of files) {
    const content = from.get(path)
    if (content === undefined) next.delete(path)
    else next.set(path, content)
  }
  return next
}

/** Makes the listed files in the working folder match `tree`, creating and tidying up folders. */
export function checkoutFiles(context: RepoContext, fs: FileSystem, tree: Tree, files: Iterable<string>): FileSystem {
  const { root, cwd } = context
  const next = new Map(fs)
  const emptied: string[] = []
  const writes: [string, string][] = []
  for (const file of files) {
    const path = joinPath(root, file)
    const content = tree.get(file)
    if (content !== undefined) writes.push([path, content])
    else if (next.get(path)?.kind === 'file') {
      next.delete(path)
      emptied.push(parentOf(path))
    }
  }
  for (const folder of emptied) {
    for (let dir = folder; dir !== root && dir !== cwd && next.has(dir) && !list(next, dir).length; dir = parentOf(dir)) next.delete(dir)
  }
  for (const [path, content] of writes) {
    for (let up = parentOf(path); up !== root; up = parentOf(up)) if (next.get(up)?.kind !== 'dir') next.set(up, { kind: 'dir' })
    next.set(path, { kind: 'file', content })
  }
  return next
}
