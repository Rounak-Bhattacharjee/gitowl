import { useEffect, useRef } from 'react'
import { strings } from '../strings'
import { REPO_URL } from './Header'
import { FAQ_ROUTE } from './SiteHeader'

/** The one footer every page ends with. Levels leads to the homepage list from anywhere; How it works shows only there. */
export function SiteFooter({ home = false, logbookHref = '#/logbook' }: { home?: boolean; logbookHref?: string }) {
  const text = strings.home
  const foot = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!foot.current || !window.IntersectionObserver) return
    const root = document.documentElement
    const watch = new IntersectionObserver(([entry]) => root.toggleAttribute('data-at-end', entry.isIntersecting))
    watch.observe(foot.current)
    return () => {
      watch.disconnect()
      root.removeAttribute('data-at-end')
    }
  }, [])
  return (
    <footer ref={foot} className="home-end home-foot">
      <div className="home-wrap">
        <div className="foot-top">
          <div className="foot-brand">
            <img src="/logo-dark.svg" alt="GitOwl" width={374} height={128} />
            <p>{text.headline}</p>
          </div>
          <nav className="foot-cols" aria-label={text.footer.nav}>
            <div>
              <h2>{text.footer.game}</h2>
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
                  <a href="#/learn">{strings.learn.title}</a>
                </li>
                <li>
                  <a href={logbookHref}>{strings.logbook.title}</a>
                </li>
              </ul>
            </div>
            <div>
              <h2>{text.footer.project}</h2>
              <ul>
                <li>
                  <a href={REPO_URL} target="_blank" rel="noreferrer">
                    {text.footer.source}
                    <span className="sr-only">{text.footer.newTab}</span>
                  </a>
                </li>
                <li>
                  <a href={`${REPO_URL}/tree/main/public/licenses`} target="_blank" rel="noreferrer">
                    {text.footer.licences}
                    <span className="sr-only">{text.footer.newTab}</span>
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h2>{text.footer.help}</h2>
              <ul>
                <li>
                  <a href={FAQ_ROUTE}>{strings.learn.faq.heading}</a>
                </li>
              </ul>
            </div>
          </nav>
        </div>
        <p className="foot-base">{text.footer.note}</p>
      </div>
    </footer>
  )
}
