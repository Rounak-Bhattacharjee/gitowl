// File commands. Each one returns what to print and what changed.
import { strings } from '../strings'
import { HOME, joinPath, list, lookup, makeDir, move, nameOf, remove, resolvePath, writeFile, type FileSystem } from './fs'
import { asUtf16, isUtf16, plainText } from './encoding'
import type { GitWorld } from './git/model'
import type { FileCommand, ShellProfile } from './profiles'
import type { Line } from './types'

export type CommandContext = {
  fs: FileSystem
  cwd: string
  previousCwd?: string
  /** Commits and fake hosted repositories, shared by every repository in the level. */
  git: GitWorld
  profile: ShellProfile
  /** The command as typed, lower-cased in PowerShell. */
  name: string
  args: string[]
}

export type CommandResult = {
  out?: Line[]
  errors?: string[]
  /** gitowl's own advice, printed after the real output and never redirected into a file. */
  tips?: string[]
  fs?: FileSystem
  git?: GitWorld
  cwd?: string
  clear?: boolean
  /** The full path of a file to show in the editor sheet, as `code <file>` asks. */
  open?: string
}

export type Command = (context: CommandContext) => CommandResult

const FAKE_TIME = '12/3/2026   6:00 PM'

export function locate({ fs, cwd, profile }: Pick<CommandContext, 'fs' | 'cwd' | 'profile'>, typed: string) {
  return lookup(fs, cwd, profile.readPath(typed))
}

const target = (context: CommandContext, typed: string) => resolvePath(context.cwd, context.profile.readPath(typed))

/** Splits arguments into options and operands, and reports the first option the command does not know. */
function options(context: CommandContext, bash: string, powershell: string[] = []) {
  const isPowershell = context.profile.id === 'powershell'
  const flags = new Set<string>()
  const operands: string[] = []
  let bad: string | undefined
  let done = false
  for (const arg of context.args) {
    if (done || arg === '-' || !arg.startsWith('-')) operands.push(arg)
    else if (arg === '--') done = true
    else if (isPowershell) {
      const flag = arg.slice(1).toLowerCase()
      if (powershell.includes(flag)) flags.add(flag)
      else bad ??= arg
    } else {
      for (const letter of arg.slice(1)) {
        if (bash.includes(letter)) flags.add(letter)
        else bad ??= `-${letter}`
      }
    }
  }
  const failure: CommandResult | undefined = bad ? { errors: [context.profile.badOption(context.name, bad)] } : undefined
  return { flags, operands, failure }
}

const failed = (context: CommandContext, command: FileCommand, error: Parameters<ShellProfile['fsError']>[1], typed: string) =>
  context.profile.fsError(command, error, typed, target(context, typed))

/** When a path is missing only because of its capital letters, says what to type instead. */
function caseTips(context: CommandContext, command: string, typed: string): string[] {
  const changed = new Map<string, string>()
  let path = ''
  for (const segment of target(context, typed).split('/').filter(Boolean)) {
    const names = context.fs.get(path || '/')?.kind === 'dir' ? list(context.fs, path || '/') : []
    const name = names.includes(segment) ? segment : names.find((each) => each.toLowerCase() === segment.toLowerCase())
    if (name === undefined) return []
    if (name !== segment) changed.set(segment.toLowerCase(), name)
    path = joinPath(path || '/', name)
  }
  if (!changed.size) return []
  const fixed = typed.replace(/[^/\\]+/g, (part) => changed.get(part.toLowerCase()) ?? part)
  return [strings.simulator.tipCase(`${command} ${fixed.includes(' ') ? `"${fixed}"` : fixed}`)]
}

const pwd: Command = ({ cwd, profile }) => {
  const path = profile.showPath(cwd)
  return { out: profile.id === 'powershell' ? [[''], ['Path'], ['----'], [path], ['']] : [[path]] }
}

