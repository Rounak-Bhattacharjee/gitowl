import type { CSSProperties } from 'react'
import { pixelPaths } from './PixelIcon'
import type { Rows } from '../pixelArt'

/** The picture grown by one dot all round, holes closed: the white edge of a cut-out piece. */
export function cutEdge(rows: Rows): string[] {
  const w = rows[0].length + 2
  const h = rows.length + 2
  const filled = (x: number, y: number) => (rows[y - 1]?.[x - 1] ?? '.') !== '.'
  const grown = (x: number, y: number) => [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => filled(x + dx, y + dy)))
  // Walk in from the border: whatever can be reached without crossing the shape is outside.
  const outside = new Set<number>()
  const todo: [number, number][] = []
  for (let x = 0; x < w; x++) todo.push([x, 0], [x, h - 1])
  for (let y = 0; y < h; y++) todo.push([0, y], [w - 1, y])
  while (todo.length) {
    const [x, y] = todo.pop()!
    const key = y * w + x
    if (x < 0 || y < 0 || x >= w || y >= h || outside.has(key) || grown(x, y)) continue
    outside.add(key)
    todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1])
  }
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (outside.has(y * w + x) ? '.' : 'e')).join(''))
}

const solid = (rows: Rows) => pixelPaths(rows.map((row) => row.replace(/[^.]/g, '#')))[0][1]

type Drawing = { edge: string; shape: string; cells: [string, string][] }
const drawn = new Map<Rows, Drawing>()
/** The paths of a picture, worked out once: the same few pictures appear many times on the page. */
export function drawing(rows: Rows): Drawing {
  let found = drawn.get(rows)
  if (!found) {
    found = { edge: solid(cutEdge(rows)), shape: solid(rows), cells: pixelPaths(rows) }
    drawn.set(rows, found)
  }
  return found
}

/** A picture's face: white edge, then ink under all colours so no light seams show between dots, then the colours. */
export function Face({ rows }: { rows: Rows }) {
  const { edge, shape, cells } = drawing(rows)
  return (
    <>
      <path d={edge} className="pa-edge" />
      <g transform="translate(1 1)">
        <path d={shape} className="pa-ink" />
        {cells.filter(([cell]) => cell !== '#').map(([cell, d]) => <path key={cell} d={d} className={`pa-${cell}`} />)}
      </g>
    </>
  )
}

const STEP = { x: 0.36, y: 0.24 }

/** One thick cut-out piece, drawn flat in a single picture. For the small places: the band, the set picker. */
export function Piece({ rows, className, deep = 8 }: { rows: Rows; className: string; /** how many thin layers make the side */ deep?: number }) {
  const { edge } = drawing(rows)
  const width = rows[0].length + 2 + Math.ceil(deep * STEP.x)
  const height = rows.length + 2 + Math.ceil(deep * STEP.y)
  return (
    <svg className={`piece ${className}`} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
      {Array.from({ length: deep }, (_, at) => deep - at).map((layer) => (
        <path key={layer} d={edge} transform={`translate(${layer * STEP.x} ${layer * STEP.y})`} className="pa-side" />
      ))}
      <Face rows={rows} />
    </svg>
  )
}

// Six layers are enough: at this angle they stand less than a pixel apart.
const LAYERS = [6, 5, 4, 3, 2, 1].map((layer) => layer / 6)

/** One thick piece that really stands in space, so it can turn under the mouse. For the bigger places: small cards, level cards. */
export function ThickPiece({ rows, className }: { rows: Rows; className: string }) {
  const { edge } = drawing(rows)
  const view = `0 0 ${rows[0].length + 2} ${rows.length + 2}`
  return (
    <span className={`thick ${className}`} aria-hidden="true">
      <span className="thick-piece">
        {LAYERS.map((depth) => (
          <svg key={depth} viewBox={view} className="thick-side" style={{ '--z': depth } as CSSProperties} focusable="false">
            <path d={edge} className="pa-side" />
          </svg>
        ))}
        <svg viewBox={view} focusable="false">
          <Face rows={rows} />
        </svg>
      </span>
    </span>
  )
}
