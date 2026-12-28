// The ASCII picture drawn by git log --graph: one column per line of history still to be shown.
import type { Commit } from './model'

/**
 * What goes to the left of one commit. `commit` is its own row; `merge` is the row of leaning edges a merge adds right under it
 * (empty for other commits); `padding` fills the left of its other lines; `after` are the edge rows that fold columns together.
 */
export type GraphRow = { commit: string; merge: string; padding: string; after: string[] }

const pad = (text: string, width: number) => text.padEnd(width, ' ')

/** `commits` run newest first, so every commit comes before its parents. */
export function graph(commits: readonly Commit[]): GraphRow[] {
  const rows: GraphRow[] = []
  let columns: string[] = []
  for (const commit of commits) {
    const old = columns.includes(commit.id) ? columns : [...columns, commit.id]
    const at = old.indexOf(commit.id)
    // The commit's own column now waits for its parents; the other columns carry on.
    const next = old.flatMap((id, index) => (index === at ? commit.parents : [id]))
    const width = 2 * Math.max(old.length, next.length)
    const merges = commit.parents.length > 1

    const row: GraphRow = {
      commit: pad(old.map((_, index) => `${index === at ? '*' : '|'} `).join(''), width),
      // Left of the commit the columns run straight down; right of it they lean away to make room for the new ones.
      merge: merges ? pad(`${'| '.repeat(at)}|${'\\'.repeat(commit.parents.length - 1)}${' \\'.repeat(old.length - at - 1)}`, width) : '',
      padding: pad(next.map(() => '| ').join(''), width),
      after: [],
    }
    if (merges) row.after.push(row.merge)

    // Columns waiting for the same commit fold into the first of them, one step left per row.
    // Folding is only drawn when it crosses no other line; otherwise the columns stay side by side.
    const first = (id: string) => next.indexOf(id)
    const crossing = next.some((id, index) => first(id) < index && next.slice(first(id) + 1, index).some((between) => between !== id))
    const folded = (index: number) => next.slice(0, index).filter((id, before) => first(id) !== before).length
    let layout = next.map((id, index) => ({ id, to: crossing ? index : first(id) - folded(first(id)) }))
    while (layout.some((slot, index) => slot.to < index)) {
      const chars = new Array<string>(2 * layout.length).fill(' ')
      layout.forEach((slot, index) => {
        if (slot.to < index) chars[2 * index - 1] = '/'
        else chars[2 * index] = '|'
      })
      row.after.push(pad(chars.join('').trimEnd(), 2 * layout.length))
      const stepped: typeof layout = []
      layout.forEach((slot, index) => {
        if (slot.to < index && stepped.length && stepped[stepped.length - 1].id === slot.id) return
        stepped.push(slot)
      })
      layout = stepped
    }
    columns = layout.map((slot) => slot.id)
    rows.push(row)
  }
  return rows
}
