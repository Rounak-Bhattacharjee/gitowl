import { useState, type AnimationEvent, type CSSProperties } from 'react'
import { SET_IDS } from '../badges'
import { hasShelf, useShelf } from '../hooks/useShelf'
import type { SetId } from '../levels'
import type { Progress } from '../progress'
import { strings } from '../strings'
import { Confetti } from './Confetti'
import { PinStand } from './PinStand'
import { PostCreator } from './PostCreator'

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

/** The Logbook's pin shelf. The homepage has the new look, see Pins.tsx; what both say comes from useShelf. */
export function PinShelf({ progress }: { progress: Progress }) {
  return hasShelf(progress) ? <Shelf progress={progress} /> : null
}

/** Every set's pin: an earned one is the button that opens the post creator, the rest show how far there is to go.
 *  The pins and the confetti drop once, when the shelf scrolls into view; the styles leave that out under reduced motion. */
function Shelf({ progress }: { progress: Progress }) {
  const text = strings.badge
  const [sharing, setSharing] = useState<SetId>()
  const { arrival, list, earned, lead, state } = useShelf(progress)

  return (
    <section className={`pin-shelf ${arrival}`} aria-labelledby="pin-shelf-heading">
      {earned.length > 0 && <Confetti sets={Object.entries(CONFETTI).map(([className, spots]) => ({ className, spots }))} />}
      <header>
        <h2 id="pin-shelf-heading" className="home-h2">{text.heading}</h2>
        <p className="home-lead">{lead}</p>
      </header>
      <ul ref={list} aria-labelledby="pin-shelf-heading">
        {SET_IDS.map((set, at) => {
          const won = earned.includes(set)
          const face = (
            <>
              <PinStand set={set} won={won} />
              <b>{strings.sets.names[set]}</b>
              <span className="pin-state">{state(set)}</span>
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
