import { strings } from '../strings'
import { REPO_URL } from './Header'

/** The one footer every page ends with. Section links only exist on the homepage; elsewhere they lead there. */
export function SiteFooter({ home = false, stuckLevel = 1 }: { home?: boolean; stuckLevel?: number }) {
  const text = strings.home
  // Only the level number goes into the issue; nothing the player typed.
  const issue = `${REPO_URL}/issues/new?title=${encodeURIComponent(strings.header.stuckTitle(stuckLevel))}`
  return (
    <footer className="home-end home-foot">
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
                  <a href={home ? '#path' : '#/'}>{text.navLevels}</a>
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
                  <a href="#/logbook">{strings.logbook.title}</a>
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
                  <a href={issue} target="_blank" rel="noreferrer">
                    {text.footer.stuck}
                    <span className="sr-only">{text.footer.newTab}</span>
                  </a>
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
