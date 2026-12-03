import { useState, type ReactNode } from 'react'
import type { ConceptId, Hint } from '../levels'
import type { FileChip, Point, RepoView, TreeNode } from '../stage'
import { strings } from '../strings'
import { ConceptCard } from './ConceptCard'
import { HintPanel } from './HintPanel'

type Repo = Extract<RepoView, { kind: 'repo' }>

function FolderIcon({ dir }: { dir: boolean }) {
  return (
    <svg className="node-icon" viewBox="0 0 16 16" aria-hidden="true">
      {dir ? <path d="M1.5 4.5h5l1.5 1.5h6.5v7.5h-13z" /> : <path d="M3.5 1.5h6l3 3v10h-9zM9.5 1.5v3h3" />}
    </svg>
  )
}

/** Folders on the way to where you stand are open; the rest stay closed, so the map points without telling. */
function FolderMap({ node, focus, fresh }: { node: TreeNode; focus?: string; fresh: ReadonlySet<string> }) {
  const text = strings.visual
  const classes = ['node', node.here && 'is-here', focus === node.path && 'is-focus', fresh.has(node.path) && 'is-fresh'].filter(Boolean).join(' ')
  return (
    <li>
      <span className={classes}>
        <FolderIcon dir={node.dir} />
        <span className="node-name">{node.dir && !node.open ? `${node.name}/` : node.name}</span>
        {node.here && <span className="tag">{text.here}</span>}
        {fresh.has(node.path) && <span className="tag tag-fresh">{text.fresh}</span>}
        {focus === node.path && <span className="sr-only">{text.focused}</span>}
      </span>
      {node.children.length > 0 && (
        <ul>
          {node.children.map((child) => (
            <FolderMap key={child.path} node={child} focus={focus} fresh={fresh} />
          ))}
        </ul>
      )}
    </li>
  )
}

function Chips({ files, fresh, empty }: { files: readonly FileChip[]; fresh: (path: string) => boolean; empty: string }) {
  if (!files.length) return <p className="zone-empty">{empty}</p>
  return (
    <ul className="file-chips">
      {files.map((file) => (
        <li key={file.path} className={`file-chip kind-${file.kind}${fresh(file.path) ? ' is-fresh' : ''}`}>
          <span className="file-name">{file.path}</span>
          <span className="file-kind">{strings.repo.kinds[file.kind]}</span>
        </li>
      ))}
    </ul>
  )
}

function Zone({ id, title, focus, children }: { id: string; title: string; focus?: string; children: ReactNode }) {
  const lit = focus === `zone:${id}`
  return (
    <section className={`zone zone-${id}${lit ? ' is-focus' : ''}`} aria-labelledby={`zone-${id}`}>
      <h3 id={`zone-${id}`}>
        {title}
        {lit && <span className="sr-only"> {strings.visual.focused}</span>}
      </h3>
      {children}
    </section>
  )
}

/** Moves a file from one zone to the next: the command that does it, on the arrow between them. */
function Step({ command }: { command: string }) {
  return (
    <p className="zone-step" aria-hidden="true">
      <svg viewBox="0 0 16 16">
        <path d="M8 2v11M3.5 8.5L8 13l4.5-4.5" />
      </svg>
      <code>{command}</code>
    </p>
  )
}

const STEP_X = 40
const ROW_Y = 34
const PAD = 16
const CHAR = 8.5
const DOT = 7

/** History: one row per branch, oldest commit on the left. Shared commits are drawn once; a new branch forks off its parent. */
function Graph({ view, focus, label }: { view: Repo; focus?: string; label: string }) {
  const names = view.lanes.map((lane) => (lane.head ? `HEAD -> ${lane.branch}` : lane.branch))
  const labelWidth = Math.max(...names.map((name) => name.length)) * CHAR + PAD
  const width = labelWidth + view.commits.length * STEP_X + PAD
  const height = view.lanes.length * ROW_Y + PAD
  const at = ({ col, row }: Point) => ({ x: labelWidth + col * STEP_X + DOT * 2, y: PAD + row * ROW_Y })
  const tips = new Set(view.lanes.filter((lane) => lane.head && lane.tip).map((lane) => `${lane.tip!.col}:${lane.tip!.row}`))
  return (
    <svg className="graph" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label}>
      {view.edges.map(({ from, to }) => {
        const a = at(from)
        const b = at(to)
        const d = a.y === b.y ? `M${a.x} ${a.y}H${b.x}` : `M${a.x} ${a.y}C${a.x + STEP_X / 2} ${a.y} ${b.x - STEP_X / 2} ${b.y} ${b.x} ${b.y}`
        return <path key={`${from.col}-${to.col}`} d={d} />
      })}
      {view.lanes.map((lane, index) => {
        const y = PAD + lane.row * ROW_Y
        const lit = focus === `branch:${lane.branch}`
        // A branch with no commits of its own points at a commit on another row.
        const stub = lane.tip && lane.tip.row !== lane.row ? at(lane.tip) : undefined
        return (
          <g key={lane.branch} className={[lane.head && 'is-head', lit && 'is-focus'].filter(Boolean).join(' ') || undefined}>
            {lit && <rect className="lane-focus" x={PAD / 4} y={y - ROW_Y / 2 + 2} width={labelWidth - PAD / 2} height={ROW_Y - 4} rx={DOT} />}
            <text x={labelWidth - PAD / 2} y={y} textAnchor="end" dominantBaseline="middle">
              {names[index]}
            </text>
            {stub && <path className="stub" d={`M${stub.x} ${stub.y}V${y}`} />}
            {stub && <circle className="stub-end" cx={stub.x} cy={y} r={DOT / 2} />}
          </g>
        )
      })}
      {view.commits.map((commit) => {
        const { x, y } = at(commit)
        return <circle key={commit.id} className={tips.has(`${commit.col}:${commit.row}`) ? 'is-head' : undefined} cx={x} cy={y} r={DOT} />
      })}
    </svg>
  )
}

