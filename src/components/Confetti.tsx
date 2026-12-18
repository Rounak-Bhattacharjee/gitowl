import type { CSSProperties } from 'react'

/** Small squares that fall once and stay, behind the pin shelf and the name step. Decorative.
 *  A spot is [across %, down %] of the box; `className` sorts them by screen width where that matters. */
export function Confetti({ sets }: { sets: { className?: string; spots: number[][] }[] }) {
  return (
    <div className="pin-confetti" aria-hidden="true">
      {sets.map(({ className, spots }, set) =>
        spots.map(([x, y], at) => (
          <i key={`${set}-${at}`} className={className} style={{ insetInlineStart: `${x}%`, insetBlockStart: `${y}%`, '--step': (at * 7) % 20 } as CSSProperties} />
        )),
      )}
    </div>
  )
}
