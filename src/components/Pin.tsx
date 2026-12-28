import { PIN_BOX, pin } from '../badges'
import type { SetId } from '../levels'
import { strings } from '../strings'

const paint = (token: string) => `var(${token})`

/** A set's enamel pin on screen. Decorative unless `title` is given: the words beside it say what it is. */
export function Pin({ set, small, title }: { set: SetId; small?: boolean; title?: string }) {
  const art = pin(set, small ? undefined : strings.sets.names[set])
  return (
    <svg className={small ? 'pin is-small' : 'pin'} viewBox={`0 0 ${PIN_BOX.width} ${PIN_BOX.height}`} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      {art.shapes.map((shape, at) => (
        <path key={at} d={shape.d} style={{ fill: paint(shape.fill) }} transform={shape.at ? `translate(${shape.at} ${shape.at})` : undefined} shapeRendering="crispEdges" />
      ))}
    </svg>
  )
}
