import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { ShellId } from '../engine/types'
import { sampleRun } from '../home'
import { levels } from '../levels'
import { strings } from '../strings'
import { Row } from './Terminal'

const text = strings.learn
const GIT_INSTALL = {
  windows: 'https://git-scm.com/install/win',
  mac: 'https://git-scm.com/install/mac',
  linux: 'https://git-scm.com/install/linux',
} as const
const HOST_DOCS = {
  github: { install: 'https://cli.github.com/', connect: 'https://docs.github.com/en/github-cli/github-cli/authenticating-with-github-cli' },
  gitlab: { install: 'https://gitlab.com/gitlab-org/cli/-/blob/main/docs/installation_options.md', connect: 'https://docs.gitlab.com/cli/authentication/' },
} as const
const HOST_INSTALL = {
  github: { windows: 'winget install --id GitHub.cli --source winget', mac: 'brew install gh' },
  gitlab: { windows: 'winget install glab.glab', mac: 'brew install glab' },
} as const
const EDIT_HOURS = 'echo Sunday hours: 8 to 2 > hours.txt'
const SAVE_HOURS = ['git add hours.txt', 'git commit -m "Update Sunday hours"', 'git log --oneline -1']

function Commands({ lines }: { lines: readonly string[] }) {
  return <pre className="mini-term"><code>{lines.join('\n')}</code></pre>
}

function show(heading: HTMLHeadingElement | null) {
  heading?.focus({ preventScroll: true })
  heading?.scrollIntoView({ block: 'start' })
}

function InstallationGuide({ heading }: { heading: RefObject<HTMLHeadingElement | null> }) {
  const [os, setOs] = useState<keyof typeof GIT_INSTALL>(() => {
    if (/Windows/i.test(navigator.userAgent)) return 'windows'
    if (/Macintosh/i.test(navigator.userAgent)) return 'mac'
    return /Linux/i.test(navigator.userAgent) && !/Android/i.test(navigator.userAgent) ? 'linux' : 'windows'
  })
  const [host, setHost] = useState<keyof typeof text.host>('github')
  const system = text.os[os]
  const service = text.host[host]
  const docs = host === 'bitbucket' ? undefined : HOST_DOCS[host]
  const installCommand = host !== 'bitbucket' && os !== 'linux' ? HOST_INSTALL[host][os] : undefined
  const connectHref = docs?.connect ?? `https://support.atlassian.com/bitbucket-cloud/docs/set-up-personal-ssh-keys-on-${os === 'mac' ? 'macos' : os}/`

  return (
    <section className="learn-section" aria-labelledby="learn-install">
      <h2 id="learn-install" ref={heading} className="home-h2" tabIndex={-1}>{text.install}</h2>
      <div className="learn-install">
        <section aria-labelledby="learn-git-install">
          <h3 id="learn-git-install">{text.gitInstall}</h3>
          <p><code>git --version</code> {text.firstCheck}</p>
          <label className="learn-choice">
            <span>{text.osLabel}</span>
            <select value={os} onChange={(event) => setOs(event.target.value as typeof os)}>
              {Object.entries(text.os).map(([key, item]) => <option key={key} value={key}>{item.name}</option>)}
            </select>
          </label>
          <p>{system.steps}</p>
          {system.commands.length > 0 && <Commands lines={system.commands} />}
          {os === 'linux' && <><p>{text.os.linux.fedora}</p><Commands lines={['sudo dnf install git']} /></>}
          <p>{text.verifyGit} <code>git --version</code>.</p>
          <a className="text-link" href={GIT_INSTALL[os]}>{text.installDocs(system.name)}</a>
        </section>
        <section aria-labelledby="learn-connect">
          <h3 id="learn-connect">{text.connect}</h3>
          <p>{text.chooseHost}</p>
          <label className="learn-choice">
            <span>{text.hostLabel}</span>
            <select value={host} onChange={(event) => setHost(event.target.value as typeof host)}>
              {Object.entries(text.host).map(([key, item]) => <option key={key} value={key}>{item.name}</option>)}
            </select>
          </label>
          <p>{service.setup}</p>
          {installCommand && <><p>{os === 'mac' ? text.homebrew : text.winget}</p><Commands lines={[installCommand]} /></>}
          {docs && 'install' in service && <a className="text-link" href={docs.install}>{service.install}</a>}
          <Commands lines={service.commands} />
          <a className="text-link" href={connectHref}>{service.docs}</a>
        </section>
      </div>
    </section>
  )
}

