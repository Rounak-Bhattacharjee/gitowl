import { useRef, useState, type MouseEvent } from 'react'
import type { Progress, Theme } from '../progress'
import { strings } from '../strings'
import { Dialog } from './Dialog'
import { Icon } from './Icon'

type Props = {
  progress: Pick<Progress, 'xp' | 'streak'>
  theme: Theme
  onTheme: () => void
  logbookHref: string
  /** The page on screen, marked in the list. */
  page?: 'learn' | 'logbook' | 'privacy'
  /** The homepage lists its own sections; every other page offers the way home. */
  home?: boolean
}

/** Phone and tablet: one button, and the same sheet on every page. No header: the pages as raised rows, then XP, streak, theme and close on one line. */
export function Menu({ progress, theme, onTheme, logbookHref, page, home = false }: Props) {
  const [open, setOpen] = useState(false)
  const text = strings.menu
  const button = useRef<HTMLButtonElement>(null)
  // Closing hands focus back to the button that opened the sheet.
  const close = () => {
    setOpen(false)
    requestAnimationFrame(() => button.current?.focus({ preventScroll: true }))
  }
  // Each page keeps its colour wherever it stands in the list.
  const links = [
    ...(home
      ? [
          { href: '#path', label: strings.home.navLevels, tone: 'gold' },
          { href: '#how', label: strings.home.navHow, tone: 'blue' },
        ]
      : [{ href: '#/', label: strings.home.navHome, tone: 'gold' }]),
    { href: '#/learn', label: strings.learn.title, tone: 'pink', here: page === 'learn' },
    { href: logbookHref, label: strings.logbook.title, tone: 'green', here: page === 'logbook' },
    { href: '#/learn/faq', label: strings.learn.faq.heading, tone: 'teal' },
    { href: '#/privacy', label: strings.privacy.title, tone: 'violet', here: page === 'privacy' },
  ]
  // Replacing the sheet's history entry keeps Back going to the page you came from.
  const go = (event: MouseEvent, href: string) => {
    event.preventDefault()
    setOpen(false)
    // Safari carries the entry’s state over to the new page; left there, closing the next sheet would step back off it.
    history.replaceState(null, '')
    location.replace(href)
  }
  const themeLabel = theme === 'dark' ? strings.header.light : strings.header.dark
  return (
    <>
      <button ref={button} type="button" className="bar-icon menu-button" aria-label={text.title} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="menu" />
      </button>
      {open && (
        <Dialog label={text.title} closeLabel={text.close} onClose={close} className="card level-list menu-sheet">
          {/* Opening lands on the list itself, so no row looks picked before you choose one. Tab goes to the first link. */}
          <nav aria-label={strings.home.nav} tabIndex={-1} data-autofocus="">
            <ul>
              {links.map((link) => (
                <li key={link.label} data-tone={link.tone}>
                  <a className="menu-link" href={link.href} aria-current={link.here ? 'page' : undefined} onClick={(event) => go(event, link.href)}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="level-total menu-total">
            <p className="bar-stat is-xp">
              <Icon name="coin" />
              <span className="sr-only">{`${strings.header.xp} ${strings.home.count(progress.xp)}`}</span>
              <span aria-hidden="true">{strings.home.short(progress.xp)}</span>
            </p>
            <p className="bar-stat is-streak">
              <Icon name="fire" />
              <span className="sr-only">{`${strings.header.streak} ${strings.home.count(progress.streak)}`}</span>
              <span aria-hidden="true">{strings.home.short(progress.streak)}</span>
            </p>
            <button type="button" className="icon-button menu-theme" aria-label={themeLabel} title={themeLabel} onClick={onTheme}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