const cd: Command = (context) => {
  const { profile, args, previousCwd } = context
  if (args.length > 1) return { errors: [profile.tooManyArguments('cd')] }
  const typed = args[0]
  if (typed === undefined) return profile.id === 'powershell' ? {} : { cwd: HOME }
  if (typed === '-' && profile.id !== 'powershell') {
    if (!previousCwd) return { errors: ['cd: OLDPWD not set'] }
    return { cwd: previousCwd, out: profile.id === 'gitbash' ? [[profile.showPath(previousCwd)]] : [] }
  }
  const found = locate(context, typed)
  if (!found.entry) return { errors: [failed(context, 'cd', found.error!, typed)], tips: caseTips(context, 'cd', typed) }
  if (found.entry.kind === 'file') return { errors: [failed(context, 'cd', 'ENOTDIR', typed)] }
  return { cwd: found.path }
}

type Row = { name: string; fs: FileSystem; path: string }

function powershellTable(folder: string, rows: Row[]): Line[] {
  const lines = rows.map(({ name, fs, path }): Line => {
    const entry = fs.get(path)!
    const mode = entry.kind === 'dir' ? 'd-----' : '-a----'
    const size = entry.kind === 'dir' ? '' : String(entry.content.length)
    return [`${mode}         ${FAKE_TIME} ${size.padStart(14)} `, entry.kind === 'dir' ? ['dir', name] : name]
  })
  return [
    [''],
    [''],
    [`    Directory: ${folder}`],
    [''],
    [''],
    ['Mode                 LastWriteTime         Length Name'],
    ['----                 -------------         ------ ----'],
    ...lines,
    [''],
  ]
}

const ls: Command = (context) => {
  const { fs, profile } = context
  const { flags, operands, failure } = options(context, 'aAlh1F', ['force'])
  if (failure) return failure
  const typedList = operands.length ? operands : ['.']
  const errors: string[] = []
  const tips: string[] = []
  const out: Line[] = []

  const show = (folder: string, rows: Row[]) => {
    if (profile.id === 'powershell') {
      if (rows.length) out.push(...powershellTable(profile.showPath(folder), rows))
      return
    }
    const label = ({ name, path }: Row): Line => {
      if (fs.get(path)!.kind === 'file') return [name]
      return [['dir', profile.id === 'gitbash' ? `${name}/` : name]]
    }
    if (flags.has('l')) {
      for (const row of rows) {
        const entry = fs.get(row.path)!
        const size = entry.kind === 'dir' ? 0 : entry.content.length
        out.push([`${entry.kind === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--'} 1 you staff ${String(size).padStart(5)} Dec  3 18:00 `, ...label(row)])
      }
    } else if (flags.has('1')) out.push(...rows.map(label))
    else if (rows.length) out.push(rows.flatMap((row, index) => (index ? ['  ', ...label(row)] : label(row))))
  }

  const files: Row[] = []
  const folders: { typed: string; path: string }[] = []
  for (const typed of typedList) {
    const found = locate(context, typed)
    if (!found.entry) {
      errors.push(failed(context, 'ls', found.error!, typed))
      tips.push(...caseTips(context, 'ls', typed))
    } else if (found.entry.kind === 'file') files.push({ name: typed, fs, path: found.path })
    else folders.push({ typed, path: found.path })
  }
  if (files.length) show(context.cwd, files)
  for (const folder of folders) {
    let names = list(fs, folder.path)
    // Windows does not treat dot files as hidden.
    if (profile.id !== 'powershell' && !flags.has('a') && !flags.has('A')) names = names.filter((name) => !name.startsWith('.'))
    const rows = names.map((name) => ({ name, fs, path: joinPath(folder.path, name) }))
    if (profile.id !== 'powershell' && flags.has('a')) {
      rows.unshift({ name: '.', fs, path: folder.path }, { name: '..', fs, path: resolvePath(folder.path, '..') })
    }
    if (typedList.length > 1 && profile.id !== 'powershell') {
      if (out.length) out.push([''])
      out.push([`${folder.typed}:`])
    }
    show(folder.path, rows)
  }
  return { out, errors, tips }
}

