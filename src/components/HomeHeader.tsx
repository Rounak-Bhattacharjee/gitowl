import type { Theme } from '../progress'
import { strings } from '../strings'
import { Icon } from './Icon'

type Props = {
  xp: number
  streak: number
  theme: Theme
  playLabel: string
  onTheme: () => void
  onPlay: () => void
}

export function HomeHeader({ xp, streak, theme, playLabel, onTheme, onPlay }: Props) {
  const text = strings.home
  const themeLabel = theme === 'dark' ? strings.header.light : strings.header.dark
  return (
    <header className="home-bar">
      <a className="home-logo" href="#/" aria-label={text.homeLabel} aria-current="page">
        <img src="/logo-dark.svg" alt="" width={323} height={126} />
      </a>
      <nav className="home-nav" aria-label={text.nav}>
        <ul>
          <li>
            <a href="#path">{text.navLevels}</a>
          </li>
          <li>
            <a href="#how">{text.navHow}</a>
          </li>
          <li><a href="#/learn">{strings.learn.title}</a></li>
        </ul>
      </nav>
      <div className="home-hud">
        <button type="button" className="bar-icon" aria-label={themeLabel} title={themeLabel} onClick={onTheme}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
        <span className="bar-sep" aria-hidden="true" />
        <p className="bar-stat is-xp" title={strings.header.xp}>
          <Icon name="coin" />
          <span className="sr-only">{`${strings.header.xp} ${text.count(xp)}`}</span>
          <span aria-hidden="true">{text.short(xp)}</span>
        </p>
        <p className="bar-stat is-streak" title={strings.header.streak}>
          <Icon name="fire" />
          <span className="sr-only">{`${strings.header.streak} ${text.count(streak)}`}</span>
          <span aria-hidden="true">{text.short(streak)}</span>
        </p>
        <button type="button" className="bar-play" aria-label={playLabel} onClick={onPlay}>
          {text.play}
        </button>
      </div>
      {/* Phones hide the inline links above and show them here, on a row of their own under the bar. */}
      <nav className="home-subnav" aria-label={text.nav}>
        <ul>
          <li>
            <a href="#path">{text.navLevels}</a>
          </li>
          <li>
            <a href="#how">{text.navHow}</a>
          </li>
          <li><a href="#/learn">{strings.learn.title}</a></li>
        </ul>
      </nav>
    </header>
  )
}
