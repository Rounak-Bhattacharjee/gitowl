import { useEffect, useRef, useState } from 'react'
import { createFs } from '../engine/fs'
import { gh, GH_LOGGED_OUT } from '../engine/gh'
import { createWorld } from '../engine/git/model'
import { createSession, enter, promptLines, type Session } from '../engine/session'
import { createShell, lineText } from '../engine/shell'
import type { ShellId } from '../engine/types'
import { where } from '../levels/setup'
import { IN_SITE, SITE } from '../levels/story'
import type { Theme } from '../progress'
import { isNarrow } from '../hooks/useBackClose'
import { strings } from '../strings'
import { Header } from './Header'
import { Icon } from './Icon'
import { Tabs } from './Tabs'
import { Terminal } from './Terminal'

const text = strings.starter
const SHELLS: readonly ShellId[] = ['gitbash', 'powershell', 'zsh']
const AUTH_COMMANDS = ['gh auth status', 'gh auth login', 'gh auth status'] as const

type Pane = 'terminal' | 'picture'

function practice(shell: ShellId): Session {
  const state = createShell(shell, createFs({ [IN_SITE]: null }), SITE, createWorld([], false))
  return { ...createSession(state), scrollback: [[text.welcome]] }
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
  // A phone shows one panel at a time; the choices and steps come first.
  const [pane, setPane] = useState<Pane>('picture')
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
    const next = enter(session, github ? new Map<string, typeof gh>([['gh', (context) => {
      const result = gh(context)
      if (context.args[0] === 'auth' && context.args[1] === 'status') {
        verified = signedIn && !result.errors?.length
        checkedStatus = !signedIn && result.errors?.[0] === GH_LOGGED_OUT
      }
      return result
    }]]) : undefined)
    if (checkedStatus) setChecked(true)
    if (verified && !done) {
      setDone(true)
      onDone()
    }
    const lines = next.scrollback.slice(session.scrollback.length + promptLines(session, session.input).length)
    setSaid(lines.map(lineText).join('\n'))
    setSession(next)
  }

  const narrow = isNarrow()
  const terminal = <Terminal key="terminal" session={session} said={said} chips={narrow && github && step < 3 ? [AUTH_COMMANDS[step as 0 | 1 | 2]] : []} where={where(session.shell)} runLabel={text.run} onSession={setSession} onEnter={run} />

  return (
    <div className="app is-setup">
      <Header id={level} xp={xp} streak={streak} theme={theme} onTheme={onTheme} logbookHref="#/logbook" />
      <section className="mission" aria-labelledby="setup-title">
        <div className="mission-copy">
          <div className="mission-head">
            <h1 id="setup-title" ref={heading} tabIndex={-1}>{title}</h1>
          </div>
          {!settings && <p className="brief">{github ? text.githubStory : text.story}</p>}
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
          {/* Phone and tablet read top to bottom: the choice or the steps, then the terminal. Wide screens keep it first. */}
          {!narrow && terminal}
          <section key="panel" className="visual" aria-labelledby="setup-panel">
            <div className="view setup-view">
              {github ? (
                <>
                  <h2 id="setup-panel">{text.authHeading}</h2>
                  <ol className="setup-list auth-steps">
                    {AUTH_COMMANDS.map((command, index) => (
                      <li key={text.authSteps[index]} aria-current={index === step ? 'step' : undefined} data-complete={index < step || undefined}>
                        <span className="auth-mark" aria-hidden="true">{index < step ? <Icon name="tick" /> : index + 1}</span>
                        <b>{text.authSteps[index]}{index < step && <span className="sr-only"> {text.complete}</span>}</b>
                        <code>{command}</code>
                      </li>
                    ))}
                  </ol>
                  {/* Read out after each command; shown once sign-in is confirmed. */}
                  <div role="status" className={done ? 'lb-note is-lesson' : 'sr-only'}>
                    {done ? (
                      <>
                        <p className="lb-note-head"><Icon name="tick" />{text.doneTitle}</p>
                        <p>{text.doneBody}</p>
                      </>
                    ) : text.guidance[step as 0 | 1 | 2]}
                  </div>
                  <p className="setup-note">{text.browser}</p>
                  {fromLevel && <p className="setup-note">{text.restartLevel}</p>}
                </>
              ) : (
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
              )}
            </div>
          </section>
          {narrow && terminal}
        </div>
      </main>
      <footer className="bar setup-bar">
        {github && terminalHref && <a className="button" href={terminalHref}>{text.back}</a>}
        {!github && !settings && <a className="button" href={exitHref}>{text.skipSetup}</a>}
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
        {github ? (
          <a className={done ? 'button primary' : 'button'} href={exitHref}>{done ? exitLabel : text.skip}</a>
        ) : (
          <a className="button primary" href={settings ? exitHref : githubHref} onClick={() => onShell(shell)}>{settings ? text.done : text.continue}</a>
        )}
      </footer>
    </div>
  )
}
