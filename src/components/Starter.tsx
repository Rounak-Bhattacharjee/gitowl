import { useEffect, useRef, useState } from 'react'
import { createFs } from '../engine/fs'
import { gh, GH_LOGGED_OUT } from '../engine/gh'
import { createWorld } from '../engine/git/model'
import { createSession, enter, promptLines, type Session } from '../engine/session'
import { createShell, lineText } from '../engine/shell'
import type { ShellId } from '../engine/types'
import { where } from '../levels/setup'
import { IN_SITE, SITE } from '../levels/story'
import { strings } from '../strings'
import { Terminal } from './Terminal'

const text = strings.starter
const SHELLS: readonly ShellId[] = ['gitbash', 'powershell', 'zsh']
const AUTH_COMMANDS = ['gh auth status', 'gh auth login', 'gh auth status'] as const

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
  onShell: (shell: ShellId) => void
  onDone: () => void
}

export function Starter({ shell, github, settings, terminalHref, githubHref, exitHref, exitLabel, fromLevel, onShell, onDone }: Props) {
  const [session, setSession] = useState(() => practice(shell))
  const [said, setSaid] = useState('')
  const [checked, setChecked] = useState(false)
  const [done, setDone] = useState(false)
  const [picked, setPicked] = useState(github)
  const heading = useRef<HTMLHeadingElement>(null)
  const signedIn = session.shell.git.signedIn.has('github.com')
  const step = done ? 3 : signedIn ? 2 : checked ? 1 : 0
  const chips = github ? (step === 3 ? [] : [AUTH_COMMANDS[step]]) : ['pwd']

  useEffect(() => heading.current?.focus({ preventScroll: true }), [github])

  const choose = (next: ShellId) => {
    onShell(next)
    setSession(practice(next))
    setSaid('')
    setChecked(false)
    setDone(false)
    setPicked(false)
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

  return (
    <>
      <div className="extra-heading">
        {!settings && (
          <ol className="starter-steps" aria-label={text.chapter}>
            <li aria-current={github ? undefined : 'step'}>
              <span>1</span> {text.terminal}
              {picked && github && <><span aria-hidden="true">✓</span><span className="sr-only">{text.complete}</span></>}
            </li>
            <li aria-current={github ? 'step' : undefined}>
              <span>2</span> {text.githubStep}
              {done && <><span aria-hidden="true">✓</span><span className="sr-only">{text.complete}</span></>}
            </li>
          </ol>
        )}
        <h1 ref={heading} className="home-h2" tabIndex={-1}>{github ? text.github : text.terminal}</h1>
        {!settings && <p className="home-lead">{text.story}</p>}
      </div>

      <div className="starter-work">
        <Terminal session={session} said={said} chips={chips} where={where(session.shell)} runLabel={text.run} onSession={setSession} onEnter={run} />
        {github ? (
          <section className="starter-guide" aria-labelledby="auth-heading">
            <h2 id="auth-heading">{text.authHeading}</h2>
            <ol className="auth-steps">
              {AUTH_COMMANDS.map((command, index) => (
                <li key={text.authSteps[index]} aria-current={index === step ? 'step' : undefined} data-complete={index < step || undefined}>
                  <span>{text.authSteps[index]}{index < step && <span className="sr-only"> {text.complete}</span>}</span>
                  <code>{command}</code>
                  {index < step && <span aria-hidden="true">✓</span>}
                </li>
              ))}
            </ol>
            <p className="starter-callout">{text.browser}</p>
          </section>
        ) : (
          <fieldset className="shell-options">
            <legend className="sr-only">{text.shellLabel}</legend>
            <p>{text.shellHelp}</p>
            {SHELLS.map((id) => (
              <label className="shell-option" key={id}>
                <input type="radio" name="starter-shell" checked={id === shell} onChange={() => choose(id)} />
                <span><b>{text.shellOptions[id].name}</b><small>{text.shellOptions[id].detail}</small></span>
                <code aria-hidden="true">{strings.terminal.symbols[id]}</code>
              </label>
            ))}
          </fieldset>
        )}
      </div>

      <div className="extra-actions">
        {github && <p className="starter-feedback" role="status">{text.guidance[step]}{fromLevel && <span>{text.restartLevel}</span>}</p>}
        {github && terminalHref && <a className="text-link" href={terminalHref}>{text.back}</a>}
        {github && !done && <a className="text-link" href={exitHref}>{text.skip}</a>}
        {github && done && <a className="sticker-btn is-primary" href={exitHref}>{exitLabel}</a>}
        {!github && (
          <a className="sticker-btn is-primary" href={settings ? exitHref : githubHref} onClick={() => { onShell(shell); setPicked(true) }}>
            {settings ? text.done : text.continue}
          </a>
        )}
      </div>
    </>
  )
}
