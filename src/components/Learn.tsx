import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react'
import type { ShellId } from '../engine/types'
import { sampleSession } from '../home'
import { levelNumber, levels, PUSH_LEVEL } from '../levels'
import { strings } from '../strings'
import { MiniTerm } from './HowItWorks'
import { Icon } from './Icon'
import { FAQ_ROUTE } from './SiteHeader'
import { ThickPiece } from './Piece'
import { RealTerm } from './RealTerm'
import { NAMED_ART, type ArtName } from '../pixelArt'

const text = strings.learn
const GIT_INSTALL = {
  windows: 'https://git-scm.com/install/win',
  mac: 'https://git-scm.com/install/mac',
  linux: 'https://git-scm.com/install/linux',
} as const
const EDIT_HOURS = 'echo Sunday hours: 8 to 2 > hours.txt'
const SAVE_HOURS = ['git add hours.txt', 'git commit -m "Update Sunday hours"']
const HISTORY = 'git log --oneline'
const TERMINAL_COMMANDS = ['pwd', 'ls'] as const
const CONFIG = ['git config --global user.name "Your Name"', 'git config --global user.email "you@example.com"']
const FIRST_COMMIT = ['git init', 'git add .', 'git commit -m "First commit"']
const PICTURES: ArtName[] = ['terminal', 'versions', 'toolbox']
/** The colours of the three steps; the questions go on to a fourth. */
const TONES = ['gold', 'blue', 'green', 'pink'] as const
const PHONE = '(max-width: 40rem)'

/** Phone shows the steps as an accordion, as the homepage does. Only one of the two layouts is ever rendered, so the demos keep one state. */
function usePhone() {
  return useSyncExternalStore(
    (changed) => {
      const media = window.matchMedia(PHONE)
      media.addEventListener('change', changed)
      return () => media.removeEventListener('change', changed)
    },
    () => window.matchMedia(PHONE).matches,
    () => false,
  )
}

type Session = ReturnType<typeof sampleSession>

/** The homepage demo terminal at a fixed height: new output scrolls into view. */
function Screen({ session, label }: { session: Session; label: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const pre = box.current?.querySelector('pre')
    if (pre) pre.scrollTop = pre.scrollHeight
  }, [session])
  return (
    <div ref={box} className="learn-screen">
      <MiniTerm session={session} lines={session.scrollback} label={label} />
    </div>
  )
}

function Note({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <div className={done ? 'lb-note is-lesson' : 'lb-note is-tip'}>
      <p className="lb-note-head"><Icon name={done ? 'tick' : 'bulb'} />{children}</p>
    </div>
  )
}

/** How it works, one card in two halves: the tint says what this step is, the demo fills the rest. */
function Split({ index, wide = false, children, demo }: { index: number; wide?: boolean; children: ReactNode; demo: ReactNode }) {
  return (
    <div className={wide ? 'how-split learn-wide' : 'how-split'}>
      <div className="how-side">
        <p className="how-meta">
          <span>{text.steps[index].band}</span>
          <span className="how-pips" aria-hidden="true">
            {text.steps.map((step, pip) => <i key={step.title} className={pip === index ? 'is-on' : undefined} />)}
            <span className="how-step">{text.step(index + 1)}</span>
          </span>
          <span className="sr-only">{text.step(index + 1)}</span>
        </p>
        <span className="pic-box" aria-hidden="true"><ThickPiece rows={NAMED_ART[PICTURES[index]]} className="how-piece" /></span>
        {children}
      </div>
      <div className="how-demo">{demo}</div>
    </div>
  )
}

function Commands({ lines, what }: { lines: readonly string[]; what: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className="cmd">
      <pre className="mini-term"><code>{lines.join('\n')}</code></pre>
      <button type="button" className="cmd-copy" onClick={() => void copy()} aria-label={text.setup.copyLabel(what)}>
        <Icon name={copied ? 'tick' : 'copy'} />
        <span>{copied ? text.setup.copied : text.setup.copy}</span>
      </button>
      <span className="sr-only" role="status">{copied ? text.setup.copied : ''}</span>
    </div>
  )
}

type Os = keyof typeof text.setup.os

function detectOs(): Os {
  if (/Windows/i.test(navigator.userAgent)) return 'windows'
  if (/Macintosh/i.test(navigator.userAgent)) return 'mac'
  return /Linux/i.test(navigator.userAgent) && !/Android/i.test(navigator.userAgent) ? 'linux' : 'windows'
}

type SetupProps = { os: Os; setOs: (os: Os) => void; done: boolean[]; toggle: (index: number) => void }

