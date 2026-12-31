import { useMemo, useRef } from 'react'
import type { ShellId } from '../engine/types'
import { sampleRun, shortTitle } from '../home'
import { levelNumber, type Level } from '../levels'
import { lineText, script, usePlay } from '../samplePlay'
import { strings } from '../strings'
import { lean, SampleTerm, SHELLS } from './SampleTerm'

/** The sample level's last hint in every shell, run by the real engine. */
export const sampleRuns = (level: Level) =>
  SHELLS.map((id) => {
    const commands = level.step(level.start(id)).commands ?? []
    return script(id, sampleRun(level, id, commands), commands)
  })

// The sample's files, as its level has them: two go into the commit, the third stays out.
const FILES = ['index.html', 'style.css']
const LEFT_OUT = 'menu.js'

export function SampleBand({ level }: { level: Level }) {
  return (
    <div className="ticket-band">
      <span>{strings.home.ticket.band(levelNumber(level))}</span>
      <span>{strings.header.chapters[level.chapter]}</span>
    </div>
  )
}

/** The sample's story and its three files. Without `hash` it is the unseen copy that holds the height of the returning player's card. */
export function SampleStory({ level, hash }: { level: Level; hash?: string }) {
  const text = strings.home.ticket
  return (
    <div className="live-story">
      <p className="ticket-title">{shortTitle(level.title)}</p>
      <p className="ticket-report">{level.report}</p>
      <ul className="live-files">
        <li className="live-commit">
          <ul>
            {FILES.map((file) => (
              <li key={file} className="live-file">
                {file}
                <span className="sr-only">{text.fileIn}</span>
              </li>
            ))}
          </ul>
          {hash && <span className="live-hash" aria-hidden="true">{hash}</span>}
        </li>
        <li className="live-file is-out">
          {LEFT_OUT}
          <span className="sr-only">{text.fileOut}</span>
        </li>
      </ul>
    </div>
  )
}

/** A first visit: one level shown as a sample. It plays once by itself, in under five seconds, and again when another shell is picked. */
export function IncidentCard({ level, shell, onShell }: { level: Level; shell: ShellId; onShell: (shell: ShellId) => void }) {
  const text = strings.home.ticket
  const runs = useMemo(() => sampleRuns(level), [level])
  const run = runs.find(({ id }) => id === shell) ?? runs[0]
  // The number git prints for the new commit: "[main 1a2b3c4] …"
  const hash = /\[\S+ (\w{7})\]/.exec(run.played.map(({ line }) => lineText(line)).join('\n'))?.[1]
  const card = useRef<HTMLElement>(null)
  const { pos, replay } = usePlay(run, card, '.live-files')
  const [staged, committed] = run.answered
  return (
    <figure ref={card} className="ticket" data-phase={pos >= committed ? 'committed' : pos >= staged ? 'staged' : 'open'} aria-label={text.label(levelNumber(level))} onPointerMove={lean}>
      <SampleBand level={level} />
      <div className="ticket-body">
        <SampleStory level={level} hash={hash} />
        <SampleTerm
          runs={runs}
          pos={pos}
          shell={shell}
          onShell={(id) => {
            onShell(id)
            replay()
          }}
          last={(id) => text.tips[id]}
        />
      </div>
    </figure>
  )
}
