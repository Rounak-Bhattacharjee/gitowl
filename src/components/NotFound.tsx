import { useEffect } from 'react'
import { NAMED_ART } from '../pixelArt'
import type { Progress, Theme } from '../progress'
import { strings } from '../strings'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'
import { StateOpen } from './StateOpen'

/** A long address is cut, so the error line stays readable. It is shown as text, never as markup. */
const SHOWN = 40

type Props = { path: string; progress: Progress; theme: Theme; onTheme: () => void }

export function NotFound({ path, progress, theme, onTheme }: Props) {
  const text = strings.states.missing
  const shown = path.length > SHOWN ? `${path.slice(0, SHOWN)}…` : path
  // On an unknown path every "#/…" link would stay on that path, so leave for the real page.
  useEffect(() => {
    if (location.pathname === '/') return
    const leave = () => location.assign(`/${location.hash}`)
    window.addEventListener('hashchange', leave)
    return () => window.removeEventListener('hashchange', leave)
  }, [])
  return (
    <div className="state-page home">
      <SiteHeader page="missing" progress={progress} theme={theme} onTheme={onTheme} />
      <main id="main" tabIndex={-1} className="home-wrap state-main">
        <StateOpen code={text.code} title={text.title} body={text.body} command={`cd ${shown}`} error={text.error(shown)} picture={NAMED_ART.lost}>
          <a className="sticker-btn is-primary is-big" href="#/">{text.home}</a>
          <a className="sticker-btn is-big" href="#path">{text.levels}</a>
        </StateOpen>
      </main>
      <SiteFooter />
    </div>
  )
}
