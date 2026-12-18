import { useState } from 'react'
import { earnedSets } from '../badges'
import { inSet, levels, type SetId } from '../levels'
import type { Progress } from '../progress'
import { strings } from '../strings'
import { Pin } from './Pin'
import { PostCreator } from './PostCreator'

/** The pins earned so far, on the homepage and the Logbook. Each opens the post creator. Nothing until there is one. */
export function PinShelf({ progress }: { progress: Progress }) {
  const text = strings.badge
  const [sharing, setSharing] = useState<SetId>()
  const earned = earnedSets(progress)
  if (!earned.length) return null
  return (
    <>
      <ul className="pin-shelf" aria-label={text.shelf}>
        {earned.map((set) => (
          <li key={set}>
            <span className={`pin-tile is-${set}`}>
              <Pin set={set} small />
            </span>
            <span className="pin-words">
              <b>{text.pinName(set)}</b>
              <span>{text.levels(inSet(levels, set).length)}</span>
            </span>
            <button type="button" className="sticker-btn" aria-haspopup="dialog" aria-label={text.open(set)} onClick={() => setSharing(set)}>
              {text.share}
            </button>
          </li>
        ))}
      </ul>
      {sharing && <PostCreator key={sharing} set={sharing} onClose={() => setSharing(undefined)} />}
    </>
  )
}
