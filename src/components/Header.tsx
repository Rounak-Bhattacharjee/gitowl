import { strings } from '../strings'
import { Icon } from './Icon'
import { Menu } from './Menu'
import { BarStats, HelpLink } from './SiteHeader'
import { SkipLink } from './SkipLink'

export const REPO_URL = 'https://github.com/Rounak-Bhattacharjee/gitowl'

import type { Theme } from '../progress'
export type { Theme }

type Props = {
  /** The level on screen. */
  id: number
  xp: number
  streak: number
  theme: Theme
  onTheme: () => void
  /** Setup screens link to the plain Logbook; a level adds its id so Back returns to it. */
  logbookHref?: string
}

/** The same bar as every other page. The level list lives in the bottom bar (beside the title on a phone). */
export function Header({ id, xp, streak, theme, onTheme, logbookHref = `#/logbook/${id}` }: Props) {
  return (
    <>
      <SkipLink />
      <header className="home-bar level-bar">
        <a className="home-logo" href="#/" aria-label={strings.home.homeLabel}>
          {/* The bar is dark in both themes, as on the homepage. */}
          <img src="/logo-dark.webp" alt="" width={374} height={128} decoding="sync" />
        </a>
        <nav className="home-nav" aria-label={strings.home.nav}>
          <ul>
            <li>
              <a href="#/" aria-label={strings.home.navHome} title={strings.home.navHome}>
                <Icon name="home" className="nav-icon" />
                <span className="nav-text">{strings.home.navHome}</span>
              </a>
            </li>
            {/* Words on a wide screen, icons when the bar is narrow. */}
            <li>
              <a href="#/learn" aria-label={strings.learn.title} title={strings.learn.title}>
                <Icon name="learn" className="nav-icon" />
                <span className="nav-text">{strings.learn.title}</span>
              </a>
            </li>
            <li>
              <a id="level-logbook" href={logbookHref} aria-label={strings.logbook.title} title={strings.logbook.title}>
                <Icon name="book" className="nav-icon" />
                <span className="nav-text">{strings.logbook.title}</span>
              </a>
            </li>
          </ul>
        </nav>
        <div className="home-hud hud">
          <BarStats progress={{ xp, streak }} theme={theme} onTheme={onTheme} />
          <HelpLink />
          <Menu progress={{ xp, streak }} theme={theme} onTheme={onTheme} logbookHref={logbookHref} />
        </div>
      </header>
    </>
  )
}
