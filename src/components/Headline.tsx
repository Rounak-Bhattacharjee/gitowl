import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { strings } from '../strings'

// Which slogan belongs to which word of the headline; "by" shares the one of "fixing".
const LINES = [[0, 1], [2, 2, 3]] as const

/**
 * The hero headline on two fixed lines. Point at a word and its slogan sticks beside it; a tap does the same.
 * With the keyboard the first one shows while a hero button has the focus. Escape hides it.
 * The slogans are always in the page, so a screen reader reads them without pointing.
 */
export function Headline() {
  const text = strings.home
  const [on, setOn] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const timer = useRef(0)
  const show = (slogan: number | null) => {
    clearTimeout(timer.current)
    setOn(slogan)
  }
  // A moment of grace, so moving from word to word does not blink.
  const hideSoon = () => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOn(null), 200)
  }

  useEffect(() => {
    const hero = box.current?.closest('.hero-copy')
    const focus = (event: Event) => {
      if (event.target instanceof Element && event.target.matches('.hero-actions :focus-visible')) show(0)
    }
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') show(null)
    }
    const outside = (event: globalThis.PointerEvent) => {
      if (event.pointerType !== 'mouse' && !box.current?.contains(event.target as Node)) show(null)
    }
    hero?.addEventListener('focusin', focus)
    hero?.addEventListener('focusout', hideSoon)
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', outside)
    return () => {
      clearTimeout(timer.current)
      hero?.removeEventListener('focusin', focus)
      hero?.removeEventListener('focusout', hideSoon)
      document.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', outside)
    }
  }, [])

  const isMouse = (event: PointerEvent) => event.pointerType === 'mouse'
  return (
    <div ref={box} className="headline">
      <h1 id="hero-heading" className="display">
        {text.headlineLines.map((line, row) => (
          <span key={row} className="line">
            {line.map((word, at) => {
              const slogan = LINES[row][at]
              return (
                <span key={word}>
                  <span
                    className="hl-word"
                    onPointerEnter={(event) => isMouse(event) && show(slogan)}
                    onPointerLeave={(event) => isMouse(event) && hideSoon()}
                    onPointerUp={(event) => !isMouse(event) && show(on === slogan ? null : slogan)}
                  >
                    {word}
                  </span>
                  {(row === 0 || at < line.length - 1) && ' '}
                </span>
              )
            })}
          </span>
        ))}
      </h1>
      <ul className="slogans" aria-label={text.slogansLabel}>
        {text.slogans.map((slogan, index) => (
          <li key={slogan} className="slogan" data-on={on === index || undefined}>
            <span>{slogan}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
