// A line-level three-way merge, as git does it: changes on different lines combine; changes that touch
// the same lines (or lines right next to each other) become a conflict with marker lines.

/** The lines of a file, each keeping its line ending. */
const split = (text: string): string[] => (text === '' ? [] : text.split(/(?<=\n)/))

/** `base[start, end)` is replaced by `lines`. */
type Hunk = { start: number; end: number; lines: string[] }

/** What changed between `base` and `other`, as the smallest list of replaced ranges. */
function hunks(base: string[], other: string[]): Hunk[] {
  const n = base.length
  const m = other.length
  // dp[i][j]: the longest run of lines base[i..] and other[j..] share, in order.
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) dp[i][j] = base[i] === other[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  }
  const found: Hunk[] = []
  let open: Hunk | undefined
  let i = 0
  let j = 0
  while (i < n || j < m) {
    if (i < n && j < m && base[i] === other[j]) {
      if (open) found.push({ ...open, end: i })
      open = undefined
      i++
      j++
      continue
    }
    open ??= { start: i, end: i, lines: [] }
    if (j < m && (i === n || dp[i][j + 1] >= dp[i + 1][j])) open.lines.push(other[j++])
    else i++
  }
  if (open) found.push({ ...open, end: i })
  return found
}

/** `base[start, end)` with this side's hunks applied. */
function applied(base: string[], start: number, end: number, side: Hunk[]): string[] {
  const out: string[] = []
  let at = start
  for (const hunk of side) {
    out.push(...base.slice(at, hunk.start), ...hunk.lines)
    at = hunk.end
  }
  out.push(...base.slice(at, end))
  return out
}

const sameLines = (a: string[], b: string[]) => a.length === b.length && a.every((line, index) => line === b[index])
const ended = (lines: string[]) => (lines.length && !lines[lines.length - 1].endsWith('\n') ? [...lines.slice(0, -1), `${lines[lines.length - 1]}\n`] : lines)

export type Merged = { text: string; conflicts: number }

/**
 * Merges `ours` and `theirs`, which both started from `base`. Each conflict is written between marker lines:
 * your side after `<<<<<<< oursLabel`, theirs after `=======`, closed by `>>>>>>> theirsLabel`.
 */
export function merge3(base: string, ours: string, theirs: string, oursLabel: string, theirsLabel: string): Merged {
  const [b, o, t] = [split(base), split(ours), split(theirs)]
  const mine = hunks(b, o).map((hunk) => ({ ...hunk, side: 'ours' as const }))
  const yours = hunks(b, t).map((hunk) => ({ ...hunk, side: 'theirs' as const }))
  const all = [...mine, ...yours].sort((x, y) => x.start - y.start || x.end - y.end)

  const out: string[] = []
  let conflicts = 0
  let at = 0
  for (let next = 0; next < all.length; ) {
    // Changes that overlap or touch belong together: git cannot tell which side should win.
    const group = [all[next++]]
    const start = group[0].start
    let end = group[0].end
    while (next < all.length && all[next].start <= end) {
      end = Math.max(end, all[next].end)
      group.push(all[next++])
    }
    out.push(...b.slice(at, start))
    at = end
    const mineHere = group.filter((hunk) => hunk.side === 'ours')
    const theirsHere = group.filter((hunk) => hunk.side === 'theirs')
    const ourText = applied(b, start, end, mineHere)
    const theirText = applied(b, start, end, theirsHere)
    if (!theirsHere.length || sameLines(ourText, theirText)) out.push(...ourText)
    else if (!mineHere.length) out.push(...theirText)
    else {
      // Like git, lines both sides agree on at the edges stay outside the markers.
      let head = 0
      while (head < ourText.length && head < theirText.length && ourText[head] === theirText[head]) head++
      let tail = 0
      while (tail < ourText.length - head && tail < theirText.length - head && ourText[ourText.length - 1 - tail] === theirText[theirText.length - 1 - tail]) tail++
      conflicts++
      out.push(
        ...ourText.slice(0, head),
        `<<<<<<< ${oursLabel}\n`,
        ...ended(ourText.slice(head, ourText.length - tail)),
        '=======\n',
        ...ended(theirText.slice(head, theirText.length - tail)),
        `>>>>>>> ${theirsLabel}\n`,
        ...ourText.slice(ourText.length - tail),
      )
    }
  }
  out.push(...b.slice(at))
  return { text: out.join(''), conflicts }
}

/** Lines that are only a conflict marker: seven of `<`, `=` or `>` at the start. */
export const MARKER = /^(<{7}|={7}|>{7})(?: |$)/m
export const hasMarkers = (text: string) => MARKER.test(text)
