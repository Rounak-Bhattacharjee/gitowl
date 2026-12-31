import type { ShellId } from '../engine/types'
import { levelCards, levelToPlay } from '../home'
import { inSet, levelNumber, levels, type SetId, type Level } from '../levels'
import { nextLevel, record, type Progress, type Theme } from '../progress'
import { NAMED_ART, type ArtName } from '../pixelArt'
import { strings } from '../strings'
import { Band } from './Band'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'
import { Headline } from './Headline'
import { HowItWorks } from './HowItWorks'
import { IncidentCard } from './IncidentCard'
import { LevelCard } from './LevelCard'
import { ThickPiece } from './Piece'
import { PinShelf } from './PinShelf'
import { ResumeCard } from './ResumeCard'
import { SetPicker } from './SetPicker'

// The sample on the hero ticket: level 4, the one about choosing what goes into a commit.
const EXAMPLE = levels[3]

// What "Do it for real" asks of a player at the end: a branch, a commit and a push of their own.
const BRANCH = 'first-change'
const EXAMPLE_STEPS = [`git switch -c ${BRANCH}`, 'git add README.md', 'git commit -m "Update README"', `git push -u origin ${BRANCH}`]

const VALUE_CARDS: readonly { art: ArtName; tone: string }[] = [
  { art: 'terminal', tone: 'gold' },
  { art: 'eye', tone: 'blue' },
  { art: 'laptop', tone: 'green' },
]

function NextArrow() {
  return (
    <svg className="icon real-go-arrow" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M2.5 8h11M9 3.5L13.5 8 9 12.5" />
    </svg>
  )
}

type Props = {
  progress: Progress
  theme: Theme
  shell: ShellId
  set: SetId
  onSet: (set: SetId) => void
  onTheme: () => void
  onShell: (shell: ShellId) => void
  onOpen: (id: number) => void
  onStart?: (id: number) => void
  startsWithSetup?: boolean
}