const cat: Command = (context) => {
  const { operands, failure } = options(context, '')
  if (failure) return failure
  if (!operands.length) return { errors: [context.profile.missingOperand(context.name)] }
  const out: Line[] = []
  const errors: string[] = []
  const tips: string[] = []
  for (const typed of operands) {
    const found = locate(context, typed)
    if (!found.entry) {
      errors.push(failed(context, 'cat', found.error!, typed))
      tips.push(...caseTips(context, 'cat', typed))
    } else if (found.entry.kind === 'dir') errors.push(failed(context, 'cat', 'EISDIR', typed))
    else if (found.entry.content) out.push(...plainText(found.entry.content).replace(/\n$/, '').split('\n').map((line): Line => [line]))
  }
  return { out, errors, tips }
}

const echo: Command = ({ args, profile }) => ({
  out: profile.id === 'powershell' ? args.map((arg): Line => [arg]) : [[args.join(' ')]],
})

const mkdir: Command = (context) => {
  const { profile } = context
  const { flags, operands, failure } = options(context, 'p', ['force'])
  if (failure) return failure
  if (!operands.length) return { errors: [profile.missingOperand(context.name)] }
  let fs = context.fs
  const errors: string[] = []
  const out: Line[] = []
  for (const typed of operands) {
    const path = target(context, typed)
    const made = makeDir(fs, path, flags.has('p') || flags.has('force') || profile.id === 'powershell')
    // PowerShell makes missing parents, but still objects when the folder is already there.
    if (profile.id === 'powershell' && fs.has(path) && !flags.has('force')) errors.push(failed(context, 'mkdir', 'EEXIST', typed))
    else if (!made.ok) errors.push(failed(context, 'mkdir', made.error, typed))
    else {
      fs = made.fs
      if (profile.id === 'powershell') out.push(...powershellTable(profile.showPath(resolvePath(path, '..')), [{ name: nameOf(path), fs, path }]))
    }
  }
  return { fs, out, errors }
}

const touch: Command = (context) => {
  const { operands, failure } = options(context, '')
  if (failure) return failure
  if (!operands.length) return { errors: [context.profile.missingOperand('touch')] }
  let fs = context.fs
  const errors: string[] = []
  for (const typed of operands) {
    const path = target(context, typed)
    if (fs.has(path)) continue
    const written = writeFile(fs, path, '')
    if (written.ok) fs = written.fs
    else errors.push(failed(context, 'touch', written.error, typed))
  }
  return { fs, errors }
}

const newItem: Command = (context) => {
  const { profile } = context
  let type = 'file'
  let path: string | undefined
  let name: string | undefined
  let force = false
  for (let i = 0; i < context.args.length; i++) {
    const arg = context.args[i]
    const flag = arg.toLowerCase()
    if (flag === '-itemtype' || flag === '-type') type = (context.args[++i] ?? '').toLowerCase()
    else if (flag === '-path') path = context.args[++i]
    else if (flag === '-name') name = context.args[++i]
    else if (flag === '-force') force = true
    else if (arg.startsWith('-')) return { errors: [profile.badOption('New-Item', arg)] }
    else if (path === undefined) path = arg
    else return { errors: [profile.tooManyArguments('New-Item')] }
  }
  const typed = name === undefined ? path : path === undefined ? name : `${path}\\${name}`
  if (typed === undefined || (type !== 'file' && type !== 'directory')) return { errors: [profile.missingOperand('New-Item')] }
  const full = target(context, typed)
  if (context.fs.has(full) && !force) return { errors: [failed(context, 'new-item', 'EEXIST', typed)] }
  const made = type === 'directory' ? makeDir(context.fs, full, true) : writeFile(context.fs, full, '')
  if (!made.ok) return { errors: [failed(context, 'new-item', made.error, typed)] }
  return { fs: made.fs, out: powershellTable(profile.showPath(resolvePath(full, '..')), [{ name: nameOf(full), fs: made.fs, path: full }]) }
}

