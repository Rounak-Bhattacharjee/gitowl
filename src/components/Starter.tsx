import { NewWords } from './ConceptCard'
import { useEffect, useRef, useState } from 'react'
import { createFs } from '../engine/fs'
import { gh, GH_LOGGED_OUT } from '../engine/gh'
import { gitCommands } from '../engine/git'
import { createWorld } from '../engine/git/model'
import { createSession, enter, promptLines, type Session } from '../engine/session'
import { createShell, lineText } from '../engine/shell'
import type { ShellId } from '../engine/types'
import { levelNumber, PUSH_LEVEL } from '../levels'
import { where } from '../levels/setup'
import { IN_SITE, SITE } from '../levels/story'
import type { Theme } from '../progress'
import { isNarrow, useNarrow } from '../hooks/useBackClose'
import { strings } from '../strings'
import { Dialog } from './Dialog'
import { Header } from './Header'
import { Icon } from './Icon'
import { PhoneBar } from './PhoneBar'
import { PixelIcon } from './PixelIcon'
import { Tabs } from './Tabs'
import { Terminal } from './Terminal'

const text = strings.starter
const SHELLS: readonly ShellId[] = ['gitbash', 'powershell', 'zsh']
const AUTH_COMMANDS = ['gh auth status', 'gh auth login', 'gh auth status'] as const

type Pane = 'terminal' | 'picture'

function practice(shell: ShellId): Session {
  const state = createShell(shell, createFs({ [IN_SITE]: null }), SITE, createWorld([], false))
  return { ...createSession(state), scrollback: [[isNarrow() ? text.phoneWelcome : text.welcome]] }
}

type Props = {
  shell: ShellId
  github: boolean
  settings: boolean
  terminalHref?: string
  githubHref: string
  exitHref: string
  exitLabel: string
  fromLevel: boolean
  xp: number
  streak: number
  theme: Theme
  /** The level named in the header's Logbook and Stuck? links. */
  level: number
  onTheme: () => void
  onShell: (shell: ShellId) => void
  onDone: () => void
}