export function Home({ progress, theme, shell, set, onSet, onTheme, onShell, onOpen, onStart = onOpen, startsWithSetup = false }: Props) {
  const text = strings.home
  const shown = inSet(levels, set)
  const next = nextLevel(
    progress,
    shown.map((level) => level.id),
  )
  // Play and Start can lead on from a finished set to the other one; the level cards below keep showing the picked set.
  const { level: toPlay, crosses, replay } = levelToPlay(progress, set)
  const playLevel = toPlay.id
  const playNumber = levelNumber(toPlay)
  const otherSet = crosses ? toPlay.set : undefined
  const freshStart = !record(progress, playLevel).started
  const startLabel = startsWithSetup ? text.startGame : replay ? text.replay : text.start(playNumber, freshStart, otherSet)
  const playing = inSet(levels, toPlay.set)
  const passedIn = (list: readonly Level[]) => list.filter((level) => record(progress, level.id).passed).length
  const cards = levelCards(progress, next, set)
  // A player who has started anything sees where they left off; a first visit sees the sample.
  const returning = !replay && playing.some((level) => record(progress, level.id).started)
  // Whoever has cleared or begun a level knows the game: the second button leads to the levels, also between two sets.
  const knows = returning || passedIn(levels) > 0
  const start = (
    <button type="button" className="sticker-btn is-primary is-big" onClick={() => onStart(playLevel)}>
      {startLabel}
    </button>
  )

  return (
    <div className="home">
      <SiteHeader
        page="home"
        progress={progress}
        theme={theme}
        onTheme={onTheme}
        action={{ label: text.play, ariaLabel: startsWithSetup ? text.startGame : text.playLabel(playNumber, otherSet), onClick: () => onStart(playLevel) }}
      />
      <main id="main" tabIndex={-1}>
        <div className="home-wrap">
          <section className="hero" aria-labelledby="hero-heading">
            <div className="hero-copy">
              <Headline />
              <p className="home-lead hero-lead">{text.lead}</p>
              <div className="hero-actions">
                {start}
                <a className="sticker-btn is-big" href={knows ? '#path' : '#how'}>
                  {knows ? text.pickLevel : text.navHow}
                </a>
              </div>
            </div>
            {returning ? <ResumeCard level={toPlay} sample={EXAMPLE} progress={progress} done={passedIn(playing)} shell={shell} onShell={onShell} /> : <IncidentCard level={EXAMPLE} shell={shell} onShell={onShell} />}
          </section>

          <ul className="values" aria-label={text.values.label}>
            {text.values.items.map((item, index) => (
              <li key={item.title}>
                {/* Plain cards: they explain, they don't navigate (owner 2026-12-05), so they never lift. Only the picture turns a little. */}
                <div className="value" data-tone={VALUE_CARDS[index].tone}>
                  <span className="value-art">
                    <ThickPiece rows={NAMED_ART[VALUE_CARDS[index].art]} className="value-piece" />
                  </span>
                  <span className="card-text">
                    <b>{item.title}</b>
                    <span>{item.body}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <Band />

        <div className="home-wrap">
          <section id="path" className="home-section path" aria-labelledby="path-heading" tabIndex={-1}>
            <div className="path-head">
              <h2 id="path-heading" className="home-h2">
                {text.path.heading}
              </h2>
              <p className="home-lead set-about">{strings.sets.about[set]}</p>
              <SetPicker set={set} onSet={onSet} records={progress.levels} pieces />
            </div>
            <div className="stats">
              <dl className="stats-list" aria-label={text.path.statsLabel}>
                <div className="stat-cell is-xp" data-tone="gold">
                  <dt>{text.path.xp}</dt>
                  <dd>{text.count(progress.xp)}</dd>
                </div>
                <div className="stat-cell is-streak" data-tone="pink">
                  <dt>{text.path.streak}</dt>
                  <dd>{text.count(progress.streak)}</dd>
                </div>
                <div className="stat-cell is-done" data-tone="green">
                  <dt>{text.path.done}</dt>
                  <dd>{text.path.doneValue(passedIn(shown), shown.length)}</dd>
                </div>
              </dl>
              <button type="button" className="sticker-btn is-primary stats-go" onClick={() => onStart(playLevel)}>
                {startLabel}
              </button>
            </div>
            <ol className="lv-grid" aria-label={text.path.levelsLabel(strings.sets.names[set])}>
              {cards.map((card) => (
                <li key={card.id}>
                  <LevelCard card={card} onOpen={onOpen} />
                </li>
              ))}
            </ol>
          </section>

          <PinShelf progress={progress} />

          <HowItWorks shell={shell} />
        </div>

        {/* The ending and the footer share one dark band, full bleed, in both themes. */}
        <div className="home-end">
          <div className="home-wrap">
            <section id="real" className="home-real" aria-labelledby="real-heading" tabIndex={-1}>
              <div className="real-copy">
                <h2 id="real-heading" className="real-title">
                  {text.real.heading}
                </h2>
                <p className="real-lead">{text.real.lead}</p>
              </div>
              <figure className="real-term" aria-label={text.real.termLabel}>
                <figcaption className="real-term-bar">
                  <span>{text.real.bar}</span>
                  <span className="real-term-shell">{text.shells.names[shell]}</span>
                </figcaption>
                <pre className="mini-term real-steps">
                  <span className="mini-line tone-tip">{text.real.comment}</span>
                  {EXAMPLE_STEPS.map((step, index) => (
                    <span key={step} className="mini-line real-step">
                      <span className="real-num" aria-hidden="true">
                        {index + 1}
                      </span>
                      <span className="real-dollar">$ </span>
                      {step}
                    </span>
                  ))}
                  <span className="mini-line real-pushed">{text.real.pushed(BRANCH)}</span>
                  <span className="mini-line real-step" aria-hidden="true">
                    <span className="real-num" />
                    <span className="real-dollar">$ </span>
                    <span className="real-caret" />
                  </span>
                </pre>
              </figure>
              <button type="button" className="real-go" onClick={() => onStart(playLevel)}>
                <span>{startLabel}</span>
                <NextArrow />
              </button>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter home />
    </div>
  )
}
