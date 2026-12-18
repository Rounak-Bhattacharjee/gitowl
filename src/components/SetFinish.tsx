import type { CSSProperties } from 'react'
import type { SetId } from '../levels'
import { strings } from '../strings'
import { BITS } from './ClearCard'
import { Dialog } from './Dialog'
import { Pin } from './Pin'

type Props = {
  set: SetId
  /** Missing on the last set there is. */
  onNextSet?: () => void
  onShare: () => void
  onClose: () => void
}

// Fixed, not random: where each twinkle sits around the pin, and where and when each falling square starts.
const SPARKS = [['8%', '22%'], ['84%', '14%'], ['18%', '74%'], ['78%', '68%'], ['4%', '50%'], ['94%', '44%']].map(([left, top], at) => ({ insetInlineStart: left, insetBlockStart: top, '--at': at }) as CSSProperties)
const RAIN = Array.from({ length: 48 }, (_, at) => ({ insetInlineStart: `${(at * 37) % 100}%`, '--at': (at * 11) % 16, '--drift': `${((at * 7) % 9) - 4}rem` }) as CSSProperties)

/** A set is done: the Level clear ticket, turned up. The pin stamps onto a turning sunburst, sparks twinkle round it, and confetti bursts and then rains. */
export function SetFinish({ set, onNextSet, onShare, onClose }: Props) {
  const text = strings.badge
  return (
    <Dialog label={text.finished(set)} closeLabel={text.close} onClose={onClose} className="stage-clear set-finish">
      <div className="slip">
        <p className="slip-band">{text.band(set)}</p>
        <div className="slip-head">
          <div className="finish-hero">
            <span className="finish-rays" aria-hidden="true" />
            <span className="finish-sparks" aria-hidden="true">
              {SPARKS.map((style, index) => (
                <i key={index} style={style} />
              ))}
            </span>
            <div className="pin-stamp">
              <Pin set={set} />
            </div>
          </div>
          <h2 className="clear-title">{text.finished(set)}</h2>
        </div>
        <div className="clear-real">
          <span className="clear-tear" aria-hidden="true" />
        </div>
        <div className="clear-actions">
          {!onNextSet && <p className="clear-last">{text.masterSoon}</p>}
          {onNextSet && (
            <button type="button" className="button primary wide" data-autofocus onClick={onNextSet}>
              {text.nextSet}
            </button>
          )}
          <button type="button" className={onNextSet ? 'sticker-btn' : 'button primary wide'} data-autofocus={onNextSet ? undefined : true} onClick={onShare}>
            {text.shareYours}
          </button>
        </div>
      </div>
      <div className="burst" aria-hidden="true">
        {BITS.map((style, index) => (
          <i key={index} style={style} />
        ))}
      </div>
      <div className="burst rain" aria-hidden="true">
        {RAIN.map((style, index) => (
          <i key={index} style={style} />
        ))}
      </div>
    </Dialog>
  )
}
