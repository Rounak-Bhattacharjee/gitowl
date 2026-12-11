// A mistyped or guessed command, matched to the one the player probably meant. Text only: nothing here runs anything.
import { strings } from '../strings'
import { GIT_SUBCOMMANDS } from './git'

/** Words a beginner reaches for, and the command that does it. */
const SAME: Record<string, string> = {
  make: 'mkdir', create: 'mkdir', mk: 'mkdir', md: 'mkdir', folder: 'mkdir', newfolder: 'mkdir',
  delete: 'rm', remove: 'rm', del: 'rm', erase: 'rm',
  move: 'mv', rename: 'mv',
  list: 'ls', dir: 'ls', show: 'cat', read: 'cat', open: 'cat', type: 'cat',
  print: 'echo', write: 'echo', say: 'echo',
  where: 'pwd', cwd: 'pwd', here: 'pwd',
  new: 'touch', newfile: 'touch',
  save: 'git commit', stage: 'git add', upload: 'git push', send: 'git push', start: 'git init',
}

const own = (table: Record<string, string>, key: string) => (Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined)

/** The one line that says what a typed command does: its name ("git add") and the words. Undefined for anything not in the list. */
export function explain(line: string): { name: string; does: string } | undefined {
  const [first, second] = line.trim().split(/\s+/)
  if (!first) return undefined
  for (const name of [second ? `${first} ${second}` : '', first]) {
    const does = name && own(strings.gloss, name)
    if (does) return { name, does }
  }
}

/** Edit distance, small words only. */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, at) => at)
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const above = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1))
      diagonal = above
    }
  }
  return row[b.length]
}

const nearest = (word: string, options: readonly string[]) => {
  const limit = word.length > 5 ? 2 : 1
  return options.map((option) => ({ option, d: distance(word, option) })).filter((each) => each.d <= limit).sort((x, y) => x.d - y.d)[0]?.option
}

/** The command to try instead, with what it does. Undefined when the first word is already a real command, or nothing is close. */
export function suggest(line: string): { command: string; does: string } | undefined {
  const [word = '', sub] = line.trim().split(/\s+/)
  const first = word.toLowerCase()
  const gloss = strings.gloss
  let command: string | undefined
  if (first === 'git') {
    if (!sub || own(gloss, `git ${sub}`)) return undefined
    const same = own(SAME, sub.toLowerCase())
    command = same?.startsWith('git ') ? same : nearest(sub.toLowerCase(), GIT_SUBCOMMANDS) && `git ${nearest(sub.toLowerCase(), GIT_SUBCOMMANDS)}`
  } else {
    if (!first || own(gloss, word)) return undefined
    command = own(SAME, first) ?? nearest(first, Object.keys(gloss).filter((name) => !name.includes(' ') && name.length > 2 && name !== 'git'))
  }
  const does = command && own(gloss, command)
  return command && does ? { command, does } : undefined
}
