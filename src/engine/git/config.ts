// git config: values live in the repository (local) or in the world (global). Only a few settings change what git does.
import { strings } from '../../strings'
import type { CommandResult } from '../commands'
import type { Line } from '../types'
import { error, options, print, type GitContext } from './context'
import { saveRepo, type Found, type GitWorld, type Repo } from './model'

type Values = ReadonlyMap<string, string>

/** Section and name are not case sensitive in git; the part between them is. */
function normalize(key: string): string | undefined {
  const first = key.indexOf('.')
  const last = key.lastIndexOf('.')
  if (first < 0) return undefined
  return `${key.slice(0, first).toLowerCase()}${key.slice(first, last)}${key.slice(last).toLowerCase()}`
}

/** Local settings win over global ones, as in git. */
export const configValue = (world: GitWorld, repo: Repo | undefined, key: string): string | undefined =>
  repo?.config?.get(key) ?? world.globalConfig?.get(key)

const KEY_PROBLEM = (key: string) => (key.includes('.') ? `error: invalid key: ${key}` : `error: key does not contain a section: ${key}`)

const listing = (values: Values | undefined): Line[] => [...(values ?? [])].map(([key, value]): Line => [`${key}=${value}`])

const WORDS: Record<string, string> = { get: '--get', unset: '--unset', list: '--list', set: '' }

/** `found` is missing outside a repository, where only --global works. */
export function configCommand(context: GitContext, found?: Found): CommandResult {
  // Git 2.46 added "git config get", "set", "unset" and "list" next to the older options.
  let args = context.args
  let verb: string | undefined
  if (args[0] !== undefined && Object.hasOwn(WORDS, args[0])) {
    verb = args[0]
    args = args.slice(1)
  }
  const { flags, operands, failure } = options(
    { ...context, args },
    { '--global': 'global', '--local': 'local', '--get': 'get', '--unset': 'unset', '--list': 'list', '-l': 'list' },
  )
  if (failure) return failure
  if (verb === 'get') flags.add('get')
  if (verb === 'unset') flags.add('unset')
  if (verb === 'list') flags.add('list')

  const world = context.git
  const global = flags.has('global')
  const needsRepo = () => (found || global ? undefined : error('fatal: not in a git directory'))
  const scope: Values | undefined = global ? world.globalConfig : found?.repo.config
  const store = (values: Values): CommandResult =>
    global ? { git: { ...world, globalConfig: values } } : { fs: saveRepo(context.fs, found!.root, { ...found!.repo, config: values }) }

  if (flags.has('list')) {
    if (operands.length) return error(strings.simulator.gitOptions('config'))
    if (global || flags.has('local')) return needsRepo() ?? { out: listing(flags.has('local') ? found!.repo.config : scope) }
    return { out: [...listing(world.globalConfig), ...listing(found?.repo.config)] }
  }

  const reading = flags.has('get') || (operands.length === 1 && !flags.has('unset'))
  if (!operands.length) return error(strings.simulator.gitOptions('config'))
  const typed = operands[0]
  const key = normalize(typed)
  if (key === undefined) return error(KEY_PROBLEM(typed))

  if (flags.has('unset')) {
    if (operands.length > 1) return error(strings.simulator.gitOptions('config'))
    const refused = needsRepo()
    if (refused) return refused
    if (!scope?.has(key)) return {}
    const next = new Map(scope)
    next.delete(key)
    return store(next)
  }
  if (reading) {
    if (operands.length > 1) return error(strings.simulator.gitOptions('config'))
    const value = global ? world.globalConfig?.get(key) : flags.has('local') ? found?.repo.config?.get(key) : configValue(world, found?.repo, key)
    return value === undefined ? {} : print(value)
  }
  if (operands.length > 2) return error(strings.simulator.gitOptions('config'))
  const refused = needsRepo()
  if (refused) return refused
  return store(new Map(scope ?? []).set(key, operands[1]))
}
