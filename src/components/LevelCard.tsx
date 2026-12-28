import type { LevelCard as Card } from '../home'
import { strings } from '../strings'
import { Icon } from './Icon'
import { PixelIcon } from './PixelIcon'
import { Stars } from './Stars'

/** One level: a single button whose label says the number, name, status and stars. */
export function LevelCard({ card, onOpen }: { card: Card; onOpen: (id: number) => void }) {
  const text = strings.home.path
  const status = text.status[card.status]
  const extra =
    card.status === 'done'
      ? strings.home.ticket.starsLabel(card.stars)
      : card.status === 'progress' || (card.status === 'next' && card.started)
        ? text.goals(card.goalsMet, card.goalsTotal)
        : ''
  const label = text.label(card.number, card.title, status.toLowerCase(), extra)
  const locked = !card.playable
  return (
    <button
      type="button"
      className={`lv is-${card.status}`}
      data-level={card.number}
      aria-label={label}
      aria-current={card.status === 'next' ? 'step' : undefined}
      aria-disabled={locked || undefined}
      onClick={locked ? undefined : () => onOpen(card.id)}
    >
      <span className="lv-art" aria-hidden="true">
        <span className="lv-num">{text.card(card.number)}</span>
        {card.status !== 'fresh' && (
          <span className="lv-tag">
            {card.status === 'done' && <Icon name="tick" />}
            {card.status === 'locked' && <Icon name="lock" />}
            {status}
          </span>
        )}
        <PixelIcon level={card.id} />
      </span>
      <span className="lv-body" aria-hidden="true">
        <span className="lv-chapter">{card.chapter}</span>
        <span className="lv-title">{card.title}</span>
        <code className="lv-tags">{card.tags}</code>
        <span className="lv-foot">
          {card.status === 'done' ? (
            <Stars count={card.stars} />
          ) : card.status === 'progress' || (card.status === 'next' && card.started) ? (
            `${text.status.progress}, ${text.goals(card.goalsMet, card.goalsTotal)}`
          ) : card.status === 'next' ? (
            text.status.fresh
          ) : (
            status
          )}
        </span>
      </span>
    </button>
  )
}
