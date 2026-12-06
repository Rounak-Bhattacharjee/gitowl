import type { Progress, Theme } from '../progress'
import { strings } from '../strings'
import { Icon } from './Icon'

export type SitePage = 'home' | 'learn' | 'logbook' | 'setup' | 'level'

type Props = {
  page: SitePage
  progress: Pick<Progress, 'xp' | 'streak'>
  theme: Theme
  onTheme: () => void
  /** The page's one primary action in the bar (the homepage's Play). */
  action?: { label: string; ariaLabel?: string; onClick: () => void }
  /** Where the Logbook link goes. A level opens it with its own id so Back returns to that level. */
  logbookHref?: string
}

/** The one bar every page wears: logo home, the same links, theme, XP and streak. */
export function SiteHeader({ page, progress, theme, onTheme, action, logbookHref = '#/logbook' }: Props) {
  const text = strings.home
  const themeLabel = theme === 'dark' ? strings.header.light : strings.header.dark
  const home = page === 'home'
  const links = (
    <ul>
      <li>
        <a href={home ? '#path' : '#/'}>{text.navLevels}</a>
      </li>
      {home && (
        <li>
          <a href="#how">{text.navHow}</a>
        </li>
      )}
      <li>
        <a href="#/learn" aria-current={page === 'learn' ? 'page' : undefined}>{strings.learn.title}</a>
      </li>
      <li>
        <a href={logbookHref} aria-current={page === 'logbook' ? 'page' : undefined}>{strings.logbook.title}</a>
      </li>
    </ul>
  )
  return (
    <header className="home-bar">
      <a className="home-logo" href="#/" aria-label={text.homeLabel} aria-current={home ? 'page' : undefined}>
        <img src="/logo-dark.svg" alt="" width={323} height={126} />
      </a>
      <nav className="home-nav" aria-label={text.nav}>
        {links}
      </nav>
      <div className="home-hud">
        <button type="button" className="bar-icon" aria-label={themeLabel} title={themeLabel} onClick={onTheme}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
        <span className="bar-sep" aria-hidden="true" />
        <p className="bar-stat is-xp" title={strings.header.xp}>
          <Icon name="coin" />
          <span className="sr-only">{`${strings.header.xp} ${text.count(progress.xp)}`}</span>
          <span aria-hidden="true">{text.short(progress.xp)}</span>
        </p>
        <p className="bar-stat is-streak" title={strings.header.streak}>
          <Icon name="fire" />
          <span className="sr-only">{`${strings.header.streak} ${text.count(progress.streak)}`}</span>
          <span aria-hidden="true">{text.short(progress.streak)}</span>
        </p>
        {action && (
          <button type="button" className="bar-play" aria-label={action.ariaLabel} onClick={action.onClick}>
            {action.label}
          </button>
        )}
      </div>
      {/* Phones hide the inline links above and show them here, on a row of their own under the bar. */}
      <nav className="home-subnav" aria-label={text.nav}>
        {links}
      </nav>
    </header>
  )
}
