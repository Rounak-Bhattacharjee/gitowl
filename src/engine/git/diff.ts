// Compares trees and files, and prints the results the way git does.
import type { Line } from '../types'
import { blobId, type Tree } from './model'

export type Change = { kind: 'new' | 'modified' | 'deleted' | 'renamed'; path: string; from?: string }

export const paths = (...trees: Tree[]) => [...new Set(trees.flatMap((tree) => [...tree.keys()]))].sort()

export const sameTree = (a: Tree, b: Tree) => paths(a, b).every((path) => a.get(path) === b.get(path))

/** A deleted file and a new file with identical content count as a rename. */
export function changes(before: Tree, after: Tree): Change[] {
  const found: Change[] = []
  for (const path of paths(before, after)) {
    if (!before.has(path)) found.push({ kind: 'new', path })
    else if (!after.has(path)) found.push({ kind: 'deleted', path })
    else if (before.get(path) !== after.get(path)) found.push({ kind: 'modified', path })
  }
  for (const added of found.filter((change) => change.kind === 'new')) {
    const index = found.findIndex((change) => change.kind === 'deleted' && before.get(change.path) === after.get(added.path))
    if (index < 0) continue
    added.kind = 'renamed'
    added.from = found[index].path
    found.splice(index, 1)
  }
  return found
}

type Edit = { kind: ' ' | '-' | '+'; text: string }

/** Lines keep their newline, so a missing final newline counts as a difference. */
const split = (content = '') => content.match(/[^\n]*\n|[^\n]+$/g) ?? []

/** Longest common subsequence. The files in this game are a few lines long. */
function edits(before: string[], after: string[]): Edit[] {
  const length = Array.from({ length: before.length + 1 }, () => new Array<number>(after.length + 1).fill(0))
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      length[i][j] = before[i] === after[j] ? length[i + 1][j + 1] + 1 : Math.max(length[i + 1][j], length[i][j + 1])
    }
  }
  const result: Edit[] = []
  let i = 0
  let j = 0
  while (i < before.length || j < after.length) {
    if (before[i] === after[j]) {
      result.push({ kind: ' ', text: before[i++] })
      j++
    } else if (i < before.length && (j >= after.length || length[i + 1][j] >= length[i][j + 1])) result.push({ kind: '-', text: before[i++] })
    else result.push({ kind: '+', text: after[j++] })
  }
  return result
}

function counts(before: Tree, after: Tree, change: Change) {
  const all = edits(split(before.get(change.from ?? change.path)), split(after.get(change.path)))
  return { added: all.filter((edit) => edit.kind === '+').length, removed: all.filter((edit) => edit.kind === '-').length }
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** The summary under "git commit" and "git merge". `table` adds the per-file bars that merge prints. */
export function summary(before: Tree, after: Tree, table = false): Line[] {
  const list = changes(before, after)
  const name = (change: Change) => (change.from ? `${change.from} => ${change.path}` : change.path)
  const width = Math.max(0, ...list.map((change) => name(change).length))
  let added = 0
  let removed = 0
  const rows: Line[] = []
  for (const change of list) {
    const count = counts(before, after, change)
    added += count.added
    removed += count.removed
    rows.push([` ${name(change).padEnd(width)} | ${count.added + count.removed} `, ['staged', '+'.repeat(Math.min(count.added, 40))], ['unstaged', '-'.repeat(Math.min(count.removed, 40))]])
  }
  const totals = [`${plural(list.length, 'file')} changed`]
  if (added || !removed) totals.push(`${plural(added, 'insertion')}(+)`)
  if (removed || !added) totals.push(`${plural(removed, 'deletion')}(-)`)
  const modes = list.flatMap((change): Line[] => {
    if (change.kind === 'new') return [[` create mode 100644 ${change.path}`]]
    if (change.kind === 'deleted') return [[` delete mode 100644 ${change.path}`]]
    if (change.kind === 'renamed') return [[` rename ${name(change)} (100%)`]]
    return []
  })
  return [...(table ? rows : []), [` ${totals.join(', ')}`], ...modes]
}

const CONTEXT = 3

function hunks(before: string | undefined, after: string | undefined): Line[] {
  const all = edits(split(before), split(after))
  const changed = all.flatMap((edit, index) => (edit.kind === ' ' ? [] : [index]))
  const ranges: [number, number][] = []
  for (const index of changed) {
    const from = Math.max(0, index - CONTEXT)
    const to = Math.min(all.length, index + CONTEXT + 1)
    const last = ranges.at(-1)
    if (last && from <= last[1]) last[1] = to
    else ranges.push([from, to])
  }
  return ranges.flatMap(([from, to]) => {
    const body = all.slice(from, to)
    const side = (skip: '+' | '-') => {
      const earlier = all.slice(0, from).filter((edit) => edit.kind !== skip).length
      const size = body.filter((edit) => edit.kind !== skip).length
      const start = size ? earlier + 1 : earlier
      return size === 1 ? `${start}` : `${start},${size}`
    }
    const lines: Line[] = [[['head', `@@ -${side('+')} +${side('-')} @@`]]]
    for (const { kind, text } of body) {
      const shown = kind + text.replace(/\n$/, '')
      lines.push(kind === ' ' ? [shown] : [[kind === '+' ? 'staged' : 'unstaged', shown]])
      if (!text.endsWith('\n')) lines.push(['\\ No newline at end of file'])
    }
    return lines
  })
}

/** "git diff" output for every file that differs. */
export function patch(before: Tree, after: Tree): Line[] {
  return changes(before, after).flatMap((change) => {
    const oldPath = change.from ?? change.path
    const old = before.get(oldPath)
    const next = after.get(change.path)
    const lines: Line[] = [[`diff --git a/${oldPath} b/${change.path}`]]
    if (change.kind === 'renamed') return [...lines, ['similarity index 100%'], [`rename from ${oldPath}`], [`rename to ${change.path}`]] as Line[]
    if (change.kind === 'new') lines.push(['new file mode 100644'])
    if (change.kind === 'deleted') lines.push(['deleted file mode 100644'])
    lines.push([`index ${blobId(old)}..${blobId(next)}${change.kind === 'modified' ? ' 100644' : ''}`])
    const body = hunks(old, next)
    if (!body.length) return lines
    return [...lines, [`--- ${old === undefined ? '/dev/null' : `a/${oldPath}`}`], [`+++ ${next === undefined ? '/dev/null' : `b/${change.path}`}`], ...body]
  })
}
