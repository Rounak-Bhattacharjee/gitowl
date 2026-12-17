// Tap-to-build on phone and tablet: the words that can come next on the command line.
import { list, joinPath } from './fs'
import { repoNames } from './git/model'
import { profiles } from './profiles'
import type { ShellState } from './shell'

export type Word = {
  /** What goes on the line. */
  text: string
  /** Free text: the player types it, between the quotes. */
  type?: boolean
}

export const MESSAGE = '""'
const split = (line: string): string[] => line.match(/"[^"]*"?|'[^']*'?|\S+/g) ?? []
const isUrl = (word: string) => word.includes('://')

/** The finished words and the one still being typed. */
function read(line: string) {
  const words = split(line)
  const partial = line && !/\s$/.test(line) ? words.pop()! : ''
  return { words, partial }
}

/** The line with the tapped word in place of whatever was half typed. */
export function addWord(line: string, word: Word): { line: string; caret: number } {
  const next = [...read(line).words, word.text].join(' ') + (word.type ? '' : ' ')
  return { line: next, caret: word.type ? next.length - 1 : next.length }
}

export function dropWord(line: string): string {
  const words = split(line).slice(0, -1)
  return words.length ? `${words.join(' ')} ` : ''
}

export function nextWords(state: ShellState, line: string, chips: readonly string[]): Word[] {
  const { words, partial } = read(line)
  const profile = profiles[state.shell]
  const escape = (name: string) => name.replace(/[ '"]/g, `${profile.escape}$&`)
  const found = new Map<string, Word>()
  const add = (...texts: string[]) => texts.forEach((text) => found.set(text, { text }))

  // The level's own commands, one word at a time.
  for (const chip of chips) {
    if (isUrl(chip)) continue
    const parts = split(chip)
    const next = parts[words.length]
    if (next !== undefined && words.every((word, at) => parts[at] === word || (parts[at] === MESSAGE && word.startsWith('"')))) found.set(next, { text: next, type: next === MESSAGE })
  }

  const entries = (kind?: 'dir') =>
    list(state.fs, state.cwd)
      .filter((name) => partial.startsWith('.') || !name.startsWith('.'))
      .filter((name) => !kind || state.fs.get(joinPath(state.cwd, name))!.kind === kind)
      .map(escape)
  const { branches, remotes } = repoNames(state.fs, state.cwd)
  const [command, sub] = words
  const last = words[words.length - 1]
  const message = () => found.set(MESSAGE, { text: MESSAGE, type: true })

  if (command === 'cd' && words.length === 1) add(...entries('dir'), '..')
  else if (((command === 'cat' || command === 'rm') && words.length === 1) || (command === 'mv' && words.length < 3)) add(...entries())
  else if (command === 'echo') {
    if (words.length === 1) message()
    else if (last === '>' || last === '>>') add(...entries())
    else add('>', '>>')
  } else if (command === 'git' && words.length > 1) {
    const plain = words.slice(2).filter((word) => !word.startsWith('-'))
    if (sub === 'add') add('.', ...entries())
    else if (sub === 'diff' || sub === 'restore') add(...entries())
    else if (sub === 'commit' && (last === '-m' || last === '-am')) message()
    else if (sub === 'commit' && words.length === 2) add('-m', '-am')
    else if ((sub === 'switch' || sub === 'checkout') && !words.includes('-c') && !words.includes('-b') && !plain.length) add(...branches)
    else if (sub === 'merge' && !plain.length) add(...branches)
    else if (sub === 'reset' && !plain.length) add(...(words.includes('--hard') ? [] : ['--hard']), 'HEAD~1', 'HEAD~2', ...branches, ...remotes.map((remote) => `${remote}/main`))
    else if (sub === 'branch') {
      if (words.length === 2) add('-d', '-D', '-a')
      else if (last === '-d' || last === '-D') add(...branches)
    }
    else if (sub === 'push') {
      if (!words.includes('-u')) add('-u')
      if (plain.length === 1 && !words.includes('--delete')) add('--delete')
      add(...(plain.length ? (plain.length === 1 ? branches : []) : remotes))
    } else if (sub === 'clone' && words.length === 2) add(...chips.filter(isUrl))
    else if (sub === 'remote' && words[2] === 'add' && words.length === 4) add(...chips.filter(isUrl))
    else if (sub === 'remote' && words.length === 2) add('-v')
  }

  // The host's command line: gh pr and glab mr.
  if ((command === 'gh' && sub === 'pr') || (command === 'glab' && sub === 'mr')) {
    const flags: Record<string, string[]> = {
      create: command === 'gh' ? ['--fill'] : ['--fill', '--yes'],
      view: ['--comments'],
      merge: command === 'gh' ? ['--merge', '--squash', '--delete-branch'] : ['--remove-source-branch', '--yes'],
    }
    if (words.length === 2) add('create', 'view', 'list', 'merge')
    else add(...(flags[words[2]] ?? []).filter((flag) => !words.includes(flag)))
  }

  return [...found.values()].filter((word) => word.text.startsWith(partial) && word.text !== partial)
}
