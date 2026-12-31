import type { PointerEvent } from 'react'
import type { ShellId } from '../engine/types'
import { promptOnly, REST, THINK, type Run } from '../samplePlay'
import { strings } from '../strings'
import { Row } from './Terminal'

export const SHELLS: readonly ShellId[] = ['gitbash', 'powershell', 'zsh']

/** Where the mouse is on the card, -1 to 1 from its middle; home.css turns that into a small lean. */
export function lean(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return
  const card = event.currentTarget
  const area = card.getBoundingClientRect()
  card.style.setProperty('--lean-x', (((event.clientX - area.x) / area.width) * 2 - 1).toFixed(2))
  card.style.setProperty('--lean-y', (((event.clientY - area.y) / area.height) * 2 - 1).toFixed(2))
}

function Lines({ run, pos, last, waits }: { run: Run; pos: number; last: string; waits: boolean }) {
  const { played, end } = run
  return (
    <>
      {played.map(({ line, from, head, command }, index) => {
        const later = pos < from || undefined
        if (!command || !head)
          return (
            <span key={index} className="mini-line" data-later={later} aria-hidden={promptOnly(line) || undefined}>
              <Row line={line} />
            </span>
          )
        const typed = Math.min(Math.max(pos - from - THINK, 0), command.length)
        const busy = pos >= from && pos < from + THINK + command.length + REST
        return (
          <span key={index} className="mini-line" data-later={later}>
            <Row line={head} />
            {command.slice(0, typed)}
            {busy && <i className="live-caret" aria-hidden="true" />}
            <span className="live-untyped">{command.slice(typed)}</span>
          </span>
        )
      })}
      <span className="mini-line tone-tip" data-later={pos < end || undefined}>{last}</span>
      {/* An empty prompt at the end: your turn. */}
      {waits &&
        played
          .filter(({ line, head }) => head || promptOnly(line))
          .map(({ line, head }, index) => (
            <span key={`wait-${index}`} className="mini-line" data-later={pos < end || undefined} aria-hidden="true">
              <Row line={head ?? line} />
              {head && <i className="live-caret" />}
            </span>
          ))}
    </>
  )
}

type Props = {
  /** One run per shell, or only the picked one. All given runs share one grid cell, so picking a shell never changes the height. */
  runs: readonly Run[]
  pos: number
  shell: ShellId
  /** Left out for the unseen copy that only holds the height. */
  onShell?: (shell: ShellId) => void
  last: (shell: ShellId) => string
  waits?: boolean
}

/** The terminal on the first screen's card. The shell picker is its own tab bar. */
export function SampleTerm({ runs, pos, shell, onShell, last, waits = false }: Props) {
  const text = strings.home.ticket
  return (
    <div className="ticket-term">
      <div className="term-tabs" role={onShell && 'radiogroup'} aria-label={onShell && text.shellLabel}>
        {SHELLS.map((id) => (
          <label key={id} className="term-tab">
            {onShell && <input type="radio" name="hero-shell" value={id} checked={shell === id} onChange={() => onShell(id)} />}
            {strings.home.shells.names[id]}
          </label>
        ))}
        <span className="term-tabs-hint" aria-hidden="true">
          {text.shellHint}
        </span>
      </div>
      <div className="term-stack">
        {runs.map((run) => (
          <pre key={run.id} className="mini-term" data-hidden={run.id !== shell || undefined} aria-hidden={run.id !== shell || undefined}>
            <Lines run={run} pos={pos} last={last(run.id)} waits={waits} />
          </pre>
        ))}
      </div>
    </div>
  )
}
