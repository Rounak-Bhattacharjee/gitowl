import { useState } from 'react'
import { commits } from '../l6'
import { strings } from '../strings'

const FIRST_X = 40
const STEP_X = 120
const LINE_Y = 52

function Graph() {
  const x = (index: number) => FIRST_X + index * STEP_X
  const last = x(commits.length - 1)
  return (
    <svg className="graph" viewBox="0 0 320 104" role="img" aria-label={strings.l6.graphLabel}>
      <path d={`M${FIRST_X} ${LINE_Y}H${last}`} />
      {commits.map((hash, index) => (
        <g key={hash}>
          <circle cx={x(index)} cy={LINE_Y} r={10} />
          <text x={x(index)} y={LINE_Y + 36} textAnchor="middle">
            {hash}
          </text>
        </g>
      ))}
      <text x={last + 36} y={LINE_Y - 28} textAnchor="end">
        HEAD -&gt; main
      </text>
    </svg>
  )
}

export function RepoPanel({ hidden, onToggleHidden }: { hidden: boolean; onToggleHidden: () => void }) {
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
          <strong>{text.short}</strong> {strings.l6.repoSummary}
        </span>
        <span className="toggle-word">{sheetOpen ? text.close : text.open}</span>
      </button>
      <div id="repo-body" className="repo-body">
        <Graph />
        <section>
          <h3>{text.working}</h3>
          <p>{text.clean}</p>
        </section>
        <section>
          <h3>{text.staging}</h3>
          <p>{text.empty}</p>
        </section>
        <section>
          <h3>{text.changed}</h3>
          <p>{text.nothingChanged}</p>
        </section>
      </div>
    </aside>
  )
}
