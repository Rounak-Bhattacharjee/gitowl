import { useEffect, useState } from 'react'
import { ActionBar } from './components/ActionBar'
import { ClearCard } from './components/ClearCard'
import { Header, type Theme } from './components/Header'
import { HintPanel } from './components/HintPanel'
import { Icon } from './components/Icon'
import { LevelNote } from './components/LevelNote'
import { Mission } from './components/Mission'
import { Tabs } from './components/Tabs'
import { Terminal } from './components/Terminal'
import { Visual } from './components/Visual'
import { detectShell } from './engine/profiles'
import { levels } from './levels'
import { check, createStage, dismiss, hintFocus, pillRows, repoSummary, repoView, reset, run, setSession, showHint, showPath, viewFor, type Stage, type View } from './stage'
import { strings } from './strings'

// Until the "Which terminal?" card exists: Git Bash on Windows and others, zsh on Mac.
const shell = detectShell(navigator.userAgent)

type Pane = 'terminal' | 'picture'

export function App() {
  const [index, setIndex] = useState(0)
  const [stage, setStage] = useState<Stage>(() => createStage(levels[0], shell))
  const [theme, setTheme] = useState<Theme>('light')
  const [cleared, setCleared] = useState<ReadonlySet<number>>(new Set<number>())
  // Every level opens with Mia's note.
  const [card, setCard] = useState<'note' | 'clear' | undefined>('note')
  const [hintOpen, setHintOpen] = useState(false)
  const [full, setFull] = useState(false)
  // Phone only: which half of the card is in front.
  const [pane, setPane] = useState<Pane>('terminal')
  // The picture view the player or a hint chose; until then it follows where they stand.
  const [picked, setPicked] = useState<View>()
  // Bumped to hand focus back to the terminal after a button.
  const [focusKey, setFocusKey] = useState(0)
  const refocus = () => setFocusKey((key) => key + 1)

  const level = stage.level
  const title = level.title.replace(/^Level \d+: /, '')
  const pills = pillRows(stage)
  const tasks = pills.filter((pill) => !pill.keep)
  const view = repoView(stage.session.shell)
  const selected = picked ?? (view.kind === 'repo' ? 'repo' : 'folder')
  const isLast = index === levels.length - 1
  const hintShowing = hintOpen && stage.hintsShown > 0

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const pick = (next: number) => {
    setIndex(next)
    setStage(createStage(levels[next], shell))
    setCard('note')
    setHintOpen(false)
    setPicked(undefined)
    setPane('terminal')
  }

  const closeCard = () => {
    setCard(undefined)
    refocus()
  }

  const restart = () => {
    setStage(reset)
    setHintOpen(false)
    setPicked(undefined)
    setCard(undefined)
    refocus()
  }

  const enter = () => {
    const next = run(stage)
    // Stepping into or out of a repository changes what there is to see.
    if (repoView(next.session.shell).kind !== view.kind) setPicked(undefined)
    setStage(next)
  }

  /** Opens the hint box, with the next hint when asked, and turns the picture to what the hint points at. */
  const openHint = (another: boolean) => {
    const next = another || !stage.hintsShown ? showHint(dismiss(stage)) : dismiss(stage)
    const focus = hintFocus(next)
    if (focus) setPicked(viewFor(focus, view.kind === 'repo'))
    setStage(next)
    setHintOpen(true)
    setPane('terminal')
  }

  const closeHint = () => {
    setHintOpen(false)
    refocus()
  }

  const keepGoing = () => {
    setStage(dismiss)
    refocus()
  }

  const checkIt = () => {
    const next = check(stage)
    if (next.checked === 'clear') setCleared((done) => new Set(done).add(level.id))
    setStage(next)
  }

  // Esc closes whatever is on top. The cards handle their own.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || card || event.defaultPrevented) return
      if (stage.checked) keepGoing()
      else if (hintShowing) closeHint()
      else if (full) setFull(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const fullLabel = full ? strings.terminal.exitFull : strings.terminal.full
  // In the terminal's title strip on a wide screen, beside the Terminal / Picture switch on a phone.
  const tools = (
    <div className="term-tools">
      <button type="button" className="tool hit" aria-label={fullLabel} title={fullLabel} onClick={() => setFull(!full)}>
        <Icon name={full ? 'shrink' : 'grow'} />
      </button>
      <button type="button" className="tool hit" aria-label={strings.terminal.reset} title={strings.terminal.reset} onClick={restart}>
        <Icon name="reset" />
      </button>
    </div>
  )

  return (
    <div className={full ? 'app is-full' : 'app'}>
      <Header
        levels={levels}
        current={index}
        cleared={cleared}
        progress={tasks.length ? tasks.filter((pill) => pill.met).length / tasks.length : 0}
        xp={0}
        streak={0}
        theme={theme}
        onPick={pick}
        onTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      />
      <Mission title={title} brief={level.report} pills={pills} onNote={() => setCard('note')} />
      <main className={`work show-${pane}`}>
        <div className="pane-switch">
          <Tabs
            label={strings.panes.label}
            tabs={[
              { id: 'terminal', text: strings.panes.terminal, icon: 'term' },
              { id: 'picture', text: strings.panes.picture, icon: 'repo' },
            ]}
            selected={pane}
            prefix="pane"
            onSelect={setPane}
          />
          {tools}
        </div>
        <div id="pane-panel" className="panes">
          <Terminal
            session={stage.session}
            said={stage.said}
            chips={level.chips(shell)}
            where={showPath(shell, stage.session.shell.cwd)}
            tools={tools}
            hint={
              hintShowing ? (
                <HintPanel hints={level.hints(shell)} shown={stage.hintsShown} nudge={level.nudge?.(stage.session.shell)} onNext={() => openHint(true)} onClose={closeHint} />
              ) : undefined
            }
            focusKey={focusKey}
            onSession={(session) => setStage((current) => setSession(current, session))}
            onEnter={enter}
          />
          <Visual
            view={view}
            summary={repoSummary(view)}
            selected={selected}
            onSelect={setPicked}
            focus={hintShowing ? hintFocus(stage) : undefined}
            fresh={stage.fresh}
            ran={stage.ran}
            changed={stage.changed}
          />
        </div>
      </main>
      <ActionBar
        pills={pills}
        hintsShown={stage.hintsShown}
        hintOpen={hintShowing}
        checked={stage.checked}
        openGoal={level.goals.find((goal, at) => !goal.keep && !stage.goals[at])?.text}
        onHint={() => (hintShowing ? closeHint() : openHint(false))}
        onCheck={checkIt}
        onKeepGoing={keepGoing}
        onShowHint={() => openHint(true)}
        onReset={restart}
        onContinue={() => setCard('clear')}
      />
      {card === 'note' && <LevelNote key={level.id} level={level} title={title} onClose={closeCard} />}
      {card === 'clear' && (
        <ClearCard debrief={level.debrief} steps={level.realWorld(shell)} onClose={closeCard} onReplay={restart} onNext={isLast ? undefined : () => pick(index + 1)} />
      )}
    </div>
  )
}
