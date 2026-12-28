// Set badges: a pin per set, earned when every level in the set is passed. It is worked out from the saved
// passes, so nothing new is saved and earlier finishers have it already. The pin is described once here, as
// shapes and token names, so the screen and the downloaded image draw the same thing.
import { pixelPaths, ART } from './components/PixelIcon'
import { inSet, levels, type SetId } from './levels'
import { record, type Progress } from './progress'

export const SET_IDS: readonly SetId[] = ['rookie', 'pro']

export const setComplete = (progress: Progress, set: SetId) => inSet(levels, set).every((level) => record(progress, level.id).passed)

export const earnedSets = (progress: Progress) => SET_IDS.filter((set) => setComplete(progress, set))

// Most first names are 5 to 7 letters (owner 2026-12-24: about 8 at most).
export const NAME_MAX = 8

/** A name for the image: letters and numbers of any language, spaces, hyphens, apostrophes and full stops. No emoji or symbols.
 *  It is only ever drawn as text, and lives in the open screen's memory alone. */
export function cleanName(raw: string): string {
  const kept = raw.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} \-'’.\u200C\u200D]/gu, '')
  // A joiner or accent with no letter before it is what a removed emoji leaves behind: it would be an invisible character.
  const tidy = kept.replace(/(?<![\p{L}\p{M}\p{N}])[\p{M}\u200C\u200D]+/gu, '').replace(/ {2,}/g, ' ').trimStart()
  // Counted as a reader counts letters, so a letter and its marks are never cut apart.
  return Array.from(new Intl.Segmenter().segment(tidy), (part) => part.segment).slice(0, NAME_MAX).join('')
}

/** One colour of the pin's cells. `fill` is a token name from tokens.css; `at` shifts the hard shadow. */
export type Shape = { d: string; fill: string; at?: number }

export type PinArt = { shapes: readonly Shape[]; name?: string }

/** The drawing's own box, in pixel cells: a 28 by 32 hexagon and its hard shadow. */
export const PIN_BOX = { width: 30, height: 34 }

const COLS = 28
const ROWS = 32
const SHADOW = 1.5

// The set's own level picture: the folder for Rookie, the key for Pro.
// Each set’s pin wears the picture of its first level.
const ICON = (set: SetId) => inSet(levels, set)[0].id
const NUMBER: Record<SetId, number> = { rookie: 1, pro: 2 }

// A point-top hexagon on the grid: two cells wider each row, then straight sides.
const inside = (x: number, y: number) => y >= 0 && y < ROWS && Math.abs(x + 0.5 - COLS / 2) < Math.min(COLS / 2, 2 + 2 * Math.min(y, ROWS - 1 - y))

// The name's letters, drawn finer than the picture so they stay light in the band. Only the set names' letters exist.
const LETTERS: Record<string, readonly string[]> = {
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
}
const NAME_TOP = 21.6
const DOT = 0.4

/** The name, centred, as one path of small squares. */
function lettering(label: string) {
  const letters = Array.from(label.toUpperCase(), (letter) => LETTERS[letter]).filter(Boolean)
  const width = letters.reduce((sum, rows) => sum + rows[0].length + 1, -1) * DOT
  let left = (COLS - width) / 2
  let d = ''
  for (const rows of letters) {
    rows.forEach((row, y) => Array.from(row).forEach((cell, x) => { if (cell === '#') d += `M${+(left + x * DOT).toFixed(2)} ${+(NAME_TOP + y * DOT).toFixed(2)}h${DOT}v${DOT}h-${DOT}z` }))
    left += (rows[0].length + 1) * DOT
  }
  return d
}

/** How many cells in from the edge, up to 4. */
function depth(x: number, y: number) {
  let d = 0
  while (d < 4 && [[d + 1, 0], [-d - 1, 0], [0, d + 1], [0, -d - 1]].every(([a, b]) => inside(x + a, y + b))) d++
  return d
}

// "#" ink, "r" the metal ring, "f" the face, "o" the picture's colour, "w" the shine.
function cells(set: SetId, named: boolean): string[] {
  const grid: string[][] = Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) => {
      if (!inside(x, y)) return '.'
      const d = depth(x, y)
      return d < 1 ? '#' : d < 3 ? 'r' : d < 4 ? '#' : 'f'
    }),
  )
  const top = named ? 6 : 10
  ART[ICON(set)].forEach((row, y) => Array.from(row).forEach((cell, x) => { if (cell !== '.') grid[top + y][8 + x] = cell }))
  if (named) for (let y = 20; y < 26; y++) grid[y] = grid[y].map((cell) => (cell === 'f' ? '#' : cell))
  for (const [x, y] of [[6, 10], [6, 11], [6, 12], [7, 9], [8, 8]]) if (grid[y][x] === 'f') grid[y][x] = 'w'
  return grid.map((row) => row.join(''))
}

/** Built pins, by set and label: the same pin is drawn on every render of the shelf, and it never changes. */
const built = new Map<string, PinArt>()

/** The pixel enamel pin. With a label it carries the set's name in a band; without one (small sizes) the picture is centred. */
export function pin(set: SetId, label?: string): PinArt {
  const key = `${set}|${label ?? ''}`
  const known = built.get(key)
  if (known) return known
  const art = buildPin(set, label)
  built.set(key, art)
  return art
}

function buildPin(set: SetId, label?: string): PinArt {
  const n = NUMBER[set]
  const inks: Record<string, string> = { '#': '--pin-ink', r: `--pin-${n}`, f: `--pin-${n}-lite`, o: `--pin-${n}-fill`, w: '--pin-shine' }
  const rows = cells(set, !!label)
  return {
    shapes: [
      ...pixelPaths(rows.map((row) => row.replace(/[^.]/g, '#'))).map(([, d]) => ({ d, fill: '--pin-ink', at: SHADOW })),
      ...pixelPaths(rows).map(([cell, d]) => ({ d, fill: inks[cell] })),
      ...(label ? [{ d: lettering(label), fill: '--pin-paper' }] : []),
    ],
    name: label,
  }
}
