import { useState, type AnimationEvent, type CSSProperties } from 'react'
import { SET_IDS } from '../badges'
import { hasShelf, useShelf } from '../hooks/useShelf'
import type { SetId } from '../levels'
import { LEVEL_ART, NAMED_ART, type Rows } from '../pixelArt'
import type { Progress } from '../progress'
import { strings } from '../strings'
import { pixelPaths } from './PixelIcon'
import { PostCreator } from './PostCreator'

/* A pin is a hexagon of 40 by 46 dots with a picture in its middle: the set's first level, or a padlock for a set that is not made yet. */
const WIDE = 40
const HIGH = 46
const RING = 3
const BOX = `0 0 ${WIDE + 2} ${HIGH + 2}`

const inside = (x: number, y: number) => y >= 0 && y < HIGH && Math.abs(x + 0.5 - WIDE / 2) < Math.min(WIDE / 2, 2 + 2 * Math.min(y, HIGH - 1 - y))
/** How many dots from the edge, counted only as far as the ring goes. */
function depth(x: number, y: number) {
  let deep = 0
  while (deep < RING + 2 && [[deep + 1, 0], [-deep - 1, 0], [0, deep + 1], [0, -deep - 1]].every(([right, down]) => inside(x + right, y + down))) deep++
  return deep
}
/** The hexagon in dots: ink, a ring in the set's colour, ink, and pale paper in the middle. */
function hexagonAt(x: number, y: number) {
  if (!inside(x, y)) return '.'
  const deep = depth(x, y)
  if (deep === 0 || deep === RING + 1) return '#'
  return deep <= RING ? 'o' : 's'
}
const middle = (used: number[]) => (Math.min(...used) + Math.max(...used) + 1) / 2

/** A picture in the middle of the pin, on whatever `under` puts behind it. */
function place(art: Rows, under: (x: number, y: number) => string): Rows {
  const used = art.flatMap((row, y) => [...row].flatMap((cell, x) => (cell === '.' ? [] : [[x, y]])))
  const right = Math.round(WIDE / 2 - middle(used.map(([x]) => x)))
  const down = Math.round(HIGH / 2 - middle(used.map(([, y]) => y)))
  return Array.from({ length: HIGH }, (_, y) =>
    Array.from({ length: WIDE }, (_, x) => {
      const cell = art[y - down]?.[x - right] ?? '.'
      return cell === '.' ? under(x, y) : cell
    }).join(''),
  )
}

const cells = (rows: Rows) => pixelPaths(rows).map(([cell, d]) => <path key={cell} d={d} className={cell === '#' ? 'pa-ink' : `pa-${cell}`} />)
const OUTLINE = pixelPaths(Array.from({ length: HIGH }, (_, y) => Array.from({ length: WIDE }, (_, x) => (inside(x, y) ? '#' : '.')).join('')))[0][1]

// A pin still to win has straight edges: the same hexagon, drawn smaller and smaller.
const CORNERS = [[20, 0], [40, 10], [40, 36], [20, 46], [0, 36], [0, 10]]
const hexagon = (inset: number) => CORNERS.map(([x, y]) => [[x, WIDE], [y, HIGH]].map(([at, size]) => size / 2 + (at - size / 2) * (1 - inset / 20)).join()).join(' ')
const GREY = [[0, 'ink'], [1, 'o'], [RING + 1, 'ink'], [RING + 2, 's']] as const

type Drawn = { won: ReturnType<typeof cells>; open: ReturnType<typeof cells> }
const draw = (art: Rows): Drawn => ({ won: cells(place(art, hexagonAt)), open: cells(place(art, () => '.')) })
const PINS = { rookie: draw(LEVEL_ART[1]), pro: draw(LEVEL_ART[9]), master: draw(NAMED_ART.padlock) }

const LAYERS = [8, 7, 6, 5, 4, 3, 2, 1].map((layer) => layer / 8)
const SPARKS = [1, 2, 3, 4]

