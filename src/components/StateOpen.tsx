import type { ReactNode } from 'react'
import type { Rows } from '../pixelArt'
import { ThickPiece } from './Piece'

type Props = { code: string; title: string; body: string; command: string; output?: readonly string[]; error: string; after?: string; alert?: boolean; picture?: Rows; children: ReactNode }

/** The open page every dead end uses: not found and crashed. index.html holds the same layout for a load that fails. */
export function StateOpen({ code, title, body, command, output = [], error, after, alert, picture, children }: Props) {
  return (
    <section className="state-open" aria-labelledby="state-title">
      {picture && <span className="state-art" data-tone="pink" aria-hidden="true"><ThickPiece rows={picture} className="state-piece" /></span>}
      <h1 id="state-title" className="state-head">
        <span className={alert ? 'state-code is-alert' : 'state-code'}>{code}</span>{' '}
        <span className="home-h2">{title}</span>
      </h1>
      <p className="home-lead">{body}</p>
      <pre className="mini-term">
        <span className="mini-line">$ {command}</span>
        {output.map((line) => (
          <span key={line} className="mini-line">{line}</span>
        ))}
        <span className="mini-line tone-unstaged">{error}</span>
        {after && <span className="mini-line">{after}</span>}
        <span className="mini-line" aria-hidden="true">$ <span className="state-caret" /></span>
      </pre>
      <div className="state-actions">{children}</div>
    </section>
  )
}
