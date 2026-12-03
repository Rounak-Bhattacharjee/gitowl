import { useState } from 'react'
import type { RepoView } from '../stage'
import { strings } from '../strings'

const STEP_X = 44
const ROW_Y = 36
const PAD = 18
const CHAR = 8.5
const DOT = 8

type Repo = Extract<RepoView, { kind: 'repo' }>

/** One row per branch, one column per commit, oldest on the left. A shared commit sits in the same column on every row. */
function Graph({ view, label }: { view: Repo; label: string }) {
  const names = view.rows.map((row) => (row.head ? `HEAD -> ${row.branch}` : row.branch))
  const labelWidth = Math.max(...names.map((name) => name.length)) * CHAR + PAD
  const width = labelWidth + Math.max(1, view.commits.length) * STEP_X
  const height = view.rows.length * ROW_Y + PAD
  const x = (column: number) => labelWidth + column * STEP_X + DOT * 2
  return (
    <svg className="graph" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label}>
      {view.rows.map((row, index) => {
        const y = PAD + index * ROW_Y
        const first = row.columns[0]
        const last = row.columns[row.columns.length - 1]
        return (
          <g key={row.branch} className={row.head ? 'is-head' : undefined}>
            <text x={labelWidth - PAD / 2} y={y} textAnchor="end" dominantBaseline="middle">
              {names[index]}
            </text>
            {row.columns.length > 1 && <path d={`M${x(first)} ${y}H${x(last)}`} />}
            {row.columns.map((column) => (
              <circle key={column} cx={x(column)} cy={y} r={DOT} />
            ))}
          </g>
        )
      })}
    </svg>
  )
}

function List({ items, empty }: { items: readonly string[]; empty: string }) {
  if (!items.length) return <p>{empty}</p>
  return (
    <ul className="repo-list">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

type Props = { view: RepoView; summary: string; changed: readonly string[]; started: boolean; hidden: boolean; onToggleHidden: () => void }

export function RepoPanel({ view, summary, changed, started, hidden, onToggleHidden }: Props) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const text = strings.repo
  const classes = ['repo', hidden && 'is-hidden', sheetOpen && 'is-open'].filter(Boolean).join(' ')

  return (
    <aside
      className={classes}
      aria-labelledby="repo-heading"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setSheetOpen(false)
      }}
      // Close the phone sheet when focus moves elsewhere, so it never covers the focused control.
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setSheetOpen(false)
      }}
    >
      <div className="repo-head">
        <h2 id="repo-heading">{text.heading}</h2>
        <button type="button" className="text-button repo-hide" aria-expanded={!hidden} aria-controls="repo-body" onClick={onToggleHidden}>
          {hidden ? text.show : text.hide}
        </button>
      </div>
      <button type="button" className="sheet-toggle" aria-expanded={sheetOpen} aria-controls="repo-body" onClick={() => setSheetOpen(!sheetOpen)}>
        <span>
          <strong>{text.short}</strong> {summary}
        </span>
        <span className="toggle-word">{sheetOpen ? text.close : text.open}</span>
      </button>
      <div id="repo-body" className="repo-body">
        {view.kind === 'folder' ? (
          <section>
            <h3>{text.folder}</h3>
            <p className="repo-path">{view.path}</p>
            <List items={view.entries} empty={text.emptyFolder} />
          </section>
        ) : (
          <>
            <p className="repo-path">{view.path}</p>
            {view.commits.length > 0 && <Graph view={view} label={summary} />}
            <section>
              <h3>{text.commits}</h3>
              <List items={[...view.commits].reverse().map((commit) => `${commit.id} ${commit.subject}`)} empty={text.noCommits} />
            </section>
            <section>
              <h3>{text.working}</h3>
              <List items={view.working} empty={text.clean} />
            </section>
            <section>
              <h3>{text.staging}</h3>
              <List items={view.staged} empty={text.empty} />
            </section>
          </>
        )}
        <section>
          <h3>{text.changed}</h3>
          <List items={changed} empty={started ? text.noChange : text.nothingChanged} />
        </section>
      </div>
    </aside>
  )
}
