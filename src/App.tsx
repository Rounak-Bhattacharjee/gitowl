import { useState } from 'react'
import { ActionBar } from './components/ActionBar'
import { Header } from './components/Header'
import { HintPanel } from './components/HintPanel'
import { RepoPanel } from './components/RepoPanel'
import { ResultPanel } from './components/ResultPanel'
import { StoryCard } from './components/StoryCard'
import { Terminal } from './components/Terminal'
import { detectShell } from './engine/profiles'
import { levels } from './levels'
import { check, createStage, repoSummary, repoView, reset, run, setSession, showHint, splitGoals, type Stage } from './stage'
import { strings } from './strings'

// Until the "Which terminal?" card exists: Git Bash on Windows and others, zsh on Mac.
const shell = detectShell(navigator.userAgent)

export function App() {
  const [index, setIndex] = useState(0)
  const [stage, setStage] = useState<Stage>(() => createStage(levels[0], shell))
  const [note, setNote] = useState<string>(strings.actions.start)
  const [repoHidden, setRepoHidden] = useState(false)

  const level = stage.level
  const { tasks, keeps } = splitGoals(stage)
  const view = repoView(stage.session.shell)
  const summary = repoSummary(view)
  const isLast = index === levels.length - 1

  const pick = (next: number) => {
    setIndex(next)
    setStage(createStage(levels[next], shell))
    setNote(strings.actions.start)
  }

  const enter = () => {
    const next = run(stage)
    setStage(next)
    const done = splitGoals(next).tasks.filter((task) => task.met).length
    setNote(strings.actions.progress(done, tasks.length))
  }

  return (
    <div className="app">
      <Header title={level.title} xp={0} streak={0} levels={levels} current={index} onPick={pick} />
      <main className={repoHidden ? 'stage repo-hidden' : 'stage'}>
        <div className="work">
          <StoryCard key={level.id} report={level.report} tasks={tasks} keeps={keeps} />
          <Terminal
            session={stage.session}
            said={stage.said}
            chips={level.chips(shell)}
            onSession={(session) => setStage((current) => setSession(current, session))}
            onEnter={enter}
          />
          {stage.checked && (
            <ResultPanel
              result={stage.checked}
              debrief={level.debrief}
              tasks={tasks}
              keeps={keeps}
              onNext={isLast ? undefined : () => pick(index + 1)}
            />
          )}
          <HintPanel hints={level.hints(shell)} shown={stage.hintsShown} />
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
        <div className="dock">
          <RepoPanel
            view={view}
            summary={summary}
            changed={stage.changed}
            started={stage.session.history.length > 0}
            hidden={repoHidden}
            onToggleHidden={() => setRepoHidden((value) => !value)}
          />
          <ActionBar
            hintsLeft={3 - stage.hintsShown}
            note={note}
            onHint={() => setStage(showHint)}
            onCheck={() => setStage(check)}
            onReset={() => {
              setStage(reset)
              setNote(strings.actions.resetDone)
            }}
          />
        </div>
      </main>
    </div>
  )
}
