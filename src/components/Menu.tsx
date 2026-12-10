import { useRef, useState, type MouseEvent } from 'react'
import type { Theme } from '../progress'
import { strings } from '../strings'
import { Dialog } from './Dialog'
import { Icon } from './Icon'

type Props = {
  theme: Theme
  onTheme: () => void
  logbookHref: string
  /** The page on screen, marked in the list. */
  page?: 'learn' | 'logbook'
  action?: { label: string; ariaLabel?: string; onClick: () => void }
}

/** Phone and tablet: one button, and the same sheet of links on every page. */
export function Menu({ theme, onTheme, logbookHref, page, action }: Props) {
  const [open, setOpen] = useState(false)
  const text = strings.menu
  const button = useRef<HTMLButtonElement>(null)
  // Closing hands focus back to the button that opened the sheet.
  const close = () => {
    setOpen(false)
    requestAnimationFrame(() => button.current?.focus({ preventScroll: true }))
  }
  const links = [
    { href: '#path', label: strings.home.navLevels },
    { href: '#how', label: strings.home.navHow },
    { href: '#/learn', label: strings.learn.title, here: page === 'learn' },
    { href: logbookHref, label: strings.logbook.title, here: page === 'logbook' },
    { href: '#/learn/faq', label: strings.learn.faq.heading },
  ]
  // Replacing the sheet's history entry keeps Back going to the page you came from.
  const go = (event: MouseEvent, href: string) => {
    event.preventDefault()
    setOpen(false)
    location.replace(href)
  }
  return (
    <>
      <button ref={button} type="button" className="bar-icon menu-button" aria-label={text.title} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="levels" />
      </button>
      {open && (
        <Dialog label={text.title} closeLabel={text.close} onClose={close} className="card menu-sheet" back>
          <h2>{text.title}</h2>
          <nav aria-label={strings.home.nav}>
            <ul>
              {links.map((link) => (
                <li key={link.label}>
                  <a className="menu-row" href={link.href} aria-current={link.here ? 'page' : undefined} onClick={(event) => go(event, link.href)}>
                    {link.label}
                  </a>
                </li>
              ))}
              <li>
                <button type="button" className="menu-row" onClick={onTheme}>
                  {theme === 'dark' ? strings.header.light : strings.header.dark}
                  <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
                </button>
              </li>
            </ul>
          </nav>
          {action && (
            <button
              type="button"
              className="button primary"
              aria-label={action.ariaLabel}
              onClick={() => {
                setOpen(false)
                action.onClick()
              }}
            >
              {action.label}
            </button>
          )}
        </Dialog>
      )}
    </>
  )
}
