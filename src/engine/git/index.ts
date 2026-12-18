// The "git" command: picks the subcommand, finds the repository, and suggests fixes for typos.
import { strings } from '../../strings'
import type { Command, CommandResult } from '../commands'
import { code } from '../code'
import { gh, glab } from '../gh'
import { ghRun, glabCi, prChecks } from '../ci'
import { requests } from '../pr'
import { releases } from '../release'
import { branchCommands } from './branches'
import { configCommand } from './config'
import { error, print, type RepoCommand } from './context'
import { init, localCommands } from './local'
import { findRepo } from './model'
import { clone, remoteCommands } from './remote'
import { tagCommands } from './tags'

const REPO_COMMANDS: Record<string, RepoCommand> = { ...localCommands, ...branchCommands, ...remoteCommands, ...tagCommands }

export const GIT_SUBCOMMANDS = ['clone', 'config', 'init', ...Object.keys(REPO_COMMANDS)].sort()

/** Real git commands gitowl does not simulate. They are also candidates for did-you-mean, as in real git. */
const NOT_SIMULATED = [
  'am', 'archive', 'bisect', 'blame', 'bundle', 'cherry-pick', 'clean', 'describe',
  'format-patch', 'gc', 'grep', 'help', 'maintenance', 'mv', 'notes', 'range-diff', 'rebase', 'reflog',
  'revert', 'rm', 'shortlog', 'sparse-checkout', 'stash', 'submodule', 'worktree',
]

/** Git's weighted Damerau-Levenshtein distance: swap 0, substitution 2, insertion 1, deletion 3. */
export function distance(typed: string, candidate: string): number {
  const [swap, substitution, insertion, deletion] = [0, 2, 1, 3]
  let before = new Array<number>(candidate.length + 1).fill(0)
  let previous = Array.from({ length: candidate.length + 1 }, (_, j) => j * insertion)
  for (let i = 0; i < typed.length; i++) {
    const row = [(i + 1) * deletion]
    for (let j = 0; j < candidate.length; j++) {
      row[j + 1] = previous[j] + substitution * Number(typed[i] !== candidate[j])
      if (i > 0 && j > 0 && typed[i - 1] === candidate[j] && typed[i] === candidate[j - 1]) row[j + 1] = Math.min(row[j + 1], before[j - 1] + swap)
      row[j + 1] = Math.min(row[j + 1], previous[j + 1] + deletion, row[j] + insertion)
    }
    before = previous
    previous = row
  }
  return previous[candidate.length]
}

/** Git suggests the closest commands when they score below 7; a command that starts with the typo scores 0. */
export function didYouMean(typed: string): string[] {
  const scored = [...GIT_SUBCOMMANDS, ...NOT_SIMULATED].map((name) => ({ name, score: name.startsWith(typed) ? 0 : distance(typed, name) + 1 }))
  const best = Math.min(...scored.map((entry) => entry.score))
  if (best >= 7) return []
  return scored.filter((entry) => entry.score === best).map((entry) => entry.name).sort()
}

const VERSION = { gitbash: 'git version 2.47.1.windows.1', powershell: 'git version 2.47.1.windows.1', zsh: 'git version 2.47.1' }

export const git: Command = (context): CommandResult => {
  const [sub, ...args] = context.args
  if (sub === undefined || sub === '--help' || sub === '-h' || sub === 'help') {
    return print('usage: git [-v | --version] [-h | --help] <command> [<args>]', '', strings.simulator.gitCommands(GIT_SUBCOMMANDS))
  }
  if (sub === '--version' || sub === '-v' || sub === 'version') return print(VERSION[context.profile.id])
  if (sub.startsWith('-')) {
    const failure = error(`unknown option: ${sub}`, 'usage: git [-v | --version] [-h | --help] <command> [<args>]')
    const meant = sub.replace(/^-+/, '')
    return GIT_SUBCOMMANDS.includes(meant) ? { ...failure, tips: [strings.simulator.tipDash(['git', meant, ...args].join(' '))] } : failure
  }

  const gitContext = { ...context, sub, args }
  if (sub === 'init') return init(gitContext)
  if (sub === 'clone') return clone(gitContext)
  if (sub === 'config') return configCommand(gitContext, findRepo(context.fs, context.cwd))
  const command = Object.hasOwn(REPO_COMMANDS, sub) ? REPO_COMMANDS[sub] : undefined
  if (!command) {
    if (NOT_SIMULATED.includes(sub)) return error(strings.simulator.gitNotSimulated(sub))
    const similar = didYouMean(sub)
    const lines = [`git: '${sub}' is not a git command. See 'git --help'.`]
    if (similar.length) lines.push('', similar.length === 1 ? 'The most similar command is' : 'The most similar commands are', ...similar.map((name) => `\t${name}`))
    return error(...lines)
  }
  const found = findRepo(context.fs, context.cwd)
  if (!found) return error('fatal: not a git repository (or any of the parent directories): .git')
  return command({ ...gitContext, ...found })
}

/** Pass this to `execute` and `enter` as the extra commands. Includes gh and glab, for signing in before a push, and code, which opens a file in the editor sheet. */
const pullRequests = requests('gh', git)
const mergeRequests = requests('glab', git)

const ghReleases = releases('gh')
const glabReleases = releases('glab')

export const gitCommands: ReadonlyMap<string, Command> = new Map<string, Command>([
  ['git', git],
  [
    'gh',
    (context) => {
      const [group, action] = context.args
      if (group === 'pr') return action === 'checks' ? prChecks(context) : pullRequests(context)
      if (group === 'run') return ghRun(context)
      return group === 'release' ? ghReleases(context) : gh(context)
    },
  ],
  [
    'glab',
    (context) => {
      const [group] = context.args
      if (group === 'mr') return mergeRequests(context)
      if (group === 'ci') return glabCi(context)
      return group === 'release' ? glabReleases(context) : glab(context)
    },
  ],
  ['code', code],
])
