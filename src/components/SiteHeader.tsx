import type { Progress, Theme } from '../progress'
import { strings } from '../strings'
import { Icon } from './Icon'
import { REPO_URL } from './Header'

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
  /** The level named in the Stuck? issue. */
  stuckLevel?: number
}

/** Theme, XP and streak, the same on every page, levels included. */
export function BarStats({ progress, theme, onTheme }: Pick<Props, 'progress' | 'theme' | 'onTheme'>) {
  const text = strings.home
  const themeLabel = theme === 'dark' ? strings.header.light : strings.header.dark
  return (
    <>
      <button type="button" className="bar-icon theme-button" aria-label={themeLabel} title={themeLabel} onClick={onTheme}>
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
    </>
  )
}

/** Opens a prefilled GitHub issue. Only the level number goes into it; nothing the player typed. */
export function StuckLink({ level }: { level: number }) {
  const text = strings.header
  return (
    <a className="stuck-link" href={`${REPO_URL}/issues/new?title=${encodeURIComponent(text.stuckTitle(level))}`} target="_blank" rel="noreferrer" aria-label={text.stuckLabel}>
      <Icon name="help" />
      <span>{text.stuck}</span>
    </a>
  )
}

/** The one bar every page wears: logo home, the same links, theme, XP and streak, Stuck?. */
export function SiteHeader({ page, progress, theme, onTheme, action, logbookHref = '#/logbook', stuckLevel = 1 }: Props) {
  const text = strings.home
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
        <img src="/logo-dark.svg" alt="" width={374} height={128} />
      </a>
      <nav className="home-nav" aria-label={text.nav}>
        {links}
      </nav>
      <div className="home-hud">
        <BarStats progress={progress} theme={theme} onTheme={onTheme} />
        <StuckLink level={stuckLevel} />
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
