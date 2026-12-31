import { hintsOf, levelNumber } from '../levels'
import { Fragment, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { profiles } from '../engine/profiles'
import { promptLines, type Session } from '../engine/session'
import type { Line, ShellId } from '../engine/types'
import { sampleSession, shortTitle, splitCommands } from '../home'
import type { Level } from '../levels'
import { l4 } from '../levels/l4'
import { l6 } from '../levels/l6'
import { NAMED_ART, type ArtName } from '../pixelArt'
import { repoSummary, repoView } from '../stage'
import { strings } from '../strings'
import { Graph } from './Graph'
import { Icon } from './Icon'
import { ThickPiece } from './Piece'
import { Row } from './Terminal'

/** A demo terminal dressed like the one in the levels: the same title bar (shell, folder), the run, then the real waiting prompt with a cursor. */
export function MiniTerm({ session, lines, note, label }: { session: Session; lines: Line[]; note?: string; /** set when the terminal scrolls, so a keyboard can reach it */ label?: string }) {
  const { shell, cwd } = session.shell
  const waiting = promptLines(session, '')
  return (
    <div className="how-term">
      <div className="term-bar" aria-hidden="true">
        <b>{profiles[shell].label}</b>
        <span className="term-path">{profiles[shell].showPath(cwd)}</span>
      </div>
      <pre className="mini-term" tabIndex={label ? 0 : undefined} aria-label={label}>
        {lines.map((line, index) => (
          <span key={index} className="mini-line">
            <Row line={line} />
          </span>
        ))}
        {note && <span className="mini-line tone-tip">{note}</span>}
        {waiting.map((line, index) => (
          <span key={`wait-${index}`} className="mini-line" aria-hidden="true">
            <Row line={line} />
            {index === waiting.length - 1 && <span className="how-caret" />}
          </span>
        ))}
      </pre>
    </div>
  )
}

function Prose({ text }: { text: string }) {
  return (
    <>
      {splitCommands(text).map(({ part, code }, index) => (code ? <code key={index}>{part}</code> : <Fragment key={index}>{part}</Fragment>))}
    </>
  )
}

type Item = { id: keyof typeof strings.home.how.rows; picture: ArtName; tone: string; level: Level; demo: ReactNode }

function Card({ item }: { item: Item }) {
  const row = strings.home.how.rows[item.id]
  return (
    <>
      <span className="pic-box">
        <ThickPiece rows={NAMED_ART[item.picture]} className="how-piece" />
      </span>
      <span className="card-text">
        <b>{row.title}</b>
        <span>{row.short}</span>
      </span>
    </>
  )
}

/** One card, two halves (owner 2026-12-09): the card's tint carries where the demo comes from, the step pips, the picture and the caption; the demo fills the other half edge to edge. */
function Demo({ item, index, total }: { item: Item; index: number; total: number }) {
  const text = strings.home.how
  return (
    <div className="how-split">
      <div className="how-side">
        <p className="how-meta">
          <span>{text.from(levelNumber(item.level), shortTitle(item.level.title))}</span>
          <span className="how-pips" aria-hidden="true">
            {Array.from({ length: total }, (_, pip) => (
              <i key={pip} className={pip === index ? 'is-on' : undefined} />
            ))}
            <span className="how-step">{text.step(index + 1, total)}</span>
          </span>
        </p>
        <span className="pic-box" aria-hidden="true">
          <ThickPiece rows={NAMED_ART[item.picture]} className="how-piece" />
        </span>
        <p className="how-caption">{text.rows[item.id].body}</p>
      </div>
      <div className="how-demo">{item.demo}</div>
    </div>
  )
}

/** Four promises as coloured cards. Desktop: the cards are tabs; every panel sits in one grid cell so the block never changes height. Phone: an accordion. Every demo is real engine output. */
export function HowItWorks({ shell }: { shell: ShellId }) {
  const text = strings.home.how
  const typo = useMemo(() => sampleSession(l4, shell, ['git stauts']), [shell])
  // L6 done wrong: main moved back with no branch keeping the work.
  const broken = useMemo(() => sampleSession(l6, shell, ['git reset --hard HEAD~2']), [shell])
  // L6 done right, drawn as the level draws it.
  const graph = useMemo(() => {
    const view = repoView(sampleSession(l6, shell, ['git branch newsletter', 'git reset --hard HEAD~2']).shell)
    return view.kind === 'repo' ? view : undefined
  }, [shell])
  const hint = hintsOf(l6.step(l6.start(shell)))[1]
  const items: Item[] = [
    { id: 'mistype', picture: 'key', tone: 'gold', level: l4, demo: <MiniTerm session={typo} lines={typo.scrollback} /> },
    { id: 'break', picture: 'undo', tone: 'pink', level: l6, demo: <MiniTerm session={broken} lines={broken.scrollback.slice(-1)} note={strings.levels.l6.step.lost} /> },
    { id: 'see', picture: 'graph', tone: 'blue', level: l6, demo: <div className="how-graph">{graph && <Graph view={graph} label={repoSummary(graph)} />}</div> },
    {
      id: 'stuck',
      picture: 'bulb',
      tone: 'green',
      level: l6,
      demo: (
        <div className="how-hint">
          <p className="how-hint-head">
            <Icon name="bulb" /> {text.hint(2)}
          </p>
          <p>
            <Prose text={hint.text} />
          </p>
          <ul className="how-goals">
            {l6.goals.map((goal) => (
              <li key={goal.text}>
                <Icon name="tick" />
                {goal.text}
              </li>
            ))}
          </ul>
        </div>
      ),
    },
  ]
  const [picked, setPicked] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  // Tabs keyboard pattern: arrows move and select, Home and End jump to the ends.
  const onKey = (event: KeyboardEvent) => {
    const last = items.length - 1
    const to = { ArrowRight: picked === last ? 0 : picked + 1, ArrowLeft: picked === 0 ? last : picked - 1, Home: 0, End: last }[event.key]
    if (to === undefined) return
    event.preventDefault()
    setPicked(to)
    tabs.current[to]?.focus()
  }
  return (
    <section id="how" className="home-section how" aria-labelledby="how-heading" tabIndex={-1}>
      <h2 id="how-heading" className="home-h2">
        {text.heading}
      </h2>
      <p className="home-lead">{text.lead}</p>
      <div className="how-desk">
        <div role="tablist" aria-label={text.heading} className="how-cards" onKeyDown={onKey}>
          {items.map((item, index) => (
            <button
              key={item.id}
              ref={(node) => {
                tabs.current[index] = node
              }}
              type="button"
              role="tab"
              id={`how-tab-${item.id}`}
              aria-selected={picked === index}
              aria-controls={`how-panel-${item.id}`}
              tabIndex={picked === index ? 0 : -1}
              className="how-card"
              data-tone={item.tone}
              onClick={() => setPicked(index)}
            >
              <Card item={item} />
            </button>
          ))}
        </div>
        <div className="how-stage" data-tone={items[picked].tone}>
          {items.map((item, index) => (
            <div
              key={item.id}
              role="tabpanel"
              id={`how-panel-${item.id}`}
              aria-labelledby={`how-tab-${item.id}`}
              tabIndex={picked === index ? 0 : -1}
              data-hidden={picked !== index || undefined}
              className="how-panel"
              data-tone={item.tone}
            >
              <Demo item={item} index={index} total={items.length} />
            </div>
          ))}
        </div>
      </div>
      <div className="how-phone">
        {items.map((item, index) => (
          <details key={item.id} className="how-acc" data-tone={item.tone} open={index === 0}>
            <summary>
              <Card item={item} />
              <Icon name="down" />
            </summary>
            <div className="how-acc-body">
              <Demo item={item} index={index} total={items.length} />
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}
