// Tab completion: command names first, then file and folder names.
import { locate } from './commands'
import { list, joinPath } from './fs'
import { profiles } from './profiles'
import type { ShellState } from './shell'

export type Completion = { input: string; cursor: number; choices: string[] }

const GIT_SUBCOMMANDS = ['add', 'branch', 'checkout', 'commit', 'diff', 'init', 'log', 'merge', 'push', 'remote', 'reset', 'restore', 'status', 'switch']

function commonPrefix(names: string[]) {
  let prefix = names[0] ?? ''
  for (const name of names) while (!name.startsWith(prefix)) prefix = prefix.slice(0, -1)
  return prefix
}

export function complete(state: ShellState, input: string, cursor: number, branches: string[] = []): Completion {
  const profile = profiles[state.shell]
  const before = input.slice(0, cursor)
  // A word may contain escaped spaces, such as My\ notes.
  const escape = profile.escape === '\\' ? '\\\\' : '`'
  const typed = new RegExp(`(?:${escape}.|[^\\s])*$`).exec(before)![0]
  const earlier = before.slice(0, before.length - typed.length).trim().split(/\s+/).filter(Boolean)
  const fragment = typed.replace(new RegExp(`${escape}(.)`, 'g'), '$1')
  const unchanged = { input, cursor, choices: [] }

  let candidates: { name: string; end: string }[]
  let prefix = ''
  const words = (names: string[]) => names.map((name) => ({ name, end: ' ' }))
  if (earlier.length === 0) {
    if (!fragment) return unchanged
    candidates = words(profile.commands)
  } else if (earlier[0] === 'git' && earlier.length === 1) candidates = words(GIT_SUBCOMMANDS)
  else {
    const cut = Math.max(fragment.lastIndexOf('/'), profile.id === 'powershell' ? fragment.lastIndexOf('\\') : -1)
    prefix = fragment.slice(0, cut + 1)
    const folder = prefix ? locate({ ...state, profile }, prefix).path : state.cwd
    const rest = fragment.slice(cut + 1)
    candidates = list(state.fs, folder)
      .filter((name) => rest.startsWith('.') || !name.startsWith('.'))
      .map((name) => ({ name, end: state.fs.get(joinPath(folder, name))!.kind === 'dir' ? profile.separator : ' ' }))
    if (earlier[0] === 'git' && ['switch', 'checkout', 'merge', 'branch', 'reset'].includes(earlier[1])) candidates.push(...words(branches))
  }

  const rest = fragment.slice(prefix.length)
  const matches = candidates.filter((candidate) => candidate.name.startsWith(rest))
  if (!matches.length) return unchanged
  const shared = commonPrefix(matches.map((match) => match.name))
  const single = matches.length === 1
  if (!single && shared === rest) return { ...unchanged, choices: matches.map((match) => match.name) }
  const escaped = (prefix + shared).replace(/[ '"]/g, `${profile.escape}$&`)
  const replacement = escaped + (single ? matches[0].end : '')
  const start = before.slice(0, before.length - typed.length)
  return { input: start + replacement + input.slice(cursor), cursor: (start + replacement).length, choices: [] }
}
