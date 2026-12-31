import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { RepoView } from '../stage'
import { strings } from '../strings'

type Repo = Extract<RepoView, { kind: 'repo' }>

/** How many commits stand below this one; the homepage draws them in that order. */
const order = (col: number) => ({ '--n': col }) as CSSProperties

// Drawing units inside the graph. Each commit is one row of text, so the picture and its labels stay level.
const ROW = 56
// A commit that "origin/…" or a tag points at is taller, so that label can sit on a second line on a phone.
const ROW_WITH_REMOTE = 76
const LANE = 26
const DOT = 8

/** History as a tree: newest at the top, one column per branch, shared commits drawn once. */
export function Graph({ view, focus = [], label }: { view: Repo; focus?: readonly string[]; label: string }) {
  const text = strings.visual
  const rows = [...view.commits].reverse()
  const columns = Math.max(1, ...view.commits.map((commit) => commit.row + 1))
  const x = (lane: number) => LANE / 2 + lane * LANE
  const least = rows.map((commit) => (view.remotes.some((remote) => remote.tip?.col === commit.col) || view.tags.some((tag) => tag.tip?.col === commit.col) ? ROW_WITH_REMOTE : ROW))
  // Where labels wrap onto more lines (a narrow phone), the row grows with them and the drawing follows.
  const list = useRef<HTMLOListElement>(null)
  const [measured, setMeasured] = useState<readonly number[]>([])
  useLayoutEffect(() => {
    const items = [...(list.current?.children ?? [])] as HTMLElement[]
    const measure = () => {
      const next = items.map((item) => item.offsetHeight)
      setMeasured((old) => (old.join() === next.join() ? old : next))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(measure)
    items.forEach((item) => watch.observe(item))
    return () => watch.disconnect()
  }, [view])
  const heights = least.map((own, at) => Math.max(own, measured[at] ?? 0))
  // Rows are newest first; a commit's column counts from the oldest.
  const middle = heights.map((own, at) => heights.slice(0, at).reduce((sum, each) => sum + each, 0) + own / 2)
  const y = (col: number) => middle[view.commits.length - 1 - col]
  const height = heights.reduce((sum, each) => sum + each, 0)
  const headTip = view.lanes.find((lane) => lane.head)?.tip?.col
  return (
    <div className="graph">
      <svg viewBox={`0 0 ${columns * LANE} ${height}`} width={columns * LANE} height={height} role="img" aria-label={label}>
        {view.edges.map(({ from, to, merge }) => {
          const a = { x: x(from.row), y: y(from.col) }
          const b = { x: x(to.row), y: y(to.col) }
          // A fork leaves its parent sideways, then runs straight up to the child. A merge runs up its own column and turns in at the merge commit.
          const d =
            a.x === b.x ? `M${a.x} ${a.y}V${b.y}`
            : merge ? `M${a.x} ${a.y}V${b.y + ROW / 2}C${a.x} ${b.y} ${a.x} ${b.y} ${b.x} ${b.y}`
            : `M${a.x} ${a.y}C${b.x} ${a.y} ${b.x} ${a.y} ${b.x} ${a.y - ROW / 2}V${b.y}`
          return <path key={`${from.col}-${to.col}`} d={d} pathLength={1} style={order(to.col)} />
        })}
        {view.commits.map((commit) => (
          <circle key={commit.id} className={commit.col === headTip ? 'is-head' : commit.incoming ? 'is-incoming' : undefined} cx={x(commit.row)} cy={y(commit.col)} r={DOT} style={order(commit.col)} />
        ))}
      </svg>
      <ol ref={list}>
        {rows.map((commit, at) => (
          <li key={commit.id} style={{ minBlockSize: least[at] }}>
            <p className="graph-subject">{commit.subject}</p>
            <p className="graph-refs">
              <code>{commit.id}</code>
              {view.lanes
                .filter((lane) => lane.tip?.col === commit.col)
                .map((lane) => {
                  const lit = focus.includes(`branch:${lane.branch}`)
                  return (
                    <span key={lane.branch} className={['ref', lane.head && 'is-head', lit && 'is-focus'].filter(Boolean).join(' ')}>
                      {lane.head ? text.headPill(lane.branch) : lane.branch}
                      {lit && <span className="sr-only"> {text.focused}</span>}
                    </span>
                  )
                })}
              {view.remotes
                .filter((remote) => remote.tip?.col === commit.col)
                .map((remote) => (
                  <span key={remote.name} className="ref is-remote">
                    {remote.name}
                  </span>
                ))}
              {view.tags
                .filter((tag) => tag.tip?.col === commit.col)
                .map((tag) => (
                  <span key={tag.name} className="ref is-tag">
                    {tag.name}
                  </span>
                ))}
            </p>
          </li>
        ))}
      </ol>
    </div>
  )
}
