// One data object per shell. Wording copies what the real shell prints.
import { HOME, nameOf, type FsError } from './fs'
import type { Line, ShellId } from './types'

export type FileCommand = 'cd' | 'ls' | 'cat' | 'mkdir' | 'touch' | 'rm' | 'new-item' | 'add-content'

export type ShellProfile = {
  id: ShellId
  label: string
  escape: '\\' | '`'
  separator: '/' | '\\'
  clearCommands: string[]
  commands: string[]
  /** Absolute path as this shell shows it. */
  showPath: (path: string) => string
  /** Typed path to the internal "/" form. */
  readPath: (input: string) => string
  /** The last line is the one the player types after. */
  prompt: (cwd: string, branch?: string) => Line[]
  notFound: (command: string) => string
  /** `typed` is what the player wrote, `path` the full internal path. */
  fsError: (command: FileCommand, error: FsError, typed: string, path: string) => string
  mvError: (error: FsError | 'ENOENT_SOURCE', from: { typed: string; path: string }, to: { typed: string; path: string }) => string
  redirectError: (error: FsError, typed: string, path: string) => string
  badOption: (command: string, option: string) => string
  missingOperand: (command: string) => string
  tooManyArguments: (command: string) => string
  openQuote: (quote: string) => string
  missingTarget: () => string
  noMatches?: (pattern: string) => string
}

const underHome = (path: string) => path === HOME || path.startsWith(`${HOME}/`)
const tilde = (path: string) => (underHome(path) ? `~${path.slice(HOME.length)}` : path)

const REASON: Record<FsError, string> = {
  ENOENT: 'No such file or directory',
  EEXIST: 'File exists',
  EISDIR: 'Is a directory',
  ENOTDIR: 'Not a directory',
  ENOTEMPTY: 'Directory not empty',
  EINVAL: 'Invalid argument',
  EBUSY: 'Device or resource busy',
}

const FILE_COMMANDS = ['cat', 'cd', 'echo', 'git', 'ls', 'mkdir', 'mv', 'pwd', 'rm']

const gitbashPath = (path: string) => (path === '/' ? '/c' : `/c${path}`)

const gitbash: ShellProfile = {
  id: 'gitbash',
  label: 'Git Bash',
  escape: '\\',
  separator: '/',
  clearCommands: ['clear'],
  commands: [...FILE_COMMANDS, 'clear', 'touch'].sort(),
  showPath: gitbashPath,
  readPath: (input) => (input === '/c' ? '/' : input.replace(/^\/c(?=\/)/, '')),
  prompt: (cwd, branch) => [
    [['user', 'you@PC'], ' ', ['host', 'MINGW64'], ' ', ['path', underHome(cwd) ? tilde(cwd) : gitbashPath(cwd)], ...(branch ? ([' ', ['branch', `(${branch})`]] as Line) : [])],
    ['$ '],
  ],
  notFound: (command) => `bash: ${command}: command not found`,
  fsError: (command, error, typed) => {
    const reason = REASON[error]
    if (command === 'cd') return `bash: cd: ${typed}: ${reason}`
    if (command === 'ls') return `ls: cannot access '${typed}': ${reason}`
    if (command === 'cat') return `cat: ${typed}: ${reason}`
    if (command === 'mkdir') return `mkdir: cannot create directory '${typed}': ${reason}`
    if (command === 'touch') return `touch: cannot touch '${typed}': ${reason}`
    return `rm: cannot remove '${typed}': ${reason}`
  },
  mvError: (error, from, to) => {
    if (error === 'ENOENT_SOURCE') return `mv: cannot stat '${from.typed}': ${REASON.ENOENT}`
    if (error === 'EINVAL') return `mv: cannot move '${from.typed}' to a subdirectory of itself, '${to.typed}'`
    return `mv: cannot move '${from.typed}' to '${to.typed}': ${REASON[error]}`
  },
  redirectError: (error, typed) => `bash: ${typed}: ${REASON[error]}`,
  badOption: (command, option) => `${command}: invalid option -- '${option.replace(/^-+/, '')[0] ?? '-'}'`,
  missingOperand: (command) => (command === 'touch' ? 'touch: missing file operand' : `${command}: missing operand`),
  tooManyArguments: (command) => `bash: ${command}: too many arguments`,
  openQuote: (quote) => `bash: unexpected EOF while looking for matching \`${quote}'`,
  missingTarget: () => "bash: syntax error near unexpected token `newline'",
}

