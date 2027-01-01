import { Component, type ReactNode } from 'react'
import { NAMED_ART } from '../pixelArt'
import { strings } from '../strings'
import { REPO_URL } from './Header'
import { Icon } from './Icon'
import { StateOpen } from './StateOpen'

export function CrashScreen() {
  const text = strings.states.crash
  // A bar of its own: the site header draws from saved progress, which may be what broke.
  return (
    <div className="state-page home">
      <div className="home-wrap">
        <header className="home-bar">
          <a className="home-logo" href="/" aria-label={strings.home.homeLabel}>
            <img src="/logo-dark.webp" alt="" width={374} height={128} />
          </a>
        </header>
      </div>
      <main className="home-wrap state-main">
        <StateOpen code={text.code} title={text.title} body={text.body} command={text.command} output={text.output} error={text.error} after={text.after} picture={NAMED_ART.clash} alert>
          <button type="button" className="sticker-btn is-primary is-big" onClick={() => location.reload()}>{text.reload}</button>
          <a className="sticker-btn is-big" href="/">{text.home}</a>
          <a className="text-link state-more" href={`${REPO_URL}/issues/new`} target="_blank" rel="noopener noreferrer">
            {text.report}
            <span className="sr-only">{strings.privacy.newTab}</span>
            <Icon name="external" />
          </a>
        </StateOpen>
      </main>
    </div>
  )
}

/** Without this a render error leaves a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <CrashScreen /> : this.props.children
  }
}
