import { strings } from '../strings'

/** Three stars, earned ones filled. The words "2 of 3 stars" are there for screen readers. */
export function Stars({ count }: { count: number }) {
  return (
    <span className="stars">
      <span className="sr-only">{strings.home.ticket.starsLabel(count)}</span>
      {[1, 2, 3].map((at) => (
        <svg key={at} className={at <= count ? 'star is-on' : 'star'} viewBox="0 0 7 7" aria-hidden="true" focusable="false" shapeRendering="crispEdges">
          <path d="M3 0h1v2h3v1H6v1H5v1h1v2H5V6H4V5H3v1H2v1H1V5h1V4H1V3H0V2h3z" />
        </svg>
      ))}
    </span>
  )
}
