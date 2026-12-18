import type { CSSProperties } from 'react'
import type { SetId } from '../levels'
import { Pin } from './Pin'

// Copies of the pin stacked behind its face, so it has an edge when it spins.
const LAYERS = [4, 3, 2, 1]

/** A pin on its stand, on the shelf and above the name field. A won pin has the edge and the sparks it spins with.
 *  Decorative: the name beside it says which set. */
export function PinStand({ set, won }: { set: SetId; won: boolean }) {
  return (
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
  )
}
