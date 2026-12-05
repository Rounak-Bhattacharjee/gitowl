import { useState } from 'react'
import { strings } from '../strings'

/** The one looping animation on the page. A pause / play button stops it, and reduced motion keeps it still.
 *  The button keeps one name and says pressed or not, so screen readers hear "Pause the scrolling strip, pressed". */
export function Strip() {
  const text = strings.home.strip
  const [paused, setPaused] = useState(false)
  const items = text.items.map((item) => (
    <li key={item}>
      {item}
      <i aria-hidden="true" />
    </li>
  ))
  return (
    <section className={paused ? 'strip is-paused' : 'strip'} aria-label={text.label}>
      <div className="strip-track">
        <ul className="strip-run">{items}</ul>
        {/* A second copy makes the loop seamless; screen readers hear the list once. */}
        <ul className="strip-run" aria-hidden="true">
          {items}
        </ul>
      </div>
      <button type="button" className="strip-pause" aria-pressed={paused} aria-label={text.pauseLabel} title={paused ? text.playLabel : text.pauseLabel} onClick={() => setPaused(!paused)}>
        <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          {paused ? <path d="M4.5 2.5v11l9-5.5z" /> : <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" />}
        </svg>
      </button>
    </section>
  )
}
