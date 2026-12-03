// In-memory file system. A Map keyed by absolute path, so odd names such as "__proto__" are just names.
import type { Repo } from './git/model'

/** `repo` is set only on a ".git" folder made by the simulated git. */
export type Entry = { kind: 'dir'; repo?: Repo } | { kind: 'file'; content: string }
export type FileSystem = ReadonlyMap<string, Entry>
export type FsError = 'ENOENT' | 'EEXIST' | 'EISDIR' | 'ENOTDIR' | 'ENOTEMPTY' | 'EINVAL' | 'EBUSY'
export type FsResult = { ok: true; fs: FileSystem } | { ok: false; error: FsError }

export const HOME = '/Users/you'

const ok = (fs: FileSystem): FsResult => ({ ok: true, fs })
const fail = (error: FsError): FsResult => ({ ok: false, error })

export const parentOf = (path: string) => path.slice(0, path.lastIndexOf('/')) || '/'
export const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1)
export const joinPath = (dir: string, name: string) => (dir === '/' ? `/${name}` : `${dir}/${name}`)
const isInside = (path: string, dir: string) => path.startsWith(dir === '/' ? '/' : `${dir}/`)

/** Resolves ".", ".." and "~" against the current folder. */
export function resolvePath(cwd: string, input: string): string {
  let full = input
  if (full === '~' || full.startsWith('~/')) full = HOME + full.slice(1)
  else if (!full.startsWith('/')) full = `${cwd}/${full}`
  const parts: string[] = []
  for (const part of full.split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') parts.pop()
    else parts.push(part)
  }
  return `/${parts.join('/')}`
}

/** Looks up a path as typed: a trailing slash only matches a folder. */
export function lookup(fs: FileSystem, cwd: string, input: string): { path: string; entry?: Entry; error?: FsError } {
  if (input === '') return { path: cwd, error: 'ENOENT' }
  const path = resolvePath(cwd, input)
  const entry = fs.get(path)
  if (!entry) {
    for (let up = parentOf(path); up !== '/'; up = parentOf(up)) {
      if (fs.get(up)?.kind === 'file') return { path, error: 'ENOTDIR' }
    }
    return { path, error: 'ENOENT' }
  }
  if (entry.kind === 'file' && /\/\.?$/.test(input)) return { path, error: 'ENOTDIR' }
  return { path, entry }
}

export function list(fs: FileSystem, dir: string): string[] {
  const names: string[] = []
  for (const path of fs.keys()) {
    if (path !== '/' && parentOf(path) === dir) names.push(nameOf(path))
  }
  return names.sort((a, b) => a.localeCompare(b, 'en'))
}

/** Builds a starting tree. Keys are relative to the home folder; null means a folder. */
export function createFs(spec: Record<string, string | null> = {}): FileSystem {
  const fs = new Map<string, Entry>([
    ['/', { kind: 'dir' }],
    [parentOf(HOME), { kind: 'dir' }],
    [HOME, { kind: 'dir' }],
  ])
  for (const [relative, content] of Object.entries(spec)) {
    const path = resolvePath(HOME, relative)
    for (let up = parentOf(path); !fs.has(up); up = parentOf(up)) fs.set(up, { kind: 'dir' })
    fs.set(path, content === null ? { kind: 'dir' } : { kind: 'file', content })
  }
  return fs
}

function parentError(fs: FileSystem, path: string): FsError | undefined {
  const parent = fs.get(parentOf(path))
  if (!parent) return 'ENOENT'
  return parent.kind === 'file' ? 'ENOTDIR' : undefined
}

export function writeFile(fs: FileSystem, path: string, content: string): FsResult {
  if (fs.get(path)?.kind === 'dir') return fail('EISDIR')
  const error = parentError(fs, path)
  return error ? fail(error) : ok(new Map(fs).set(path, { kind: 'file', content }))
}

export function makeDir(fs: FileSystem, path: string, parents = false): FsResult {
  const existing = fs.get(path)
  if (existing) return parents && existing.kind === 'dir' ? ok(fs) : fail('EEXIST')
  let base = fs
  if (parents && !fs.has(parentOf(path))) {
    const made = makeDir(fs, parentOf(path), true)
    if (!made.ok) return made
    base = made.fs
  }
  const error = parentError(base, path)
  return error ? fail(error) : ok(new Map(base).set(path, { kind: 'dir' }))
}

/** The home folder, anything above it, and the folder you are standing in cannot be removed or moved. */
const isProtected = (path: string, cwd: string) => [HOME, cwd].some((keep) => path === keep || isInside(keep, path))

export function remove(fs: FileSystem, cwd: string, path: string, recursive: boolean): FsResult {
  const entry = fs.get(path)
  if (!entry) return fail('ENOENT')
  if (isProtected(path, cwd)) return fail('EBUSY')
  if (entry.kind === 'dir' && !recursive) return fail('EISDIR')
  const next = new Map(fs)
  for (const key of fs.keys()) if (key === path || isInside(key, path)) next.delete(key)
  return ok(next)
}

export function move(fs: FileSystem, cwd: string, from: string, to: string, overwrite = true): FsResult {
  const source = fs.get(from)
  if (!source) return fail('ENOENT')
  if (isProtected(from, cwd)) return fail('EBUSY')
  const target = fs.get(to)?.kind === 'dir' ? joinPath(to, nameOf(from)) : to
  if (target === from || isInside(target, from)) return fail('EINVAL')
  const error = parentError(fs, target)
  if (error) return fail(error)
  const existing = fs.get(target)
  if (existing) {
    if (!overwrite) return fail('EEXIST')
    if (existing.kind === 'dir') {
      if (source.kind !== 'dir') return fail('EISDIR')
      if (list(fs, target).length > 0) return fail('ENOTEMPTY')
    } else if (source.kind === 'dir') return fail('ENOTDIR')
  }
  const next = new Map(fs)
  for (const [key, entry] of fs) {
    if (key !== from && !isInside(key, from)) continue
    next.delete(key)
    next.set(target + key.slice(from.length), entry)
  }
  return ok(next)
}
