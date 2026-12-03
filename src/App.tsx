import { useState } from 'react'
import { Header } from './components/Header'
import { Mission } from './components/Mission'
import { Terminal } from './components/Terminal'
import { Visual } from './components/Visual'
import { detectShell } from './engine/profiles'
import { levels } from './levels'
import { check, createStage, hintFocus, repoSummary, repoView, reset, run, setSession, showHint, showPath, splitGoals, type Stage } from './stage'
import { strings } from './strings'

// Until the "Which terminal?" card exists: Git Bash on Windows and others, zsh on Mac.
const shell = detectShell(navigator.userAgent)

export function App() {
  const [index, setIndex] = useState(0)
  const [stage, setStage] = useState<Stage>(() => createStage(levels[0], shell))
  const [hintOpen, setHintOpen] = useState(false)
  // A level that brings in a new idea opens with its concept card.
  const [conceptOpen, setConceptOpen] = useState(!!levels[0].concept)
  // Bumped to hand focus back to the terminal after a button.
  const [focusKey, setFocusKey] = useState(0)
  const refocus = () => setFocusKey((key) => key + 1)

  const level = stage.level
  const { tasks, keeps } = splitGoals(stage)
  const view = repoView(stage.session.shell)
  const summary = repoSummary(view)
  const isLast = index === levels.length - 1

  const pick = (next: number) => {
    setIndex(next)
    setStage(createStage(levels[next], shell))
    setHintOpen(false)
    setConceptOpen(!!levels[next].concept)
    refocus()
  }

  return (
    <div className="app">
      <Header xp={0} streak={0} levels={levels} current={index} onPick={pick} />
      <Mission
        key={level.id}
        id={level.id}
        title={level.title}
        report={level.report}
        tasks={tasks}
        keeps={keeps}
        debrief={level.debrief}
        checked={stage.checked}
        onCheck={() => setStage(check)}
        onNext={isLast ? undefined : () => pick(index + 1)}
        concept={level.concept && strings.concepts[level.concept].title}
        onConcept={() => setConceptOpen(true)}
      />
      <main className="stage">
        <Terminal
          session={stage.session}
          said={stage.said}
          chips={level.chips(shell)}
          where={showPath(shell, stage.session.shell.cwd)}
          focusKey={focusKey}
          onSession={(session) => setStage((current) => setSession(current, session))}
          onEnter={() => setStage(run)}
          onReset={() => {
            setStage(reset)
            refocus()
          }}
        />
        <Visual
          view={view}
          summary={summary}
          changed={stage.changed}
          started={stage.session.history.length > 0}
          fresh={stage.fresh}
          focus={hintFocus(stage)}
          hints={level.hints(shell)}
          nudge={level.nudge?.(stage.session.shell)}
          concept={conceptOpen ? level.concept : undefined}
          onCloseConcept={() => {
            setConceptOpen(false)
            refocus()
          }}
          hintsShown={stage.hintsShown}
          hintOpen={hintOpen && stage.hintsShown > 0}
          onHint={() => {
            setStage(showHint)
            setHintOpen(true)
            setConceptOpen(false)
          }}
          onCloseHint={() => {
            setHintOpen(false)
            refocus()
          }}
        />
      </main>
      <details className="real">
        <summary>{strings.real.summary}</summary>
        <p>{strings.real.body}</p>
        <ol>
          {level.realWorld(shell).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </details>
    </div>
  )
}
