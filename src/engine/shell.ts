import { strings } from '../strings'
import { fileCommands, locate, touchHint, type Command, type CommandResult } from './commands'
import { asUtf16, isUtf16 } from './encoding'
import { HOME, list, nameOf, resolvePath, writeFile, type FileSystem } from './fs'
import { GIT_SUBCOMMANDS } from './git'
import { createWorld, type GitWorld } from './git/model'
import { parse, type Word } from './parse'
import { profiles, type ShellProfile } from './profiles'
import type { Line, ShellId } from './types'

export type ShellState = { shell: ShellId; fs: FileSystem; cwd: string; previousCwd?: string; git: GitWorld }
/** `failed`: the command printed an error, as opposed to doing its job. */
export type Execution = { state: ShellState; output: Line[]; clear?: boolean; failed?: boolean; /** A file `code` asked to open. */ open?: string }

export const createShell = (shell: ShellId, fs: FileSystem, cwd = HOME, git: GitWorld = createWorld()): ShellState => ({ shell, fs, cwd, git })

export const lineText = (line: Line) => line.map((segment) => (typeof segment === 'string' ? segment : segment[1])).join('')

const wildcard = (pattern: string) =>
  new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*').replaceAll('?', '.')}$`)

/** Replaces an unquoted * or ? with the matching names, as the shell would before running the command. */
function expand(state: ShellState, profile: ShellProfile, word: Word): string[] | undefined {
  if (!word.glob) return [word.text]
  const cut = Math.max(word.text.lastIndexOf('/'), profile.id === 'powershell' ? word.text.lastIndexOf('\\') : -1)
  const prefix = word.text.slice(0, cut + 1)
  const pattern = word.text.slice(cut + 1)
  const folder = prefix ? locate({ ...state, profile }, prefix).path : state.cwd
  const test = wildcard(pattern)
  const names = list(state.fs, folder).filter((name) => test.test(name) && (pattern.startsWith('.') || !name.startsWith('.')))
  if (names.length) return names.map((name) => prefix + name)
  return profile.noMatches ? undefined : [word.text]
}

const errorLines = (errors: string[]): Line[] => errors.map((message) => [message])
const tipLines = (tips: string[]): Line[] => tips.map((message) => [['tip', message]])

/** For a command that does not exist: the line the player probably meant. */
function meant(name: string, args: readonly string[]): string | undefined {
  if (name === 'cd..') return strings.simulator.tipSpace('cd ..')
  if (GIT_SUBCOMMANDS.includes(name)) return strings.simulator.tipGit(['git', name, ...args.map((arg) => (arg.includes(' ') ? `"${arg}"` : arg))].join(' '))
}

/** Runs one typed line. `extra` adds commands that live outside the file system, such as git. */
export function execute(state: ShellState, input: string, extra: ReadonlyMap<string, Command> = new Map()): Execution {
  const profile = profiles[state.shell]
  const print = (...messages: string[]): Execution => ({ state, output: errorLines(messages), failed: true })

  const parsed = parse(input, profile.escape)
  if (!parsed.ok) {
    if (parsed.reason === 'quote') return print(profile.openQuote(parsed.quote))
    if (parsed.reason === 'target') return print(profile.missingTarget())
    if (parsed.reason === 'operator') return print(strings.simulator.operator(parsed.operator))
    return print(strings.simulator.placeholder(parsed.placeholder))
  }

  const [head, ...rest] = parsed.words
  if (!head && !parsed.redirect) return { state, output: [] }

  const typedName = head?.text ?? ''
  const name = profile.id === 'powershell' ? typedName.toLowerCase() : typedName
  const command = head ? (extra.get(name) ?? fileCommands(profile).get(name)) : () => ({})

  const args: string[] = []
  for (const word of rest) {
    const expanded = expand(state, profile, word)
    if (!expanded) return print(profile.noMatches!(word.text))
    args.push(...expanded)
  }

  if (!command) {
    if (profile.id === 'powershell' && name === 'touch') return print(profile.notFound(typedName), touchHint(args))
    const tip = meant(name, args)
    if (tip) return { state, output: [[profile.notFound(typedName)], ...tipLines([tip])], failed: true }
    return print(profile.notFound(typedName), strings.simulator.scope)
  }

  // Like a real shell, check the file we are redirecting into before running anything.
  let into: { path: string; append: boolean } | undefined
  if (parsed.redirect) {
    const typed = parsed.redirect.target.text
    const path = resolvePath(state.cwd, profile.readPath(typed))
    const probe = writeFile(state.fs, path, '')
    if (!probe.ok) return print(profile.redirectError(probe.error, typed, path))
    into = { path, append: parsed.redirect.append }
  }

  const result: CommandResult = command({ ...state, profile, name, args })
  if (result.clear) return { state, output: [], clear: true }

  let fs = result.fs ?? state.fs
  let output = result.out ?? []
  const errors = result.errors ?? []
  const tips = result.tips ?? []
  if (into) {
    const before = into.append ? state.fs.get(into.path) : undefined
    const old = before?.kind === 'file' ? before.content : ''
    let added = output.map((line) => `${lineText(line)}\n`).join('')
    if (profile.id === 'powershell' && nameOf(into.path).toLowerCase() === '.gitignore') {
      added = asUtf16(added)
    } else if (isUtf16(old)) added = asUtf16(added)
    const written = writeFile(fs, into.path, old + added)
    if (written.ok) fs = written.fs
    output = []
  }

  const cwd = result.cwd ?? state.cwd
  const previousCwd = result.cwd ? state.cwd : state.previousCwd
  return { state: { ...state, fs, cwd, previousCwd, git: result.git ?? state.git }, output: [...errorLines(errors), ...output, ...tipLines(tips)], failed: errors.length > 0, open: result.open }
}