function Setup({ os, setOs, done, toggle }: SetupProps) {
  const system = text.setup.os[os]
  const [install, config, check] = text.setup.cards
  const count = done.filter(Boolean).length
  const done_ = (index: number) => (
    <label className="learn-done">
      <input type="checkbox" checked={done[index]} onChange={() => toggle(index)} />
      <span>{text.setup.done}</span>
    </label>
  )
  return (
    <Split
      index={2}
      wide
      demo={
        <>
      <ol className="learn-steps">
        <li className={done[0] ? 'is-done' : undefined}>
          <span className="learn-num" aria-hidden="true">{done[0] ? <Icon name="tick" /> : 1}</span>
          <h3>{install.title}</h3>
          <p>{system.steps}</p>
          {system.commands.length > 0 && <Commands lines={system.commands} what={install.title} />}
          {os === 'linux' && <><p>{text.setup.os.linux.fedora}</p><Commands lines={['sudo dnf install git']} what={install.title} /></>}
          <a className="text-link" href={GIT_INSTALL[os]} target="_blank" rel="noopener noreferrer">{text.setup.official(system.name)}</a>
          {done_(0)}
        </li>
        <li className={done[1] ? 'is-done' : undefined}>
          <span className="learn-num" aria-hidden="true">{done[1] ? <Icon name="tick" /> : 2}</span>
          <h3>{config.title}</h3>
          <p>{config.note}</p>
          <Commands lines={CONFIG} what={config.title} />
          {done_(1)}
        </li>
        <li className={done[2] ? 'is-done' : undefined}>
          <span className="learn-num" aria-hidden="true">{done[2] ? <Icon name="tick" /> : 3}</span>
          <h3>{check.title}</h3>
          <p>{check.note}</p>
          <Commands lines={['git --version']} what={check.title} />
          {done_(2)}
        </li>
      </ol>
      <div role="status">
        <Note done={count === 3}>{count === 3 ? text.setup.allDone : text.setup.doneCount(count)}</Note>
      </div>
        </>
      }
    >
      <p className="how-caption">{text.setup.body}</p>
      <label className="learn-choice">
        <span>{text.setup.osLabel}</span>
        <span className="pick">
          <select value={os} onChange={(event) => setOs(event.target.value as Os)}>
            {Object.entries(text.setup.os).map(([key, item]) => <option key={key} value={key}>{item.name}</option>)}
          </select>
          <Icon name="down" />
        </span>
      </label>
    </Split>
  )
}