const zsh: ShellProfile = {
  ...gitbash,
  id: 'zsh',
  label: 'zsh',
  showPath: (path) => path,
  readPath: (input) => input,
  prompt: (cwd) => [[`you@mac ${cwd === HOME ? '~' : nameOf(cwd) || '/'} % `]],
  notFound: (command) => `zsh: command not found: ${command}`,
  fsError: (command, error, typed) => {
    const reason = REASON[error]
    if (command === 'cd') return `cd: ${reason.toLowerCase()}: ${typed}`
    return `${command}: ${typed}: ${reason}`
  },
  mvError: (error, from, to) =>
    `mv: rename ${from.typed} to ${to.typed}: ${REASON[error === 'ENOENT_SOURCE' ? 'ENOENT' : error]}`,
  redirectError: (error, typed) => `zsh: ${REASON[error].toLowerCase()}: ${typed}`,
  badOption: (command, option) => `${command}: illegal option -- ${option.replace(/^-+/, '')[0] ?? '-'}`,
  missingOperand: (command) => `usage: ${command} file ...`,
  tooManyArguments: (command) => `${command}: too many arguments`,
  openQuote: (quote) => `zsh: unmatched ${quote}`,
  missingTarget: () => "zsh: parse error near `\\n'",
  noMatches: (pattern) => `zsh: no matches found: ${pattern}`,
}

const windowsPath = (path: string) => `C:${path.replaceAll('/', '\\')}`

const powershell: ShellProfile = {
  id: 'powershell',
  label: 'PowerShell',
  escape: '`',
  separator: '\\',
  clearCommands: ['clear', 'cls'],
  commands: [...FILE_COMMANDS, 'clear', 'cls', 'New-Item', 'ni', 'Add-Content'].sort(),
  showPath: windowsPath,
  readPath: (input) => input.replaceAll('\\', '/').replace(/^c:(?=\/|$)/i, '') || '/',
  prompt: (cwd) => [[`PS ${windowsPath(cwd)}> `]],
  notFound: (command) =>
    `${command} : The term '${command}' is not recognized as the name of a cmdlet, function, script file, or operable program.`,
  fsError: (command, error, _typed, path) => {
    const full = windowsPath(path)
    if (error === 'ENOENT') {
      if (command === 'mkdir' || command === 'new-item' || command === 'add-content') return `${command} : Could not find a part of the path '${full}'.`
      return `${command} : Cannot find path '${full}' because it does not exist.`
    }
    if (error === 'EEXIST') {
      if (command === 'new-item') return `new-item : The file '${full}' already exists.`
      return `${command} : An item with the specified name ${full} already exists.`
    }
    if (error === 'EISDIR' && command === 'rm') return `rm : The item at ${full} has children and the Recurse parameter was not specified.`
    if (error === 'EISDIR') return `${command} : Access to the path '${full}' is denied.`
    if (error === 'EBUSY') return `${command} : Cannot remove the item at '${full}' because it is in use.`
    return `${command} : Cannot find path '${full}' because it does not exist.`
  },
  mvError: (error, from, to) => {
    if (error === 'ENOENT_SOURCE') return `mv : Cannot find path '${windowsPath(from.path)}' because it does not exist.`
    if (error === 'EEXIST') return 'mv : Cannot create a file when that file already exists.'
    if (error === 'ENOENT') return `mv : Could not find a part of the path '${windowsPath(to.path)}'.`
    return `mv : Cannot move item '${windowsPath(from.path)}' to '${windowsPath(to.path)}'.`
  },
  redirectError: (error, _typed, path) =>
    error === 'EISDIR'
      ? `out-file : Access to the path '${windowsPath(path)}' is denied.`
      : `out-file : Could not find a part of the path '${windowsPath(path)}'.`,
  badOption: (command, option) => `${command} : A parameter cannot be found that matches parameter name '${option.replace(/^-+/, '')}'.`,
  missingOperand: (command) => `${command} : Cannot process command because of one or more missing mandatory parameters: Path.`,
  tooManyArguments: (command) => `${command} : A positional parameter cannot be found that accepts the extra argument.`,
  openQuote: (quote) => `The string is missing the terminator: ${quote}.`,
  missingTarget: () => 'Missing file specification after redirection operator.',
}

export const profiles: Record<ShellId, ShellProfile> = { gitbash, powershell, zsh }

export function detectShell(userAgent: string): ShellId {
  return /Mac|iPhone|iPad/.test(userAgent) ? 'zsh' : 'gitbash'
}
