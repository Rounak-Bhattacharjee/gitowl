import { useEffect, useRef, useState, type AnimationEvent, type CSSProperties } from 'react'
import { earnedSets, SET_IDS } from '../badges'
import { inSet, levels, type SetId } from '../levels'
import { record, type Progress } from '../progress'
import { strings } from '../strings'
import { Pin } from './Pin'
import { PostCreator } from './PostCreator'

// Copies of the pin stacked behind its face, so it has an edge when it spins.
const LAYERS = [4, 3, 2, 1]

const twirl = (item: HTMLElement) => item.classList.add('go')
const onAnimationEnd = (event: AnimationEvent<HTMLLIElement>) => {
  if (event.animationName === 'pin-drop' && event.currentTarget.classList.contains('is-earned')) twirl(event.currentTarget)
  if (event.animationName === 'pin-spin') event.currentTarget.classList.remove('go')
}

/** Every set's pin, on the homepage and the Logbook: earned ones open the post creator, the rest show how far there is to go.
 *  The pins drop onto the shelf once, when it scrolls into view; the styles leave that out under reduced motion. */
export function PinShelf({ progress }: { progress: Progress }) {
  const text = strings.badge
  const [sharing, setSharing] = useState<SetId>()
  const [arrival, setArrival] = useState(() => (typeof IntersectionObserver === 'undefined' ? '' : 'is-waiting'))
  const list = useRef<HTMLUListElement>(null)
  const earned = earnedSets(progress)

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
      <header>
        <h2 id="pin-shelf-heading" className="home-h2">{text.heading}</h2>
        <p className="home-lead">{text.lead}</p>
      </header>
      <ul ref={list} aria-labelledby="pin-shelf-heading">
        {SET_IDS.map((set, at) => {
          const own = inSet(levels, set)
          const won = earned.includes(set)
          return (
            <li
              key={set}
              className={won ? 'is-earned' : 'is-locked'}
              style={{ '--i': at } as CSSProperties}
              onPointerEnter={won ? (event) => twirl(event.currentTarget) : undefined}
              onFocus={won ? (event) => twirl(event.currentTarget) : undefined}
              onAnimationEnd={onAnimationEnd}
            >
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
              {won ? (
                <button type="button" className="sticker-btn" aria-haspopup="dialog" aria-label={text.open(set)} onClick={() => setSharing(set)}>
                  {text.share}
                </button>
              ) : (
                <span className="pin-state">{text.progress(own.filter((level) => record(progress, level.id).passed).length, own.length)}</span>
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
      {sharing && <PostCreator key={sharing} set={sharing} onClose={() => setSharing(undefined)} />}
    </section>
  )
}
