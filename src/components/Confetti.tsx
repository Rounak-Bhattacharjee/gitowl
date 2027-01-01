import type { CSSProperties } from 'react'

/** Small squares that fall once and stay, behind the name step. Decorative. A spot is [across %, down %] of the box. */
export function Confetti({ spots }: { spots: number[][] }) {
  return (
    <div className="pin-confetti" aria-hidden="true">
      {spots.map(([x, y], at) => (
        <i key={at} style={{ insetInlineStart: `${x}%`, insetBlockStart: `${y}%`, '--step': (at * 7) % 20 } as CSSProperties} />
      ))}
    </div>
  )
}
