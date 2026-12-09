import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { ShellId } from '../engine/types'
import { sampleRun } from '../home'
import { levels } from '../levels'
import { strings } from '../strings'
import { Icon } from './Icon'
import { PixelIcon, type Picture } from './PixelIcon'
import { Row } from './Terminal'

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
const PICTURES: Picture[] = ['terminal', 'graph', 'laptop']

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

function NextArrow({ back = false }: { back?: boolean }) {
  return (
    <svg className={back ? 'icon real-go-arrow is-back' : 'icon real-go-arrow'} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M2.5 8h11M9 3.5L13.5 8 9 12.5" />
    </svg>
  )
}

function Setup() {
  const [os, setOs] = useState<keyof typeof text.setup.os>(() => {
    if (/Windows/i.test(navigator.userAgent)) return 'windows'
    if (/Macintosh/i.test(navigator.userAgent)) return 'mac'
    return /Linux/i.test(navigator.userAgent) && !/Android/i.test(navigator.userAgent) ? 'linux' : 'windows'
  })
  const [done, setDone] = useState([false, false, false])
  const system = text.setup.os[os]
  const [install, config, check] = text.setup.cards
  const count = done.filter(Boolean).length
  const toggle = (index: number) => setDone((old) => old.map((value, at) => (at === index ? !value : value)))
  const done_ = (index: number) => (
    <label className="learn-done">
      <input type="checkbox" checked={done[index]} onChange={() => toggle(index)} />
      <span>{text.setup.done}</span>
    </label>
  )
  return (
    <div className="learn-setup">
      <div className="learn-setup-head">
        <p className="how-caption">{text.setup.body}</p>
        <label className="learn-choice">
          <span>{text.setup.osLabel}</span>
          <select value={os} onChange={(event) => setOs(event.target.value as typeof os)}>
            {Object.entries(text.setup.os).map(([key, item]) => <option key={key} value={key}>{item.name}</option>)}
          </select>
        </label>
      </div>
      <ol className="learn-steps">
        <li className={done[0] ? 'is-done' : undefined}>
          <span className="learn-num" aria-hidden="true">{done[0] ? <Icon name="tick" /> : 1}</span>
          <h3>{install.title}</h3>
          <p>{system.steps}</p>
          {system.commands.length > 0 && <Commands lines={system.commands} what={install.title} />}
          {os === 'linux' && <><p>{text.setup.os.linux.fedora}</p><Commands lines={['sudo dnf install git']} what={install.title} /></>}
          <a className="text-link" href={GIT_INSTALL[os]}>{text.setup.official(system.name)}</a>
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
      <div role="status" className="learn-progress">
        {count === 3 ? (
          <div className="lb-note is-lesson"><p className="lb-note-head"><Icon name="tick" />{text.setup.allDone}</p></div>
        ) : (
          <div className="lb-note is-tip"><p className="lb-note-head"><Icon name="bulb" />{text.setup.doneCount(count)}</p></div>
        )}
      </div>
    </div>
  )
}

