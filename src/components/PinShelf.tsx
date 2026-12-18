import { useEffect, useRef, useState, type AnimationEvent, type CSSProperties } from 'react'
import { earnedSets, SET_IDS } from '../badges'
import { inSet, levels, type SetId } from '../levels'
import { record, type Progress } from '../progress'
import { strings } from '../strings'
import { Pin } from './Pin'
import { PostCreator } from './PostCreator'

// Copies of the pin stacked behind its face, so it has an edge when it spins.
const LAYERS = [4, 3, 2, 1]

// Where the confetti comes to rest, as [across %, down %] of the section. On a phone the pins fill the width,
// so the squares stay above the heading and below the last line.
const CONFETTI = {
  wide: [[6, 16], [14, 48], [9, 78], [22, 30], [18, 90], [28, 9], [38, 93], [62, 7], [72, 88], [78, 28], [86, 12], [93, 44], [82, 62], [90, 82], [3, 62], [97, 22], [50, 96], [79, 52], [21, 66], [68, 94]],
  phone: [[6, 4], [20, 9], [34, 3], [50, 8], [66, 4], [80, 10], [92, 5], [10, 13], [88, 14], [72, 2], [6, 92], [22, 96], [38, 90], [56, 95], [74, 91], [90, 96]],
}

const twirl = (item: HTMLElement) => item.classList.add('go')
const onAnimationEnd = (event: AnimationEvent<HTMLLIElement>) => {
  if (event.animationName === 'pin-drop' && event.currentTarget.classList.contains('is-earned')) twirl(event.currentTarget)
  if (event.animationName === 'pin-spin') event.currentTarget.classList.remove('go')
}

/** The pin shelf, on the homepage and the Logbook. It stays away until a first level is passed: there is nothing to show before that. */
export function PinShelf({ progress }: { progress: Progress }) {
  return levels.some((level) => record(progress, level.id).passed) ? <Shelf progress={progress} /> : null
}

/** Every set's pin: an earned one is the button that opens the post creator, the rest show how far there is to go.
 *  The pins and the confetti drop once, when the shelf scrolls into view; the styles leave that out under reduced motion. */
function Shelf({ progress }: { progress: Progress }) {
  const text = strings.badge
  const [sharing, setSharing] = useState<SetId>()
  const [arrival, setArrival] = useState(() => (typeof IntersectionObserver === 'undefined' ? '' : 'is-waiting'))
  const list = useRef<HTMLUListElement>(null)
  const earned = earnedSets(progress)
  const passedIn = (set: SetId) => inSet(levels, set).filter((level) => record(progress, level.id).passed).length
  const names = earned.map((set) => strings.sets.names[set])
  const next = SET_IDS.find((set) => !earned.includes(set))
  const left = next ? inSet(levels, next).length - passedIn(next) : 0
  const lead = !next ? text.allWon(names) : earned.length ? text.toNext(names, left, strings.sets.names[next]) : text.toFirst(left, strings.sets.names[next])

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !list.current) return
    const watcher = new IntersectionObserver(
      ([hit]) => {
        if (!hit.isIntersecting) return
        setArrival('is-in')
        watcher.disconnect()
      },
      { threshold: 0.6 },
    )
    watcher.observe(list.current)
    return () => watcher.disconnect()
  }, [])

  return (
    <section className={`pin-shelf ${arrival}`} aria-labelledby="pin-shelf-heading">
      {earned.length > 0 && (
        <div className="pin-confetti" aria-hidden="true">
          {Object.entries(CONFETTI).map(([width, spots]) =>
            spots.map(([x, y], at) => (
              <i key={`${width}-${at}`} className={width} style={{ insetInlineStart: `${x}%`, insetBlockStart: `${y}%`, '--step': (at * 7) % 20 } as CSSProperties} />
            )),
          )}
        </div>
      )}
      <header>
        <h2 id="pin-shelf-heading" className="home-h2">{text.heading}</h2>
        <p className="home-lead">{lead}</p>
      </header>
      <ul ref={list} aria-labelledby="pin-shelf-heading">
        {SET_IDS.map((set, at) => {
          const won = earned.includes(set)
          const face = (
            <>
              <span className="pin-stand" aria-hidden="true">
                <span className="pin-drop">
                  <span className="pin-spin">
                    {won && LAYERS.map((layer) => (
                      <span key={layer} className="pin-layer" style={{ '--layer': layer } as CSSProperties}>
                        <Pin set={set} small />
                      </span>
                    ))}
                    <Pin set={set} small />
                  </span>
                </span>
                {won && LAYERS.map((spark) => <i key={spark} className="pin-spark" />)}
                <span className="pin-shade" />
              </span>
              <b>{strings.sets.names[set]}</b>
              <span className="pin-state">{won ? text.yours : text.progress(passedIn(set), inSet(levels, set).length)}</span>
            </>
          )
          return (
            <li
              key={set}
              className={won ? 'is-earned' : 'is-locked'}
              style={{ '--i': at } as CSSProperties}
              onPointerEnter={won ? (event) => twirl(event.currentTarget) : undefined}
              onFocus={won ? (event) => twirl(event.currentTarget) : undefined}
              onAnimationEnd={onAnimationEnd}
            >
              {won ? (
                <button type="button" className="pin-open" aria-haspopup="dialog" aria-label={text.open(set)} onClick={() => setSharing(set)}>
                  {face}
                </button>
              ) : (
                face
              )}
            </li>
          )
        })}
        <li className="is-locked" style={{ '--i': SET_IDS.length } as CSSProperties}>
          <span className="pin-stand" aria-hidden="true">
            <span className="pin-drop">
              <span className="pin-blank" />
            </span>
            <span className="pin-shade" />
          </span>
          <b>{strings.sets.master}</b>
          <span className="pin-state">{text.comingSoon}</span>
        </li>
      </ul>
      {earned.length > 0 && (
        <p className="pin-hint">
          <span className="wide">{text.click}</span>
          <span className="phone">{text.tap}</span>
        </p>
      )}
      {sharing && <PostCreator key={sharing} set={sharing} onClose={() => setSharing(undefined)} />}
    </section>
  )
}