/** A thick pin over its shadow. Only a won one is in colour, has a back and can turn. Decorative: the words under it say it all. */
function ThickPin({ of, won }: { of: Drawn; won: boolean }) {
  const face = won ? (
    <>
      <path d={OUTLINE} className="pa-ink" />
      {of.won}
    </>
  ) : (
    <>
      {GREY.map(([inset, tone]) => <polygon key={inset} points={hexagon(inset)} className={`pa-${tone}`} />)}
      <g shapeRendering="crispEdges">{of.open}</g>
    </>
  )
  return (
    <span className="np-stand" aria-hidden="true">
      <span className="np-drop">
        <span className="np-turn">
          {LAYERS.map((layer) => (
            <svg key={layer} viewBox={BOX} className="np-side" style={{ '--z': layer } as CSSProperties} focusable="false">
              {won ? <path d={OUTLINE} transform="translate(1 1)" /> : <polygon points={hexagon(0)} transform="translate(1 1)" />}
            </svg>
          ))}
          {won && <i className="np-edge" />}
          {won && (
            <svg viewBox={BOX} className="np-back" focusable="false">
              <g transform="translate(1 1)">{face}</g>
            </svg>
          )}
          <svg viewBox={BOX} className="np-face" focusable="false">
            <g transform="translate(1 1)">{face}</g>
          </svg>
        </span>
      </span>
      {won && SPARKS.map((spark) => <i key={spark} className="np-spark" />)}
      <span className="np-shade" />
    </span>
  )
}

// Where the confetti comes to rest, as [across %, down %], clear of words and pins. From 64rem down the pins fill the width, so it stays above and below.
const CONFETTI = {
  wide: [[6, 16], [14, 48], [9, 78], [22, 30], [18, 90], [28, 9], [38, 93], [62, 7], [72, 88], [78, 28], [86, 12], [93, 44], [82, 62], [90, 82], [3, 62], [97, 22], [50, 97], [21, 66], [66, 95]],
  narrow: [[6, 4], [20, 8], [34, 2], [50, 7], [66, 3], [80, 9], [92, 4], [6, 93], [22, 97], [38, 92], [56, 97], [74, 93], [90, 97]],
}

const onAnimationEnd = (event: AnimationEvent<HTMLLIElement>) => {
  if (event.animationName === 'np-turn') event.currentTarget.classList.remove('go')
}

/** The pin shelf of the homepage and the Logbook: a won pin is the button that opens the post creator, a grey one says how far there is to go.
 *  Pins and confetti drop once, when the shelf scrolls into view; the styles leave that out under reduced motion. */
export function Pins({ progress }: { progress: Progress }) {
  return hasShelf(progress) ? <Shelf progress={progress} /> : null
}

function Shelf({ progress }: { progress: Progress }) {
  const text = strings.badge
  const [sharing, setSharing] = useState<SetId>()
  const { arrival, list, earned, lead, state } = useShelf(progress)
  const words = (name: string, below: string) => (
    <span className="np-words">
      <b>{name}</b>
      <span className="np-state">{below}</span>
    </span>
  )
  return (
    <section className={`np ${arrival}`} aria-labelledby="pin-shelf-heading">
      {earned.length > 0 &&
        Object.entries(CONFETTI).map(([where, spots]) => (
          <span key={where} className={`np-bits is-${where}`} aria-hidden="true">
            {spots.map(([x, y], at) => <i key={at} style={{ insetInlineStart: `${x}%`, insetBlockStart: `${y}%`, '--n': at } as CSSProperties} />)}
          </span>
        ))}
      <header>
        <h2 id="pin-shelf-heading" className="home-h2">{text.heading}</h2>
        <p className="home-lead">{lead}</p>
      </header>
      <ul ref={list} aria-labelledby="pin-shelf-heading">
        {SET_IDS.map((set, at) => {
          const won = earned.includes(set)
          const pin = (
            <>
              <ThickPin of={PINS[set]} won={won} />
              {words(strings.sets.names[set], state(set))}
            </>
          )
          return (
            <li
              key={set}
              className={won ? 'is-earned' : 'is-open'}
              data-tone={set === 'pro' ? 'blue' : 'gold'}
              style={{ '--i': at } as CSSProperties}
              onPointerEnter={won ? (event) => event.pointerType === 'mouse' && event.currentTarget.classList.add('go') : undefined}
              onAnimationEnd={onAnimationEnd}
            >
              {won ? (
                <button type="button" className="np-item" aria-haspopup="dialog" aria-label={text.open(set)} onClick={() => setSharing(set)}>
                  {pin}
                </button>
              ) : (
                <div className="np-item">{pin}</div>
              )}
            </li>
          )
        })}
        <li className="is-open" style={{ '--i': SET_IDS.length } as CSSProperties}>
          <div className="np-item">
            <ThickPin of={PINS.master} won={false} />
            {words(strings.sets.master, text.comingSoon)}
          </div>
        </li>
      </ul>
      {/* its room is there from the start, so the page does not move when the first pin is won */}
      <p className="np-hint" data-unseen={earned.length === 0 || undefined}>
        <span className="wide">{text.click}</span>
        <span className="phone">{text.tap}</span>
      </p>
      {sharing && <PostCreator key={sharing} set={sharing} onClose={() => setSharing(undefined)} />}
    </section>
  )
}