export function Learn({ shell }: { shell: ShellId }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const [picked, setPicked] = useState(0)
  const [ran, setRan] = useState<string[]>([])
  const [gitStep, setGitStep] = useState(0)
  const [open, setOpen] = useState<number>()
  const termBox = useRef<HTMLPreElement>(null)
  const gitBox = useRef<HTMLPreElement>(null)
  const terminalLines = useMemo(() => ran.length ? sampleRun(levels[0], shell, ran) : [], [ran, shell])
  const gitCommands = useMemo(() => [[], [EDIT_HOURS], [EDIT_HOURS, ...SAVE_HOURS], [EDIT_HOURS, ...SAVE_HOURS, HISTORY]][gitStep], [gitStep])
  const gitLines = useMemo(() => gitStep ? sampleRun(levels[3], shell, gitCommands) : [], [gitStep, gitCommands, shell])

  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  // New output scrolls into view inside the fixed-height terminal.
  useEffect(() => {
    for (const box of [termBox.current, gitBox.current]) if (box) box.scrollTop = box.scrollHeight
  }, [ran, gitStep])

  // Arrow keys on the cards move along the cards.
  const arrow = (to: number) => {
    setPicked(to)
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

  return (
    <>
      <header className="lb-head">
        <h1 ref={heading} className="home-h2" tabIndex={-1}>{text.title}</h1>
        <p className="home-lead">{text.lead}</p>
      </header>

      <div className="learn-tabs">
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
              className={`how-card tone-${index + 1}`}
              onClick={() => setPicked(index)}
            >
              <span className="pic-box"><PixelIcon name={PICTURES[index]} /></span>
              <span className="card-text"><b>{step.title}</b><span>{step.short}</span></span>
            </button>
          ))}
        </div>

        <div className={`how-stage tone-${picked + 1}`}>
          {text.steps.map((step, index) => (
            <div
              key={step.title}
              role="tabpanel"
              id={`learn-panel-${index}`}
              aria-labelledby={`learn-tab-${index}`}
              tabIndex={picked === index ? 0 : -1}
              data-hidden={picked !== index || undefined}
              className="how-panel"
            >
              <div className="how-band">
                <span>{step.band}</span>
                <span className="how-step" aria-hidden="true">{text.step(index + 1)}</span>
              </div>
              <div className={index < 2 ? 'how-body learn-pair' : 'how-body'}>
                {index === 0 && (
                  <>
                    <div className="learn-copy">
                      <p className="how-caption">{text.terminal.body}</p>
                      <div className="learn-actions" role="group" aria-label={text.terminal.pick}>
                        {TERMINAL_COMMANDS.map((command) => (
                          <button key={command} type="button" className="sticker-btn" onClick={() => setRan((old) => [...old, command].slice(-8))}>
                            {`Run ${command}`}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="how-demo">
                      <pre ref={termBox} className="mini-term" tabIndex={0} aria-label={text.steps[0].title}>{ran.length ? terminalLines.map((line, at) => <span key={at}><Row line={line} />{'\n'}</span>) : `${strings.terminal.symbols[shell]} `}</pre>
                      <div role="status">
                        {ran.length === 0 && <div className="lb-note is-tip"><p className="lb-note-head"><Icon name="bulb" />{text.terminal.idle}</p></div>}
                        {ran.length > 0 && <div className="lb-note is-lesson"><p className="lb-note-head"><Icon name="tick" />{text.terminal.results[ran[ran.length - 1] as keyof typeof text.terminal.results]}</p></div>}
                      </div>
                    </div>
                  </>
                )}
                {index === 1 && (
                  <>
                    <div className="learn-copy">
                      <p className="how-caption">{text.git.body}</p>
                      <div className="learn-actions">
                        <button type="button" className="sticker-btn" onClick={() => setGitStep(gitStep === 3 ? 0 : gitStep + 1)}>
                          {[text.git.change, text.git.save, text.git.history, text.git.again][gitStep]}
                        </button>
                      </div>
                    </div>
                    <div className="how-demo">
                      <pre ref={gitBox} className="mini-term" tabIndex={0} aria-label={text.steps[1].title}>{gitStep ? gitLines.map((line, at) => <span key={at}><Row line={line} />{'\n'}</span>) : 'hours.txt'}</pre>
                      <div role="status">
                        {gitStep === 0 && <div className="lb-note is-tip"><p className="lb-note-head"><Icon name="bulb" />{text.git.idle}</p></div>}
                        {gitStep === 1 && <div className="lb-note is-tip"><p className="lb-note-head"><Icon name="bulb" />{text.git.changed}</p></div>}
                        {gitStep === 2 && <div className="lb-note is-lesson"><p className="lb-note-head"><Icon name="tick" />{text.git.saved}</p></div>}
                        {gitStep === 3 && <div className="lb-note is-lesson"><p className="lb-note-head"><Icon name="tick" />{text.git.listed}</p></div>}
                      </div>
                    </div>
                  </>
                )}
                {index === 2 && <Setup />}
              </div>
            </div>
          ))}
        </div>
      </div>

      <section className="home-section learn-faq" aria-labelledby="learn-faq">
        <div className="faq-copy">
          <h2 id="learn-faq" className="home-h2">{text.faq.heading}</h2>
          <p className="home-lead">{text.faq.lead}</p>
        </div>
        <ul>
          {text.faq.items.map((item, index) => {
            const isOpen = open === index
            return (
              <li key={item.q} className={`faq-item tone-${(index % 4) + 1}${isOpen ? ' is-open' : ''}`}>
                <h3>
                  <button type="button" className="faq-q" aria-expanded={isOpen} aria-controls={`faq-a-${index}`} onClick={() => setOpen(isOpen ? undefined : index)}>
                    <span className="pic-box"><PixelIcon name={item.picture} /></span>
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
          <figure className="real-term" aria-label={t.bar}>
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
            </pre>
          </figure>
          <button type="button" className="real-go" onClick={onPlay}>
            <span>{t.play}</span>
            <NextArrow />
          </button>
        </section>
      </div>
    </div>
  )
}
