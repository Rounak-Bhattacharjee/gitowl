import type { ShellId } from '../engine/types'
import { levelCards } from '../home'
import { levels } from '../levels'
import { nextLevel, passedCount, record, type Progress, type Theme } from '../progress'
import { strings } from '../strings'
import { REPO_URL } from './Header'
import { HomeHeader } from './HomeHeader'
import { HowItWorks } from './HowItWorks'
import { Icon } from './Icon'
import { IncidentCard } from './IncidentCard'
import { LevelCard } from './LevelCard'
import { PixelIcon, type Picture } from './PixelIcon'
import { ResumeCard } from './ResumeCard'
import { Strip } from './Strip'

// The sample on the hero ticket: level 4, the one about choosing what goes into a commit.
const EXAMPLE = levels[3]

// What "Do it for real" asks of a player at the end: a branch, a commit and a push of their own.
const BRANCH = 'first-change'
const EXAMPLE_STEPS = [`git switch -c ${BRANCH}`, 'git add README.md', 'git commit -m "Update README"', `git push -u origin ${BRANCH}`]

const VALUE_PICTURES: readonly Picture[] = ['terminal', 'eye', 'laptop']
// Each value card jumps to the part of the page that shows it: the levels, How it works, the real-git ending.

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
  onTheme: () => void
  onShell: (shell: ShellId) => void
  onOpen: (id: number) => void
  onStart?: (id: number) => void
  startsWithSetup?: boolean
}

export function Home({ progress, theme, shell, onTheme, onShell, onOpen, onStart = onOpen, startsWithSetup = false }: Props) {
  const text = strings.home
  const next = nextLevel(
    progress,
    levels.map((level) => level.id),
  )
  // When every built level is passed, Play and Start go back to level 1.
  const playLevel = next ?? 1
  const freshStart = !record(progress, playLevel).started
  const startLabel = startsWithSetup ? text.startGame : next === undefined ? text.replay : text.start(playLevel, freshStart)
  const done = passedCount(progress)
  const cards = levelCards(progress, next)
  // A player who has started anything sees where they left off; a first visit sees the sample.
  const returning = next !== undefined && Object.values(progress.levels).some((level) => level.started)
  const resumeLevel = levels.find((level) => level.id === next)
  // Only the level number goes into the issue; nothing the player typed.
  const issue = `${REPO_URL}/issues/new?title=${encodeURIComponent(strings.header.stuckTitle(playLevel))}`
  const start = (
    <button type="button" className="sticker-btn is-primary is-big" onClick={() => onStart(playLevel)}>
      {startLabel}
    </button>
  )

  return (
    <div className="home">
      <a className="skip" href="#main">
        {text.skip}
      </a>
      <div className="home-wrap">
        <HomeHeader xp={progress.xp} streak={progress.streak} theme={theme} playLabel={startsWithSetup ? text.startGame : text.playLabel(playLevel)} onTheme={onTheme} onPlay={() => onStart(playLevel)} />
      </div>
      <main id="main" tabIndex={-1}>
        <div className="home-wrap">
          <section className="hero" aria-labelledby="hero-heading">
            <div className="hero-copy">
              <h1 id="hero-heading" className="display">
                {text.headline}
              </h1>
              <p className="home-lead hero-lead">{text.lead}</p>
              <div className="hero-actions">
                {start}
                <a className="text-link" href="#path">
                  {returning ? text.pickLevel : text.seeLevels}
                  <Icon name="down" />
                </a>
              </div>
            </div>
            {returning && resumeLevel ? <ResumeCard level={resumeLevel} progress={progress} done={done} /> : <IncidentCard level={EXAMPLE} shell={shell} onShell={onShell} />}
          </section>

          <ul className="values" aria-label={text.values.label}>
            {text.values.items.map((item, index) => (
              <li key={item.title}>
                {/* Plain cards: they explain, they don't navigate (owner 2026-12-05). Hover only lifts them. */}
                <div className={`value tone-v${index + 1}`}>
                  <span className="pic-box">
                    <PixelIcon name={VALUE_PICTURES[index]} />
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

        <Strip />

        <div className="home-wrap">
          <section id="path" className="home-section path" aria-labelledby="path-heading" tabIndex={-1}>
            <div className="path-head">
              <h2 id="path-heading" className="home-h2">
                {text.path.heading}
              </h2>
              <span className="set-tag">{text.path.set}</span>
            </div>
            <div className="stats">
              <dl className="stats-list" aria-label={text.path.statsLabel}>
                <div className="stat-cell is-xp">
                  <dt>{text.path.xp}</dt>
                  <dd>{text.count(progress.xp)}</dd>
                </div>
                <div className="stat-cell is-streak">
                  <dt>{text.path.streak}</dt>
                  <dd>{text.count(progress.streak)}</dd>
                </div>
                <div className="stat-cell is-done">
                  <dt>{text.path.done}</dt>
                  <dd>{text.path.doneValue(done)}</dd>
                </div>
              </dl>
              <button type="button" className="sticker-btn is-primary stats-go" onClick={() => onStart(playLevel)}>
                {startLabel}
              </button>
            </div>
            <ol className="lv-grid" aria-label={text.path.levelsLabel}>
              {cards.map((card) => (
                <li key={card.id}>
                  <LevelCard card={card} onOpen={onOpen} />
                </li>
              ))}
            </ol>
            <div className="sets">
              <p className="sets-head">
                <b>{text.sets.heading}</b> {text.sets.growth}
              </p>
              <ul className="sets-list">
                {text.sets.items.map((set) => (
                  <li key={set.name} className="set-card">
                    <span className="set-name">{set.name}</span>
                    <span className="set-body">{set.body}</span>
                    <span className="lv-tag set-soon">
                      <Icon name="lock" />
                      <span aria-hidden="true">{text.sets.soon}</span>
                      <span className="sr-only">{text.sets.soonSr}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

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
      <footer className="home-end home-foot">
        <div className="home-wrap">
          <div className="foot-top">
            <div className="foot-brand">
              <img src="/logo-dark.svg" alt="GitOwl" width={323} height={126} />
              <p>{text.headline}</p>
            </div>
            <nav className="foot-cols" aria-label={text.footer.nav}>
              <div>
                <h2>{text.footer.game}</h2>
                <ul>
                  <li>
                    <a href="#path">{text.navLevels}</a>
                  </li>
                  <li>
                    <a href="#how">{text.navHow}</a>
                  </li>
                  <li><a href="#/logbook">{strings.logbook.title}</a></li>
                </ul>
              </div>
              <div>
                <h2>{text.footer.project}</h2>
                <ul>
                  <li>
                    <a href={REPO_URL} target="_blank" rel="noreferrer">
                      {text.footer.source}
                      <span className="sr-only">{text.footer.newTab}</span>
                    </a>
                  </li>
                  <li>
                    <a href={`${REPO_URL}/tree/main/public/licenses`} target="_blank" rel="noreferrer">
                      {text.footer.licences}
                      <span className="sr-only">{text.footer.newTab}</span>
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <h2>{text.footer.help}</h2>
                <ul>
                  <li>
                    <a href={issue} target="_blank" rel="noreferrer">
                      {text.footer.stuck}
                      <span className="sr-only">{text.footer.newTab}</span>
                    </a>
                  </li>
                </ul>
              </div>
            </nav>
          </div>
          <p className="foot-base">{text.footer.note}</p>
        </div>
      </footer>
    </div>
  )
}
