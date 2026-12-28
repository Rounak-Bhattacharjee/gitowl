// A file with conflict markers, cut into plain text and the conflicts git left in it. Used by the editor sheet.

export type Plain = { kind: 'text'; text: string }
/** `ours` is after the `<<<<<<<` line (Current), `theirs` after `=======` (Incoming). Labels are what git wrote on the marker lines. */
export type Conflict = { kind: 'conflict'; ours: string; theirs: string; oursLabel: string; theirsLabel: string }
export type Segment = Plain | Conflict

const lines = (text: string) => (text === '' ? [] : text.split(/(?<=\n)/))
const bare = (line: string) => line.replace(/\r?\n$/, '')

/** Cuts a file at its conflict markers. A marker line without its partners stays plain text, so nothing is ever lost. */
export function parse(text: string): Segment[] {
  const all = lines(text)
  const out: Segment[] = []
  let plain = ''
  const flush = () => {
    if (plain) out.push({ kind: 'text', text: plain })
    plain = ''
  }
  for (let at = 0; at < all.length; at++) {
    const open = /^<{7}(?: (.*))?$/.exec(bare(all[at]))
    if (open) {
      const middle = all.findIndex((line, index) => index > at && /^={7}$/.test(bare(line)))
      const close = middle < 0 ? -1 : all.findIndex((line, index) => index > middle && /^>{7}(?: .*)?$/.test(bare(line)))
      // Another opening marker before the close means this one is not a real conflict.
      const inner = middle < 0 ? -1 : all.findIndex((line, index) => index > at && index < middle && /^<{7}(?: |$)/.test(bare(line)))
      if (middle > 0 && close > 0 && inner < 0) {
        flush()
        out.push({
          kind: 'conflict',
          ours: all.slice(at + 1, middle).join(''),
          theirs: all.slice(middle + 1, close).join(''),
          oursLabel: open[1] ?? '',
          theirsLabel: /^>{7} ?(.*)$/.exec(bare(all[close]))![1],
        })
        at = close
        continue
      }
    }
    plain += all[at]
  }
  flush()
  return out
}

export const conflictsIn = (segments: readonly Segment[]) => segments.filter((segment) => segment.kind === 'conflict').length

/** The file as text again. Parsing and joining gives back exactly what went in. */
export const join = (segments: readonly Segment[]): string =>
  segments.map((segment) => (segment.kind === 'text' ? segment.text : `<<<<<<< ${segment.oursLabel}\n${segment.ours}=======\n${segment.theirs}>>>>>>> ${segment.theirsLabel}\n`)).join('')

export type Choice = 'current' | 'incoming' | 'both'

/** The text a choice leaves in place of the conflict. */
export function chosen(conflict: Conflict, choice: Choice): string {
  const ended = (text: string) => (text && !text.endsWith('\n') ? `${text}\n` : text)
  if (choice === 'current') return conflict.ours
  if (choice === 'incoming') return conflict.theirs
  return ended(conflict.ours) + conflict.theirs
}

/** The file with each picked conflict settled. A conflict without a pick keeps its marker lines. */
export function settle(text: string, picks: readonly (Choice | undefined)[]): string {
  let seen = -1
  return join(parse(text).map((segment): Segment => {
    if (segment.kind !== 'conflict') return segment
    const pick = picks[++seen]
    return pick ? { kind: 'text', text: chosen(segment, pick) } : segment
  }))
}