function GitView({ view, focus, fresh, summary }: { view: Repo; focus?: string; fresh: ReadonlySet<string>; summary: string }) {
  const text = strings.visual
  const isFresh = (path: string) => fresh.has(`${view.root}/${path}`)
  return (
    <div className="git-view">
      <p className="visual-path">{view.path}</p>
      <Zone id="working" title={text.working} focus={focus}>
        <Chips files={view.working} fresh={isFresh} empty={text.emptyFolder} />
      </Zone>
      <Step command="git add" />
      <Zone id="staging" title={text.staging} focus={focus}>
        <Chips files={view.staged} fresh={() => false} empty={strings.repo.empty} />
      </Zone>
      <Step command="git commit" />
      <Zone id="commits" title={text.commits} focus={focus}>
        {view.commits.length ? (
          <>
            <Graph view={view} focus={focus} label={summary} />
            <ol className="commit-list">
              {[...view.commits].reverse().map((commit) => (
                <li key={commit.id}>
                  <code>{commit.id}</code> {commit.subject}
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="zone-empty">{strings.repo.noCommits}</p>
        )}
      </Zone>
    </div>
  )
}

type Props = {
  view: RepoView
  summary: string
  changed: readonly string[]
  started: boolean
  fresh: readonly string[]
  focus?: string
  hints: readonly Hint[]
  nudge?: string
  hintsShown: number
  /** Set while the level's concept card is open. */
  concept?: ConceptId
  onCloseConcept: () => void
  hintOpen: boolean
  onHint: () => void
  onCloseHint: () => void
}

/** A live picture of the files and the repository, beside the terminal. Hints appear here and light up the part that matters. */
export function Visual({ view, summary, changed, started, fresh, focus, hints, nudge, hintsShown, concept, onCloseConcept, hintOpen, onHint, onCloseHint }: Props) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const text = strings.visual
  const left = 3 - hintsShown
  const freshSet = new Set(fresh)
  const open = sheetOpen || hintOpen || !!concept

  return (
    <aside
      className={open ? 'visual is-open' : 'visual'}
      aria-labelledby="visual-heading"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setSheetOpen(false)
      }}
    >
      <div className="visual-head">
        <h2 id="visual-heading">{view.kind === 'folder' ? text.folderHeading : text.repoHeading}</h2>
        <button
          type="button"
          className="button secondary hint-button"
          onClick={() => {
            setSheetOpen(true)
            onHint()
          }}
        >
          {left ? strings.actions.hint(left) : text.showHints}
        </button>
        <button type="button" className="text-button sheet-toggle" aria-expanded={open} aria-controls="visual-body" onClick={() => setSheetOpen(!open)}>
          {open ? strings.repo.close : strings.repo.open}
        </button>
      </div>
      <p className="visual-summary">{summary}</p>
      <div id="visual-body" className="visual-body">
        {concept && <ConceptCard id={concept} onClose={onCloseConcept} />}
        {hintOpen && <HintPanel hints={hints} shown={hintsShown} nudge={nudge} onClose={onCloseHint} />}
        {view.kind === 'folder' ? (
          <div className="folder-map">
            <ul role="list">
              <FolderMap node={view.tree} focus={focus} fresh={freshSet} />
            </ul>
          </div>
        ) : (
          <GitView view={view} focus={focus} fresh={freshSet} summary={summary} />
        )}
        <section className="visual-changed" aria-labelledby="changed-heading">
          <h3 id="changed-heading">{strings.repo.changed}</h3>
          {changed.length ? (
            <ul>
              {changed.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            <p>{started ? strings.repo.noChange : strings.repo.nothingChanged}</p>
          )}
        </section>
      </div>
    </aside>
  )
}