export function Learn({ shell }: { shell: ShellId }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const [picked, setPicked] = useState(0)
  const [ran, setRan] = useState<string[]>([])
  const [gitStep, setGitStep] = useState(0)
  const [open, setOpen] = useState<number>()
  const [switched, setSwitched] = useState(false)
  const [os, setOs] = useState(detectOs)
  const [done, setDone] = useState([false, false, false])
  const phone = usePhone()
  const terminal = useMemo(() => sampleSession(levels[0], shell, ran), [ran, shell])
  const git = useMemo(() => sampleSession(levels[3], shell, [[], [EDIT_HOURS], [EDIT_HOURS, ...SAVE_HOURS], [EDIT_HOURS, ...SAVE_HOURS, HISTORY]][gitStep]), [gitStep, shell])

  // Arriving by the "?", the app puts focus on the questions instead.
  useEffect(() => {
    if (location.hash === FAQ_ROUTE) document.getElementById('learn-faq')?.focus({ preventScroll: true })
    else heading.current?.focus({ preventScroll: true })
  }, [])

  // Arrow keys on the cards move along the cards.
  const pick = (to: number) => {
    setSwitched(true)
    setPicked(to)
  }
  const arrow = (to: number) => {
    pick(to)
    tabs.current[to]?.focus()
  }
  // Tabs keyboard pattern, as on the homepage: arrows move and select, Home and End jump to the ends.
  const onKey = (event: KeyboardEvent) => {
    const last = text.steps.length - 1
    const to = { ArrowRight: picked === last ? 0 : picked + 1, ArrowLeft: picked === 0 ? last : picked - 1, Home: 0, End: last }[event.key]
    if (to === undefined) return
    event.preventDefault()
    arrow(to)
  }

  const card = (index: number) => (
    <>
      <span className="pic-box"><ThickPiece rows={NAMED_ART[PICTURES[index]]} className="how-piece" /></span>
      <span className="card-text"><b>{text.steps[index].title}</b><span>{text.steps[index].short}</span></span>
    </>
  )
  const body = (index: number) => {
    if (index === 2) {
      return <Setup os={os} setOs={setOs} done={done} toggle={(at) => setDone((old) => old.map((value, i) => (i === at ? !value : value)))} />
    }
    if (index === 0) {
      return (
        <Split
          index={0}
          demo={
            <>
              <Screen session={terminal} label={text.steps[0].title} />
              <div role="status">
                <Note done={ran.length > 0}>{ran.length ? text.terminal.results[ran[ran.length - 1] as keyof typeof text.terminal.results] : text.terminal.idle}</Note>
              </div>
            </>
          }
        >
          <p className="how-caption">{text.terminal.body}</p>
          <div className="learn-actions" role="group" aria-label={text.terminal.pick}>
            {TERMINAL_COMMANDS.map((command) => (
              <button key={command} type="button" className="sticker-btn" onClick={() => setRan((old) => [...old, command].slice(-8))}>
                {`Run ${command}`}
              </button>
            ))}
          </div>
        </Split>
      )
    }
    return (
      <Split
        index={1}
        demo={
          <>
            <Screen session={git} label={text.steps[1].title} />
            <div role="status">
              <Note done={gitStep > 1}>{[text.git.idle, text.git.changed, text.git.saved, text.git.listed][gitStep]}</Note>
            </div>
          </>
        }
      >
        <p className="how-caption">{text.git.body}</p>
        <div className="learn-actions">
          <button type="button" className="sticker-btn" onClick={() => setGitStep(gitStep === 3 ? 0 : gitStep + 1)}>
            {[text.git.change, text.git.save, text.git.history, text.git.again][gitStep]}
          </button>
        </div>
      </Split>
    )
  }

  return (
    <>
      <header className="lb-head">
        <h1 ref={heading} className="home-h2" tabIndex={-1}>{text.title}</h1>
        <p className="home-lead">{text.lead}</p>
      </header>

      {phone ? (
        <div className="how how-phone learn-tabs">
          {text.steps.map((step, index) => (
            <details key={step.title} className="how-acc" data-tone={TONES[index]} open={index === picked}>
              <summary>
                {card(index)}
                <Icon name="down" />
              </summary>
              <div className="how-acc-body">{body(index)}</div>
            </details>
          ))}
        </div>
      ) : (
        <div className={switched ? 'how how-desk learn-tabs is-switched' : 'how how-desk learn-tabs'}>
          <div role="tablist" aria-label={text.stepsLabel} className="how-cards" onKeyDown={onKey}>
            {text.steps.map((step, index) => (
              <button
                key={step.title}
                ref={(node) => { tabs.current[index] = node }}
                type="button"
                role="tab"
                id={`learn-tab-${index}`}
                aria-selected={picked === index}
                aria-controls={`learn-panel-${index}`}
                tabIndex={picked === index ? 0 : -1}
                className="how-card"
                data-tone={TONES[index]}
                onClick={() => pick(index)}
              >
                {card(index)}
              </button>
            ))}
          </div>

          <div className="how-stage" data-tone={TONES[picked]}>
            {text.steps.map((step, index) => (
              <div
                key={step.title}
                role="tabpanel"
                id={`learn-panel-${index}`}
                aria-labelledby={`learn-tab-${index}`}
                tabIndex={picked === index ? 0 : -1}
                data-hidden={picked !== index || undefined}
                className="how-panel"
                data-tone={TONES[index]}
              >
                {body(index)}
              </div>
            ))}
          </div>
        </div>
      )}

      <section className="home-section learn-faq" aria-labelledby="learn-faq">
        <div className="faq-copy">
          <h2 id="learn-faq" className="home-h2" tabIndex={-1}>{text.faq.heading}</h2>
          <p className="home-lead">{text.faq.lead}</p>
        </div>
        <ul>
          {text.faq.items(levelNumber(PUSH_LEVEL)).map((item, index) => {
            const isOpen = open === index
            return (
              <li key={item.q} className={isOpen ? 'faq-item is-open' : 'faq-item'} data-tone={TONES[index % TONES.length]}>
                <h3>
                  <button type="button" className="faq-q" aria-expanded={isOpen} aria-controls={`faq-a-${index}`} onClick={() => setOpen(isOpen ? undefined : index)}>
                    <ThickPiece rows={NAMED_ART[item.picture]} className="faq-piece" />
                    <span>{item.q}</span>
                    <Icon name="down" className="faq-chevron" />
                  </button>
                </h3>
                <div id={`faq-a-${index}`} className="faq-a" hidden={!isOpen}><p>{item.a}</p></div>
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}

/** The dark band before the footer, as the homepage and Logbook end: copy left, a sample right, one wide button. */
export function LearnEnd({ shell, onPlay }: { shell: ShellId; onPlay: () => void }) {
  const t = text.end
  return (
    <div className="home-end">
      <div className="home-wrap">
        <section className="home-real" aria-labelledby="learn-end">
          <div className="real-copy">
            <h2 id="learn-end" className="real-title">{t.heading}</h2>
            <p className="real-lead">{t.lead}</p>
          </div>
          <RealTerm label={t.bar}>
            <figcaption className="real-term-bar">
              <span>{t.bar}</span>
              <span className="real-term-shell">{strings.home.shells.names[shell]}</span>
            </figcaption>
            <pre className="mini-term real-steps">
              <span className="mini-line tone-tip">{t.comment}</span>
              {FIRST_COMMIT.map((step, index) => (
                <span key={step} className="mini-line real-step">
                  <span className="real-num" aria-hidden="true">{index + 1}</span>
                  <span className="real-dollar">$ </span>
                  {step}
                </span>
              ))}
              <span className="mini-line real-step" aria-hidden="true">
                <span className="real-num" />
                <span className="real-dollar">$ </span>
                <span className="real-caret" />
              </span>
            </pre>
          </RealTerm>
          <button type="button" className="real-go" onClick={onPlay}>
            {t.play}
          </button>
        </section>
      </div>
    </div>
  )
}