export function Learn({ shell, onPlay }: { shell: ShellId; onPlay: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const gitHeading = useRef<HTMLHeadingElement>(null)
  const installHeading = useRef<HTMLHeadingElement>(null)
  const [ranPwd, setRanPwd] = useState(false)
  const [gitStep, setGitStep] = useState(0)
  const terminalLines = useMemo(() => ranPwd ? sampleRun(levels[0], shell, ['pwd']) : [], [ranPwd, shell])
  const gitLines = useMemo(() => gitStep ? sampleRun(levels[3], shell, gitStep === 1 ? [EDIT_HOURS] : [EDIT_HOURS, ...SAVE_HOURS]) : [], [gitStep, shell])

  useEffect(() => heading.current?.focus({ preventScroll: true }), [])

  return (
    <>
      <div className="extra-heading">
        <h1 ref={heading} className="home-h2" tabIndex={-1}>{text.title}</h1>
        <p className="home-lead">{text.lead}</p>
      </div>
      <section className="learn-section" aria-labelledby="learn-terminal">
        <p className="learn-step">{text.step(1)}</p>
        <h2 className="home-h2" id="learn-terminal">{strings.concepts.terminal.title}</h2>
        <div className="learn-example">
          <div className="extra-heading">{strings.concepts.terminal.body.map((line) => <p key={line}>{line}</p>)}</div>
          <div className="extra-heading">
            <pre className="mini-term">{ranPwd ? terminalLines.map((line, index) => <span key={index}><Row line={line} />{'\n'}</span>) : `${strings.terminal.symbols[shell]} pwd`}</pre>
            <p className="learn-feedback" role="status">{ranPwd ? text.terminalResult : ''}</p>
            <div className="learn-actions">
              <button type="button" className="sticker-btn" onClick={() => setRanPwd(true)}>{text.terminalAction}</button>
              <button type="button" className="text-link" onClick={() => show(gitHeading.current)}>{text.toGit}</button>
            </div>
          </div>
        </div>
      </section>
      <section className="learn-section" aria-labelledby="learn-git">
        <p className="learn-step">{text.step(2)}</p>
        <h2 className="home-h2" ref={gitHeading} id="learn-git" tabIndex={-1}>{text.gitTitle}</h2>
        <div className="learn-example">
          <div className="extra-heading">{strings.concepts.git.body.map((line) => <p key={line}>{line}</p>)}</div>
          <div className="extra-heading">
            <pre className="mini-term">{gitStep ? gitLines.map((line, index) => <span key={index}><Row line={line} />{'\n'}</span>) : 'hours.txt'}</pre>
            <p className="learn-feedback" role="status">{gitStep === 1 ? text.changed : gitStep === 2 ? text.saved : ''}</p>
            <div className="learn-actions">
              <button type="button" className="sticker-btn" onClick={() => setGitStep(gitStep === 2 ? 0 : gitStep + 1)}>
                {gitStep === 0 ? text.change : gitStep === 1 ? text.save : text.tryAgain}
              </button>
              <button type="button" className="text-link" onClick={() => show(installHeading.current)}>{text.toSetup}</button>
            </div>
          </div>
        </div>
      </section>
      <InstallationGuide heading={installHeading} />
      <div className="extra-actions">
        <a href="#/" className="text-link">{strings.logbook.backHome}</a>
        <button type="button" className="sticker-btn is-primary" onClick={onPlay}>{text.play}</button>
      </div>
    </>
  )
}
