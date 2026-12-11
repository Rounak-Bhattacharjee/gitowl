import type { ReactNode } from 'react'
import type { Progress, Theme } from '../progress'
import { strings } from '../strings'
import { Icon } from './Icon'
import { Menu } from './Menu'
import { BarStats } from './SiteHeader'
import { SkipLink } from './SkipLink'

type Props = {
  progress: Pick<Progress, 'xp' | 'streak'>
  theme: Theme
  onTheme: () => void
  logbookHref: string
  backHref: string
  /** Replaces the link, for a step inside a page. */
  onBack?: () => void
  title: ReactNode
  /** What sits between the title and the menu. */
  extra?: ReactNode
  /** The line under the bar. */
  children?: ReactNode
}

/** Phone and tablet: the one compact bar of the level and setup screens. It never moves or hides. */
export function PhoneBar({ progress, theme, onTheme, logbookHref, backHref, onBack, title, extra, children }: Props) {
  const text = strings.phone
  return (
    <>
      <SkipLink />
      <header className="phone-top">
        <div className="phone-bar">
          {onBack ? (
            <button type="button" className="bar-icon phone-back" aria-label={text.back} onClick={onBack}>
              <Icon name="down" />
            </button>
          ) : (
            <a className="bar-icon phone-back" href={backHref} aria-label={backHref === '#/' ? text.home : text.back}>
              <Icon name="down" />
            </a>
          )}
          {title}
          {extra}
          <div className="home-hud hud">
            <BarStats progress={progress} theme={theme} onTheme={onTheme} />
            <Menu progress={progress} theme={theme} onTheme={onTheme} logbookHref={logbookHref} />
          </div>
        </div>
        {children}
      </header>
    </>
  )
}
