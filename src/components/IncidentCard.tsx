import { useMemo } from 'react'
import type { Line, ShellId } from '../engine/types'
import { sampleRun, shortTitle } from '../home'
import { levelNumber, type Level } from '../levels'
import { strings } from '../strings'
import { Row } from './Terminal'

const SHELLS: readonly ShellId[] = ['gitbash', 'powershell', 'zsh']
const PROMPT_TONES = new Set(['user', 'host', 'path', 'branch'])
/** Git Bash's own prompt line (user, host, folder, branch): noise to a screen reader, which hears the commands and output. */
const promptOnly = (line: Line) => line.some((s) => typeof s !== 'string') && line.every((s) => (typeof s === 'string' ? !s.trim() : PROMPT_TONES.has(s[0])))

/** One level shown as a sample: its report and the commands from its last hint, run by the real engine.
 *  The shell picker is the terminal's own tab bar. All three runs sit in one grid cell and only the picked one shows,
 *  so switching shells never changes the card's height. */
export function IncidentCard({ level, shell, onShell }: { level: Level; shell: ShellId; onShell: (shell: ShellId) => void }) {
  const text = strings.home.ticket
  const names = strings.home.shells.names
  const runs = useMemo(() => SHELLS.map((id) => ({ id, lines: sampleRun(level, id, level.step(level.start(id)).commands ?? []) })), [level])
  return (
    <figure className="ticket" aria-label={text.label(levelNumber(level))}>
      <div className="ticket-band">
        <span>{text.band(levelNumber(level))}</span>
        <span>{strings.header.chapters[level.chapter]}</span>
      </div>
      <div className="ticket-body">
        <p className="ticket-title">{shortTitle(level.title)}</p>
        <p className="ticket-report">{level.report}</p>
        <div className="ticket-term">
          <div className="term-tabs" role="radiogroup" aria-label={text.shellLabel}>
            {SHELLS.map((id) => (
              <label key={id} className="term-tab">
                <input type="radio" name="hero-shell" value={id} checked={shell === id} onChange={() => onShell(id)} />
                {names[id]}
              </label>
            ))}
            <span className="term-tabs-hint" aria-hidden="true">
              {text.shellHint}
            </span>
          </div>
          <div className="term-stack">
            {runs.map(({ id, lines }) => (
              <pre key={id} className="mini-term" data-hidden={id !== shell || undefined} aria-hidden={id !== shell || undefined}>
                {lines.map((line, index) => (
                  <span key={index} className="mini-line" aria-hidden={promptOnly(line) || undefined}>
                    <Row line={line} />
                  </span>
                ))}
                <span className="mini-line tone-tip">{text.tips[id]}</span>
              </pre>
            ))}
          </div>
        </div>
      </div>
    </figure>
  )
}
