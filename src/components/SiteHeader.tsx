import { useEffect, useState } from 'react'
import type { Progress, Theme } from '../progress'
import { isNarrow } from '../hooks/useBackClose'
import { strings } from '../strings'
import { Icon } from './Icon'
import { Menu } from './Menu'
import { SkipLink } from './SkipLink'

export const FAQ_ROUTE = '#/learn/faq'

export type SitePage = 'home' | 'learn' | 'logbook' | 'privacy' | 'setup' | 'level' | 'missing'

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

/** The "?" in every header: the questions on What the what!. */
export function HelpLink() {
  const label = strings.learn.faq.heading
  return (
    <a className="bar-icon help-link" href={FAQ_ROUTE} aria-label={label} title={label}>
      <Icon name="help" />
    </a>
  )
}

/** Not design values: how far a scroll has to travel before the header reacts, so a twitch does nothing. A finger needs more before it returns. */
const SCROLL_SLACK = 8
const TOUCH_RETURN = 32

/** Away while reading down the page, back after a small scroll up, and always there at the top. */
function useScrolledAway() {
  const [away, setAway] = useState(false)
  const [atTop, setAtTop] = useState(true)
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      // Clamped, so the bounce past either end of the page is not read as a change of direction.
      const end = document.documentElement.scrollHeight - window.innerHeight
      const now = Math.min(Math.max(window.scrollY, 0), end)
      const height = document.querySelector<HTMLElement>('.head-dock')?.offsetHeight ?? 0
      // A finger flings the page: have the bar back before its own space comes into view.
      const top = now < height * (isNarrow() ? 2 : 1)
      setAtTop(top)
      // More than a screen in one go is a link jumping to a section, not reading down: the bar stays (owner's iPhone recording, 2026-12-24).
      if (Math.abs(now - last) > window.innerHeight) {
        setAway(false)
        last = now
        return
      }
      const needed = now < last && isNarrow() ? TOUCH_RETURN : SCROLL_SLACK
      if (!top && Math.abs(now - last) < needed) return
      setAway(!top && now > last)
      last = now
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return { away, atTop }
}

/** The one bar every page wears: logo home, the same links, theme, XP and streak, Stuck?. */
export function SiteHeader({ page, progress, theme, onTheme, action, logbookHref = '#/logbook' }: Props) {
  const text = strings.home
  const { away, atTop } = useScrolledAway()
  const home = page === 'home'
  const links = (
    <ul>
      {/* The homepage scrolls to its levels; every other page offers the way home instead. */}
      <li>{home ? <a href="#path">{text.navLevels}</a> : <a href="#/">{text.navHome}</a>}</li>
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
    <div className="home-wrap head-dock" data-away={away || undefined} data-top={atTop || undefined}>
      <SkipLink />
      <header className="home-bar">
        <a className="home-logo" href="#/" aria-label={text.homeLabel} aria-current={home ? 'page' : undefined}>
          <img src="/logo-dark.webp" alt="" width={374} height={128} decoding="sync" />
        </a>
        <nav className="home-nav" aria-label={text.nav}>
          {links}
        </nav>
        <div className="home-hud">
          <BarStats progress={progress} theme={theme} onTheme={onTheme} />
          <HelpLink />
          {action && (
            <button type="button" className="bar-play" aria-label={action.ariaLabel} onClick={action.onClick}>
              {action.label}
            </button>
          )}
          <Menu progress={progress} theme={theme} onTheme={onTheme} logbookHref={logbookHref} home={home} page={page === 'learn' || page === 'logbook' || page === 'privacy' ? page : undefined} />
        </div>
        {/* Phones hide the inline links above and show them here, on a row of their own under the bar. */}
        <nav className="home-subnav" aria-label={text.nav}>
          {links}
        </nav>
      </header>
    </div>
  )
}
