import { useMemo, useRef } from 'react'
import type { ShellId } from '../engine/types'
import { sampleRun, shortTitle } from '../home'
import { levelNumber, type Level } from '../levels'
import { record, type Progress } from '../progress'
import { lineText, script, usePlay } from '../samplePlay'
import { strings } from '../strings'
import { Icon } from './Icon'
import { SampleBand, SampleStory, sampleRuns } from './IncidentCard'
import { lean, SampleTerm } from './SampleTerm'

// Longer commit names than this wrap into too many lines for the card.
const LONG = 60

/** The project as the level opens it: its last two commits, one where their names are long, or the folder where there is no git yet. */
function projectRun(level: Level, shell: ShellId) {
  const run = (command: string) => ({ command, lines: sampleRun(level, shell, [command]) })
  let shown = run('git log --oneline -n 2')
  const texts = shown.lines.map(lineText)
  const inGit = !texts.at(-1)?.startsWith('fatal')
  if (!inGit) shown = run('pwd')
  else if (texts.slice(-2).some((line) => line.length > LONG)) shown = run('git log --oneline -n 1')
  return { inGit, ...script(shell, shown.lines, [shown.command]) }
}

/** The sample card's inside, never seen: it gives this card the sample's height at every width, so the page stands still from the first visit to the last level. */
function Ghost({ sample }: { sample: Level }) {
  const runs = useMemo(() => sampleRuns(sample), [sample])
  return (
    <div className="live-ghost" aria-hidden="true">
      <SampleBand level={sample} />
      <div className="ticket-body">
        <SampleStory level={sample} />
        <SampleTerm runs={runs} pos={Infinity} shell="gitbash" last={(id) => strings.home.ticket.tips[id]} />
      </div>
    </div>
  )
}

type Props = { level: Level; /** the first visit's sample, for the height */ sample: Level; progress: Progress; done: number; shell: ShellId; onShell: (shell: ShellId) => void }

/** For a returning player: the level they are on, its next goal, how far they got, and their project in the terminal. */
export function ResumeCard({ level, sample, progress, done, shell, onShell }: Props) {
  const text = strings.home.resume
  const run = useMemo(() => projectRun(level, shell), [level, shell])
  const card = useRef<HTMLElement>(null)
  const { pos, replay } = usePlay(run, card, '.live-goal')
  const saved = record(progress, level.id)
  const tasks = level.goals.flatMap((goal, index) => (goal.keep ? [] : [{ text: goal.text, index }]))
  // Older saves keep only a count, so they show the first N as met.
  const isMet = (index: number) => (saved.metGoals.length || !saved.goalsMet ? saved.metGoals.includes(index) : index < saved.goalsMet)
  const met = tasks.filter((task) => isMet(task.index)).length
  // One goal at a time, as in the level: the next one still open.
  const next = tasks.find((task) => !isMet(task.index))
  // Its short label, so the slip stays on one line. The full sentence is in the level.
  const goal = next ? (level.pills.find((pill) => pill.goals.includes(next.index))?.label ?? next.text) : strings.phone.allMet
  const facts = [text.done(done), ...(progress.streak > 0 ? [text.streak(progress.streak)] : [])].join(' · ')
  return (
    <figure ref={card} className="ticket is-back" aria-label={text.label} onPointerMove={lean}>
      <div className="ticket-band">
        <span>{text.band(levelNumber(level))}</span>
        <span>{strings.header.chapters[level.chapter]}</span>
      </div>
      <Ghost sample={sample} />
      <div className="ticket-body">
        <div className="live-story">
          <p className="ticket-title">{shortTitle(level.title)}</p>
          <p className="ticket-report">{level.report}</p>
          <p className="live-goal" data-met={next ? undefined : ''}>
            <span className="live-goal-mark" aria-hidden="true">
              {!next && <Icon name="tick" />}
            </span>
            <span>{goal}</span>
            <span className="live-count" data-some={met || undefined}>
              {text.goals(met, tasks.length)}
            </span>
          </p>
        </div>
        <SampleTerm
          runs={[run]}
          pos={pos}
          shell={shell}
          onShell={(id) => {
            onShell(id)
            replay()
          }}
          last={() => `# ${facts}`}
          waits={run.inGit}
        />
      </div>
    </figure>
  )
}