/** The two setup screens, laid out like a level: story, terminal beside one panel, and the action bar. */
export function Starter({ shell, github, settings, terminalHref, githubHref, exitHref, exitLabel, fromLevel, xp, streak, theme, level, onTheme, onShell, onDone }: Props) {
  const [session, setSession] = useState(() => practice(shell))
  const [said, setSaid] = useState('')
  const [checked, setChecked] = useState(false)
  const [done, setDone] = useState(false)
  const [pane, setPane] = useState<Pane>('picture')
  // Phone and tablet: a first-time player is told what setup is for before it asks anything.
  const [intro, setIntro] = useState(!settings && !github && !fromLevel)
  const narrow = useNarrow()
  const heading = useRef<HTMLHeadingElement>(null)
  const signedIn = session.shell.git.signedIn.has('github.com')
  const step = done ? 3 : signedIn ? 2 : checked ? 1 : 0
  const title = github ? text.githubStep : text.terminal

  useEffect(() => {
    setPane('picture')
    heading.current?.focus({ preventScroll: true })
  }, [github])

  const choose = (next: ShellId) => {
    onShell(next)
    setSession(practice(next))
    setSaid('')
    setChecked(false)
    setDone(false)
  }

  const run = () => {
    let verified = false
    let checkedStatus = false
    // Everything a level's terminal knows; the sign-in step only watches what gh answers.
    const next = enter(session, github ? new Map([...gitCommands, ['gh', (context: Parameters<typeof gh>[0]) => {
      const result = gh(context)
      if (context.args[0] === 'auth' && context.args[1] === 'status') {
        verified = signedIn && !result.errors?.length
        checkedStatus = !signedIn && result.errors?.[0] === GH_LOGGED_OUT
      }
      return result
    }]]) : gitCommands)
    if (checkedStatus) setChecked(true)
    if (verified && !done) {
      setDone(true)
      onDone()
    }
    const lines = next.scrollback.slice(session.scrollback.length + promptLines(session, session.input).length)
    setSaid(lines.map(lineText).join('\n'))
    setSession(next)
  }

  // The words to tap: the step in hand, or a few safe looks around.
  const chips = !narrow ? [] : github && step < 3 ? [AUTH_COMMANDS[step as 0 | 1 | 2]] : ['pwd', 'ls']
  const terminal = <Terminal key="terminal" session={session} said={said} chips={chips} where={where(session.shell)} runLabel={text.run} onSession={setSession} onEnter={run} phone={narrow} whole={narrow} />

  const choices = (
    <fieldset className="shell-options">
      <legend className="sr-only">{text.shellLabel}</legend>
      <h2 id="setup-panel">{text.shellHelp}</h2>
      <div className="setup-list">
        {SHELLS.map((id) => (
          <label className="shell-option" key={id}>
            <input type="radio" name="starter-shell" checked={id === shell} onChange={() => choose(id)} />
            <span><b>{text.shellOptions[id].name}</b><small>{text.shellOptions[id].detail}</small></span>
            <code aria-hidden="true">{strings.terminal.symbols[id]}</code>
          </label>
        ))}
      </div>
    </fieldset>
  )
  const authList = (
    <ol className="setup-list auth-steps">
      {AUTH_COMMANDS.map((command, index) => (
        <li key={text.authSteps[index]} aria-current={index === step ? 'step' : undefined} data-complete={index < step || undefined}>
          <span className="auth-mark" aria-hidden="true">{index < step ? <Icon name="tick" /> : index + 1}</span>
          <b>{text.authSteps[index]}{index < step && <span className="sr-only"> {text.complete}</span>}</b>
          <code>{command}</code>
          {narrow && index === step && <p className="setup-cue">{text.cues[index as 0 | 1 | 2]}</p>}
        </li>
      ))}
    </ol>
  )
  const back = github && terminalHref ? <a className="button" href={terminalHref}>{text.back}</a> : null
  const skip = !github && !settings ? <a className="button" href={exitHref}>{text.skipSetup}</a> : null
  const forward = github ? (
    <a className={done ? 'button primary' : 'button'} href={exitHref}>{done ? exitLabel : text.skip}</a>
  ) : (
    <a className="button primary" href={settings ? exitHref : githubHref} onClick={() => onShell(shell)}>{settings ? text.done : text.continue}</a>
  )

  // Mia's first-visit note: what setup is and that it is only practice. A sheet on every screen size.
  const introCard = intro && (
    <Dialog label={text.intro.title} closeLabel={strings.note.close} onClose={() => setIntro(false)} className="card level-note">
      <p className="note-band">
        <span>{text.intro.band}</span>
        <span>{text.chapter}</span>
      </p>
      <div className="note-title">
        <h2>{text.intro.title}</h2>
      </div>
      <div className="from">
        <div className="bubble">
          <small>{strings.note.from}</small>
          <p>{text.intro.note}</p>
        </div>
      </div>
      <NewWords words={text.intro.words(levelNumber(PUSH_LEVEL))} />
      <div className="done-when">
        <ul>
          {text.intro.steps.map((line, at) => (
            <li key={line}>
              <span className="note-mark" aria-hidden="true">{at + 1}</span>
              {line}
            </li>
          ))}
        </ul>
      </div>
      <div className="card-foot">
        <button type="button" className="button primary wide" data-autofocus onClick={() => setIntro(false)}>{text.intro.start}</button>
        <a className="text-link setup-intro-skip" href={exitHref}>{text.skipSetup}</a>
      </div>
      </Dialog>
  )

  if (narrow) {
    const phoneChoices = (
      <div className="setup-pick" role="radiogroup" aria-label={text.phoneAsk}>
        <div className="setup-seg">
          {SHELLS.map((id) => (
            <label key={id}>
              <input type="radio" name="starter-shell" className="sr-only" checked={id === shell} onChange={() => choose(id)} />
              {text.shellShort[id]}
            </label>
          ))}
        </div>
        <p className="setup-note">{text.shellOptions[shell].detail}</p>
      </div>
    )
    const skipLabel = github ? (done || settings ? null : text.skip) : settings ? null : text.skipSetup
    const sub = github ? text.noPassword : settings ? null : text.then
    const previous = github && !settings ? terminalHref : undefined
    return (
      <div className="app is-setup">
        <PhoneBar progress={{ xp, streak }} theme={theme} onTheme={onTheme} logbookHref="#/logbook" backHref={github && terminalHref ? terminalHref : exitHref} title={<span className="phone-title">{strings.phone.setup}</span>}
          extra={skipLabel && <a className="setup-skip" href={exitHref} aria-label={skipLabel}>{text.skipShort}</a>} />
        {/* One card per step, framed like the What the what! cards: what it is, the task, the terminal, the way on. */}
        <main className="phone-setup">
          <div className="setup-frame">
            <div className={github ? 'setup-head tone-3' : 'setup-head tone-1'}>
              <span className="pic-box" aria-hidden="true"><PixelIcon name={github ? 'laptop' : 'terminal'} /></span>
              <div>
                <h1 ref={heading} tabIndex={-1}>{title}</h1>
                {sub && <p>{sub}</p>}
              </div>
              {!settings && (
                <p className="setup-count">
                  <span className="how-pips" aria-hidden="true"><i className="is-on" /><i className={github ? 'is-on' : undefined} /></span>
                  {text.count(github ? 2 : 1)}
                </p>
              )}
            </div>
            <div className={github ? 'setup-task is-steps' : 'setup-task'}>
              {github ? (
                <>
                  {/* Step 1, done: what was picked, and the way back to change it. */}
                  {previous && (
                    <a className="setup-chosen" href={previous}>
                      <span className="auth-mark" aria-hidden="true"><Icon name="tick" /></span>
                      <b>{text.shellOptions[shell].name}</b>
                      <span>{text.change}</span>
                    </a>
                  )}
                  {/* Once all three are ticked the list gives its room to the answer. */}
                  {!done && authList}
                  <div role="status" className={done ? 'setup-done' : 'sr-only'}>
                    {done ? (
                      <>
                        <b>{text.doneTitle}</b>
                        <p>{text.doneBody(levelNumber(PUSH_LEVEL))}</p>
                      </>
                    ) : text.guidance[step as 0 | 1 | 2]}
                  </div>
                  {fromLevel && <p className="setup-note">{text.restartLevel(levelNumber(PUSH_LEVEL))}</p>}
                </>
              ) : (
                phoneChoices
              )}
            </div>
            {terminal}
            {/* The one button, once it moves you on. */}
            {(!github || done) && <div className="setup-foot">{forward}</div>}
          </div>
        </main>
        {introCard}
      </div>
    )
  }

  return (
    <div className="app is-setup">
      {introCard}
      <Header id={level} xp={xp} streak={streak} theme={theme} onTheme={onTheme} logbookHref="#/logbook" />
      <section className="mission" aria-labelledby="setup-title">
        <div className="mission-copy">
          <div className="mission-head">
            <h1 id="setup-title" ref={heading} tabIndex={-1}>{title}</h1>
          </div>
          {!settings && <p className="brief">{github ? text.githubStory(levelNumber(PUSH_LEVEL)) : text.story}</p>}
        </div>
      </section>
      <main className={`work show-${pane}`}>
        <div className="pane-switch">
          <Tabs
            label={strings.panes.label}
            tabs={[
              { id: 'picture', text: github ? text.stepsTab : text.chooseTab, icon: 'repo' },
              { id: 'terminal', text: strings.panes.terminal, icon: 'term' },
            ]}
            selected={pane}
            prefix="pane"
            onSelect={setPane}
          />
        </div>
        <div id="pane-panel" className="panes">
          {terminal}
          <section key="panel" className="visual" aria-labelledby="setup-panel">
            <div className="view setup-view">
              {github ? (
                <>
                  <h2 id="setup-panel">{text.authHeading}</h2>
                  {authList}
                  {/* Read out after each command; shown once sign-in is confirmed. */}
                  <div role="status" className={done ? 'lb-note is-lesson' : 'sr-only'}>
                    {done ? (
                      <>
                        <p className="lb-note-head"><Icon name="tick" />{text.doneTitle}</p>
                        <p>{text.doneBody(levelNumber(PUSH_LEVEL))}</p>
                      </>
                    ) : text.guidance[step as 0 | 1 | 2]}
                  </div>
                  <p className="setup-note">{text.browser}</p>
                  {fromLevel && <p className="setup-note">{text.restartLevel(levelNumber(PUSH_LEVEL))}</p>}
                </>
              ) : (
                choices
              )}
            </div>
          </section>
        </div>
      </main>
      <footer className="bar setup-bar">
        {back}
        {skip}
        <div className="bar-meter">
          {!settings && (
            <nav className="level-steps" aria-label={text.chapter}>
              <ol>
                <li>
                  <a className={github ? 'step hit is-done' : 'step hit'} aria-current={github ? undefined : 'step'} aria-label={github ? `${text.terminal}, ${text.complete}` : text.terminal} href={terminalHref} data-tip={text.terminal}>
                    {github ? <Icon name="tick" /> : 1}
                  </a>
                </li>
                <li>
                  <a className={done ? 'step hit is-done' : 'step hit'} aria-current={github ? 'step' : undefined} aria-label={done ? `${text.githubStep}, ${text.complete}` : text.githubStep} href={githubHref} data-tip={text.githubStep}>
                    {done ? <Icon name="tick" /> : 2}
                  </a>
                </li>
              </ol>
            </nav>
          )}
        </div>
        {forward}
      </footer>
    </div>
  )
}
