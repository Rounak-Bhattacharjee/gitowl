// Tap-to-build on phone and tablet: the words that can come next on the command line.
import { list, joinPath } from './fs'
import { inspect } from './git/local'
import { findRepo, repoNames } from './git/model'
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

/** What the project itself asks for, whatever the level planned: save the changes, and first settle a conflict. */
function due(state: ShellState): string[] {
  const found = findRepo(state.fs, state.cwd)
  if (!found) return []
  const { staged, unstaged, untracked, unmerged } = inspect({ git: state.git, fs: state.fs, ...found })
  if (!found.repo.merging && !staged.length && !unstaged.length && !untracked.length) return []
  const here = state.cwd === '/' ? '/' : `${state.cwd}/`
  const clashes = unmerged.map((path) => joinPath(found.root, path)).filter((path) => path.startsWith(here))
  return [...clashes.map((path) => `code ${path.slice(here.length)}`), 'git add', 'git commit']
}

export function nextWords(state: ShellState, line: string, chips: readonly string[]): Word[] {
  const { words, partial } = read(line)
  const profile = profiles[state.shell]
  const escape = (name: string) => name.replace(/[ '"]/g, `${profile.escape}$&`)
  const found = new Map<string, Word>()
  const add = (...texts: string[]) => texts.forEach((text) => found.set(text, { text }))

  // The level's own commands, one word at a time. What the project needs and the level did not plan comes first, in view,
  // but last in a level about undoing a change, where saving it would be the wrong way to point.
  const extra = due(state).filter((command) => !chips.some((chip) => chip.trim() === command || chip.startsWith(`${command} `)))
  const undoing = chips.some((chip) => chip.startsWith('git restore'))
  for (const chip of undoing ? [...chips, ...extra] : [...extra, ...chips]) {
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
  const { branches, remotes, tags } = repoNames(state.fs, state.cwd)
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
      if (!plain.length && tags.length && !words.includes('--tags')) add('--tags')
      add(...(plain.length ? (plain.length === 1 ? [...branches, ...tags] : []) : remotes))
    } else if (sub === 'clone' && words.length === 2) add(...chips.filter(isUrl))
    else if (sub === 'remote' && words[2] === 'add' && words.length === 4) add(...chips.filter(isUrl))
    else if (sub === 'remote' && words.length === 2) add('-v')
    else if (sub === 'tag') {
      if (words.length === 2) add('-a', '-l', '-d')
      else if (last === '-m') message()
      else if (words.includes('-a') && !words.includes('-m') && words.length >= 4) add('-m')
      else if (last === '-d') add(...tags)
    } else if (sub === 'show' && words.length === 2) add('HEAD', ...tags, ...branches)
  }

  // The host's command line: gh pr and glab mr.
  if ((command === 'gh' && sub === 'pr') || (command === 'glab' && sub === 'mr')) {
    const flags: Record<string, string[]> = {
      create: command === 'gh' ? ['--fill'] : ['--fill', '--yes'],
      view: ['--comments'],
      merge: command === 'gh' ? ['--merge', '--squash', '--delete-branch'] : ['--remove-source-branch', '--yes'],
    }
    if (words.length === 2) add('create', 'view', 'list', 'merge', ...(command === 'gh' ? ['checks'] : []))
    else add(...(flags[words[2]] ?? []).filter((flag) => !words.includes(flag)))
  }
  // Checks and logs: gh run view, glab ci status and glab ci trace.
  if (command === 'gh' && sub === 'run') {
    if (words.length === 2) add('view')
    else if (words.length >= 3 && words[2] === 'view' && !words.includes('--log-failed')) add('--log-failed')
  }
  if (command === 'glab' && sub === 'ci' && words.length === 2) add('status', 'trace')
  // Releases and tags.
  if ((command === 'gh' || command === 'glab') && sub === 'release') {
    if (words.length === 2) add('create', 'list', 'view', 'delete')
    else if (words[2] === 'delete') add(...(['--yes', command === 'gh' ? '--cleanup-tag' : '--with-tag'].filter((flag) => !words.includes(flag))))
    else if (words[2] === 'create') {
      if (words.length >= 4 && last !== '--notes' && last !== '-N') add(...(words.includes('--notes') || words.includes('-N') || words.includes('--generate-notes') ? [] : ['--notes', ...(command === 'gh' ? ['--generate-notes'] : [])]))
      if (last === '--notes' || last === '-N') message()
    }
  }

  return [...found.values()].filter((word) => word.text.startsWith(partial) && word.text !== partial)
}
