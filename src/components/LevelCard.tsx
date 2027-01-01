import type { LevelCard as Card } from '../home'
import { LEVEL_ART, STAR_ART } from '../pixelArt'
import { strings } from '../strings'
import { ThickPiece } from './Piece'
import { pixelPaths } from './PixelIcon'

// Every level has its own colour, so no row of cards turns into one block of the same.
export const TONES = ['gold', 'blue', 'green', 'pink', 'teal', 'violet']

const star = Object.fromEntries(pixelPaths(STAR_ART))

/** Three flat stars; a missed one is only an outline. The button's label says the number. */
export const LevelStars = ({ count }: { count: number }) => (
  <span className="lc-stars">
    {[1, 2, 3].map((at) => (
      <svg key={at} className={at <= count ? 'lc-star is-on' : 'lc-star is-off'} viewBox="0 0 11 11" shapeRendering="crispEdges" focusable="false">
        <path className="lc-star-face" d={star.o} />
        <path className="lc-star-edge" d={star['#']} />
      </svg>
    ))}
  </span>
)

/** One level: a single button whose label says the number, name, status and stars. */
export function LevelCard({ card, onOpen }: { card: Card; onOpen: (id: number) => void }) {
  const text = strings.home.path
  const status = text.status[card.status]
  const begun = card.status === 'progress' || (card.status === 'next' && card.started)
  const goals = text.goals(card.goalsMet, card.goalsTotal)
  const extra = card.status === 'done' ? strings.home.ticket.starsLabel(card.stars) : begun ? goals : ''
  const locked = !card.playable
  return (
    <button
      type="button"
      className={`lc is-${card.status}`}
      data-tone={TONES[(card.number - 1) % TONES.length]}
      aria-label={text.label(card.number, card.title, status.toLowerCase(), extra)}
      aria-current={card.status === 'next' ? 'step' : undefined}
      aria-disabled={locked || undefined}
      onClick={locked ? undefined : () => onOpen(card.id)}
    >
      <span className="lc-num" aria-hidden="true">{text.card(card.number)}</span>
      <span className="lc-art" aria-hidden="true">
        <ThickPiece rows={LEVEL_ART[card.id]} className="lc-piece" />
      </span>
      <span className="lc-chapter" aria-hidden="true">{card.chapter}</span>
      <span className="lc-text" aria-hidden="true">
        <span className="lc-title">{card.title}</span>
        <code className="lc-tags">{card.tags}</code>
        <span className="lc-foot">
          {card.status === 'done' ? <LevelStars count={card.stars} /> : begun ? `${text.status.progress}, ${goals}` : card.status === 'next' ? text.status.fresh : status}
        </span>
      </span>
      {card.status !== 'fresh' && (
        <span className="lc-tag" aria-hidden="true">
          <span>{status}</span>
        </span>
      )}
    </button>
  )
}
