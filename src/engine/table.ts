// Column-aligned tables for gh and glab, sized to the terminal like their real table printers.
// In a terminal gh pads each column and truncates long cells to fit the width; only piped output is tab-separated.
import type { Line } from './types'

const DEFAULT_COLUMNS = 80
const GAP = 2
const MIN = 12

let columns = DEFAULT_COLUMNS

/** The terminal reports how many characters fit across one row. */
export const setColumns = (count: number | undefined) => {
  columns = count && count > 0 ? Math.floor(count) : DEFAULT_COLUMNS
}

/** A phone held upright fits about 30 to 45 characters across; a computer's terminal starts well above this. */
const NARROW = 50
export const isNarrow = () => columns < NARROW

const cut = (text: string, width: number) => (text.length <= width ? text : `${text.slice(0, Math.max(width - 1, 0))}…`)

/**
 * Pads each column to its widest cell. Too wide for the terminal: the widest `shrink` columns lose their tails with `…`.
 * Columns not in `shrink` keep their full text (a link stays whole and wraps instead). The last column is not padded.
 * Cells are never cut below a readable length: if the row still cannot fit, nothing is cut and the terminal wraps it.
 */
export function table(rows: string[][], shrink: number[] = [], width = columns): Line[] {
  if (!rows.length) return []
  const count = Math.max(...rows.map((row) => row.length))
  const full = Array.from({ length: count }, (_, at) => Math.max(...rows.map((row) => (row[at] ?? '').length)))
  let sizes = [...full]
  const total = () => sizes.reduce((sum, size) => sum + size, 0) + GAP * (count - 1)
  while (total() > width) {
    const widest = shrink.filter((at) => sizes[at] > MIN).sort((a, b) => sizes[b] - sizes[a])[0]
    if (widest === undefined) break
    sizes[widest] -= 1
  }
  if (total() > width) sizes = full
  return rows.map((row): Line => [row.map((cell, at) => (at === row.length - 1 ? cell : cut(cell, sizes[at]).padEnd(sizes[at] + GAP))).join('')])
}
