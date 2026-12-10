import type { MouseEvent } from 'react'
import { strings } from '../strings'

/** First stop for the Tab key on every screen. It moves focus itself: a changed "#" would read as a new page. */
export function SkipLink() {
  const skip = (event: MouseEvent) => {
    event.preventDefault()
    // A level kept running behind another page has a main of its own, inside a hidden box.
    const main = [...document.querySelectorAll('main')].find((node) => !node.closest('[hidden]'))
    if (!main) return
    main.tabIndex = -1
    main.focus({ preventScroll: true })
    main.scrollIntoView()
  }
  return (
    <a className="skip" href="#main" onClick={skip}>
      {strings.home.skip}
    </a>
  )
}
