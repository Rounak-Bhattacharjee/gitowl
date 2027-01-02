// The line icons from the final screens, drawn in the current text colour. Always decorative: the control beside them carries the words.
const PATHS = {
  down: { box: '0 0 12 12', body: <path d="M2 4.5l4 4 4-4" /> },
  x: { box: '0 0 16 16', body: <path d="M3.5 3.5l9 9m0-9l-9 9" /> },
  tick: { box: '0 0 12 12', body: <path d="M2.5 6.5l2.5 2.5 4.5-5.5" /> },
  lock: { box: '0 0 16 16', body: <path d="M4 7.5h8v6H4zM5.5 7.5V5a2.5 2.5 0 015 0v2.5" /> },
  bang: { box: '0 0 18 18', body: <path d="M9 4v6M9 13.5v.1" /> },
  coin: {
    box: '0 0 18 18',
    body: (
      <>
        <circle className="fill" cx="9" cy="9" r="8" />
        <circle className="coin-ring" cx="9" cy="9" r="5" />
      </>
    ),
  },
  fire: { box: '0 0 18 18', body: <path className="fill" d="M9 1c1 3 5 4.5 5 9a5 5 0 01-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-7.5z" /> },
  help: {
    box: '0 0 18 18',
    body: (
      <>
        <circle cx="9" cy="9" r="7.2" />
        <path d="M7 7.2a2 2 0 113 1.7c-.7.4-1 .8-1 1.6M9 13v.1" />
      </>
    ),
  },
  moon: { box: '0 0 18 18', body: <path d="M14.5 11.5A6 6 0 016.5 3.5a6 6 0 108 8z" /> },
  sun: {
    box: '0 0 18 18',
    body: (
      <>
        <circle cx="9" cy="9" r="3.2" />
        <path d="M9 1.5v2m0 11v2M1.5 9h2m11 0h2M3.7 3.7l1.4 1.4m7.8 7.8l1.4 1.4M3.7 14.3l1.4-1.4m7.8-7.8l1.4-1.4" />
      </>
    ),
  },
  grow: { box: '0 0 16 16', body: <path d="M2.5 6V2.5H6m4 0h3.5V6m0 4v3.5H10m-4 0H2.5V10" /> },
  shrink: { box: '0 0 16 16', body: <path d="M6 2.5V6H2.5m11 0H10V2.5m0 11V10h3.5m-11 0H6v3.5" /> },
  // Start over: the arrow runs anticlockwise, back to the beginning.
  reset: { box: '0 0 24 24', body: <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8M3 3v5h5" /> },
  bulb: { box: '0 0 16 16', body: <path d="M6 12.5h4M6.5 14.5h3M8 1.5a4.5 4.5 0 00-2.5 8.2V11h5V9.7A4.5 4.5 0 008 1.5z" /> },
  external: { box: '0 0 16 16', body: <path d="M9 2.5h4.5V7M13.5 2.5L7 9M11.5 9.5v4h-9v-9h4" /> },
  copy: { box: '0 0 16 16', body: <path d="M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3" /> },
  note: { box: '0 0 16 16', body: <path d="M3 2.5h10v8l-3 3H3zM10 13.5v-3h3" /> },
  book: { box: '0 0 16 16', body: <path d="M4.5 2.5H13v11H4.5a1.5 1.5 0 0 1 0-3H13M3 12V4a1.5 1.5 0 0 1 1.5-1.5M6 6h4" /> },
  // The phone menu button: three square-ended pixel bars, the last one short.
  menu: { box: '0 0 16 16', body: <path className="fill" d="M1 2h14v2H1zM1 7h14v2H1zM1 12h9v2H1z" /> },
  home: { box: '0 0 16 16', body: <path d="M2 7.5L8 2.5l6 5M3.5 6.5v7h9v-7" /> },
  keyboard: { box: '0 0 24 24', body: <path d="M3 6h18v12H3zM7 10h.1M10.3 10h.1M13.6 10h.1M17 10h.1M7.5 14h9" /> },
  levels: { box: '0 0 16 16', body: <path d="M2 4h1M6 4h8M2 8h1M6 8h8M2 12h1M6 12h8" /> },
  learn: { box: '0 0 16 16', body: <path d="M1.5 6L8 3l6.5 3L8 9zM4.5 7.5V11c2 1.6 5 1.6 7 0V7.5M14.5 6v4" /> },
  repo: { box: '0 0 16 16', body: <path d="M2.5 2.5h11v11h-11zM2.5 6.2h11M2.5 9.8h11" /> },
  folder: { box: '0 0 16 16', body: <path d="M2 3.5h4l1.5 2H14v7.5H2z" /> },
  graph: {
    box: '0 0 16 16',
    body: (
      <>
        <path d="M4.5 5.5v5M6.3 12h1.2a3.5 3.5 0 0 0 3.5-3.5V7.3" />
        <circle cx="4.5" cy="3.7" r="1.8" />
        <circle cx="4.5" cy="12.2" r="1.8" />
        <circle cx="11" cy="5.5" r="1.8" />
      </>
    ),
  },
  term: { box: '0 0 16 16', body: <path d="M3 4.5l3.5 3.5L3 11.5M8.5 12H13" /> },
  branch: {
    box: '0 0 12 12',
    body: (
      <>
        <circle cx="3" cy="2.5" r="1.3" />
        <circle cx="3" cy="9.5" r="1.3" />
        <circle cx="9" cy="4" r="1.3" />
        <path d="M3 3.8v4.4M9 5.3c0 2-6 1.5-6 3" />
      </>
    ),
  },
  file: { box: '0 0 14 17', body: <path d="M1.5 1h7l4 4v11h-11zM8.5 1v4h4" /> },
  arrow: { box: '0 0 12 12', body: <path d="M6 1.5v8.5M2.5 6.5L6 10l3.5-3.5" /> },
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, className }: { name: IconName; className?: string }) {
  const icon = PATHS[name]
  return (
    <svg className={className ? `icon ${className}` : 'icon'} viewBox={icon.box} aria-hidden="true" focusable="false">
      {icon.body}
    </svg>
  )
}
