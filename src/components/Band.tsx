import { useRef, useState, type MouseEvent } from 'react'
import { LEVEL_ART, NAMED_ART, type Rows } from '../pixelArt'
import { strings } from '../strings'
import { CALM, useRoll } from '../hooks/useRoll'
import { Piece } from './Piece'

const text = strings.home.band
const { message, terminal, phone, badge, lock, bulb, graph, eye, undo } = NAMED_ART

const GET: readonly Rows[] = [message, terminal, phone, badge, lock, bulb]
/** Commands the levels use, each with the picture of its level. */
const TYPE: readonly (readonly [string, Rows])[] = [
  ['git add', LEVEL_ART[2]],
  ['git commit', LEVEL_ART[3]],
  ['git switch', LEVEL_ART[5]],
  ['git merge', LEVEL_ART[7]],
  ['git push', LEVEL_ART[8]],
  ['git clone', LEVEL_ART[10]],
  ['git fetch', LEVEL_ART[11]],
  ['git log', graph],
  ['git status', eye],
  ['git reset', undo],
]
const LINES = [
  { kind: 'get', name: text.get, items: text.items.map((label, at) => [label, GET[at]] as const) },
  { kind: 'type', name: text.type, items: TYPE },
]
const WAYS = [-1, 1]
const TONES = ['gold', 'blue', 'green']

function flip(piece: Element | null | undefined) {
  if (!piece?.animate || piece.getAnimations().some((move) => move.id === 'flip')) return
  piece.animate(
    [{ transform: 'translateY(0) rotateY(0)' }, { transform: 'translateY(-10px) rotateY(180deg)', offset: 0.45 }, { transform: 'translateY(0) rotateY(360deg)' }],
    { duration: 620, easing: 'cubic-bezier(.23, 1, .32, 1)', id: 'flip' },
  )
}

/** The rolling band, the one endless motion on the page. It stops under the mouse, at a tap, or with the button the keyboard finds. */
export function Band() {
  const [paused, setPaused] = useState(false)
  const [box, hold] = useRoll(paused, WAYS)
  const finger = useRef(false)

  const poke = (event: MouseEvent) => {
    if (matchMedia(CALM).matches) return
    // A finger cannot rest on the band: a tap stops it, the next one lets it go on.
    if (finger.current) setPaused(!paused)
    flip((event.target as Element).closest('li')?.querySelector('.band-piece'))
  }

  return (
    <section className="band" aria-labelledby="band-heading">
      <div className="home-wrap band-head">
        <h2 id="band-heading" className="home-h2">
          {text.heading}
        </h2>
        <p className="home-lead">{text.lead}</p>
      </div>
      <div
        ref={box}
        className="band-lines"
        onPointerDown={(event) => { finger.current = event.pointerType !== 'mouse' }}
        onPointerEnter={(event) => event.pointerType === 'mouse' && hold(true)}
        onPointerLeave={() => hold(false)}
        onClick={poke}
      >
        {LINES.map(({ kind, name, items }, line) => {
          const words = items.map(([label, rows], at) => (
            <li key={label} data-tone={TONES[(at + line) % TONES.length]}>
              <Piece rows={rows} className="band-piece" />
              <span className="band-label">{label}</span>
            </li>
          ))
          return (
            <div key={kind} className={`band-line is-${kind}`}>
              <div className="band-track">
                <ul className="band-run" aria-label={name}>{words}</ul>
                {/* Two more copies make the loop seamless on a wide screen; screen readers hear the list once. */}
                <ul className="band-run" aria-hidden="true">{words}</ul>
                <ul className="band-run" aria-hidden="true">{words}</ul>
              </div>
            </div>
          )
        })}
      </div>
      <button type="button" className="band-pause" aria-pressed={paused} aria-label={text.pauseLabel} onClick={() => setPaused(!paused)}>
        <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          {paused ? <path d="M4.5 2.5v11l9-5.5z" /> : <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" />}
        </svg>
      </button>
    </section>
  )
}