/** Adds lines to the end of a file, making it if needed. It keeps the encoding the file already has. */
const addContent: Command = (context) => {
  const { profile } = context
  let path: string | undefined
  let values: string[] | undefined
  for (let i = 0; i < context.args.length; i++) {
    const arg = context.args[i]
    const flag = arg.toLowerCase()
    if (flag === '-path') path = context.args[++i]
    else if (flag === '-value') values = context.args.slice(++i, i + 1)
    else if (arg.startsWith('-')) return { errors: [profile.badOption('Add-Content', arg)] }
    else if (path === undefined) path = arg
    else if (values === undefined) values = [arg]
    else return { errors: [profile.tooManyArguments('Add-Content')] }
  }
  if (path === undefined || values?.[0] === undefined) return { errors: [profile.missingOperand('Add-Content')] }
  const full = target(context, path)
  const before = context.fs.get(full)
  if (before?.kind === 'dir') return { errors: [failed(context, 'add-content', 'EISDIR', path)] }
  const old = before?.content ?? ''
  const line = `${values[0]}\n`
  const written = writeFile(context.fs, full, old + (isUtf16(old) ? asUtf16(line) : line))
  return written.ok ? { fs: written.fs } : { errors: [failed(context, 'add-content', written.error, path)] }
}

const rm: Command = (context) => {
  const { profile } = context
  const { flags, operands, failure } = options(context, 'rRfd', ['r', 'recurse', 'force', 'fo'])
  if (failure) return failure
  const force = flags.has('f') || flags.has('force') || flags.has('fo')
  const recursive = ['r', 'R', 'recurse'].some((flag) => flags.has(flag))
  if (!operands.length) return force && profile.id !== 'powershell' ? {} : { errors: [profile.missingOperand(context.name)] }
  let fs = context.fs
  const errors: string[] = []
  for (const typed of operands) {
    const found = locate({ ...context, fs }, typed)
    if (!found.entry) {
      if (!(force && profile.id !== 'powershell' && found.error === 'ENOENT')) errors.push(failed(context, 'rm', found.error!, typed))
      continue
    }
    // Remove-Item takes an empty folder without being asked twice; rm needs -d or -r.
    const emptyAllowed = found.entry.kind === 'dir' && list(fs, found.path).length === 0 && (profile.id === 'powershell' || flags.has('d'))
    const removed = remove(fs, context.cwd, found.path, recursive || emptyAllowed)
    if (removed.ok) fs = removed.fs
    else errors.push(failed(context, 'rm', removed.error, typed))
  }
  return { fs, errors }
}

const mv: Command = (context) => {
  const { profile } = context
  const { operands, failure } = options(context, 'f', ['force'])
  if (failure) return failure
  if (operands.length < 2) return { errors: [profile.missingOperand(context.name)] }
  const sources = operands.slice(0, -1)
  const last = operands[operands.length - 1]
  const destination = target(context, last)
  if (sources.length > 1 && context.fs.get(destination)?.kind !== 'dir') return { errors: [profile.tooManyArguments(context.name)] }
  let fs = context.fs
  const errors: string[] = []
  for (const typed of sources) {
    const from = locate({ ...context, fs }, typed)
    const described = [
      { typed, path: from.path },
      { typed: last, path: destination },
    ] as const
    if (!from.entry) {
      errors.push(profile.mvError('ENOENT_SOURCE', ...described))
      continue
    }
    // "mv notes.md archive/" must fail when archive is not a folder.
    if (/[/\\]$/.test(last) && fs.get(destination)?.kind !== 'dir' && from.entry.kind === 'file') {
      errors.push(profile.mvError('ENOENT', ...described))
      continue
    }
    const moved = move(fs, context.cwd, from.path, destination, profile.id !== 'powershell')
    if (moved.ok) fs = moved.fs
    else errors.push(profile.mvError(moved.error, ...described))
  }
  return { fs, errors }
}

const clear: Command = () => ({ clear: true })

export function fileCommands(profile: ShellProfile): Map<string, Command> {
  const commands = new Map<string, Command>([
    ['pwd', pwd],
    ['cd', cd],
    ['ls', ls],
    ['cat', cat],
    ['echo', echo],
    ['mkdir', mkdir],
    ['rm', rm],
    ['mv', mv],
  ])
  for (const name of profile.clearCommands) commands.set(name, clear)
  if (profile.id === 'powershell') {
    commands.set('new-item', newItem).set('ni', newItem).set('add-content', addContent)
    commands.set('cd..', (context) => cd({ ...context, args: ['..'] }))
  } else commands.set('touch', touch)
  return commands
}

export const touchHint = (args: string[]) => strings.simulator.powershellTouch(args[0] ?? '<name>')
