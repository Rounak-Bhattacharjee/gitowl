import { useId } from 'react'
import { strings } from '../strings'
import { REPO_URL } from './Header'
import { FAQ_ROUTE } from './SiteHeader'

/** The one footer every page ends with. Levels leads to the homepage list from anywhere; How it works shows only there.
 *  Two link groups, each a nav named by its visible label; Privacy sits with the small print. */
export function SiteFooter({ home = false, logbookHref = '#/logbook' }: { home?: boolean; logbookHref?: string }) {
  const text = strings.home
  const id = useId()
  return (
    <footer className="home-end home-foot">
      <div className="home-wrap">
        <div className="foot-top">
          <div className="foot-brand">
            <img src="/logo-dark.webp" alt="GitOwl" width={374} height={128} />
            <p>{text.headline}</p>
          </div>
          <nav className="foot-group" aria-labelledby={`${id}-game`}>
            <p className="foot-label" id={`${id}-game`}>
              {text.footer.game}
            </p>
            <ul>
              <li>
                <a href="#path">{text.navLevels}</a>
              </li>
              {home && (
                <li>
                  <a href="#how">{text.navHow}</a>
                </li>
              )}
              <li>
                <a href={logbookHref}>{strings.logbook.title}</a>
              </li>
              <li>
                <a href="#/learn">{strings.learn.title}</a>
              </li>
            </ul>
          </nav>
          <nav className="foot-group" aria-labelledby={`${id}-help`}>
            <p className="foot-label" id={`${id}-help`}>
              {text.footer.help}
            </p>
            <ul>
              <li>
                <a href={FAQ_ROUTE}>{strings.learn.faq.heading}</a>
              </li>
              <li>
                <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
                  {text.footer.source}
                  <span className="foot-out" aria-hidden="true">
                    {text.footer.out}
                  </span>
                  <span className="sr-only">{text.footer.newTab}</span>
                </a>
              </li>
            </ul>
          </nav>
        </div>
        <div className="foot-base">
          <p>{text.footer.note}</p>
          <a href="#/privacy">{text.footer.privacy}</a>
        </div>
      </div>
    </footer>
  )
}
