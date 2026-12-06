import { useEffect, useState } from 'react'
import { ActionBar } from './components/ActionBar'
import { ClearCard } from './components/ClearCard'
import { Header } from './components/Header'
import { Home } from './components/Home'
import { HintPanel } from './components/HintPanel'
import { Icon } from './components/Icon'
import { LevelNote } from './components/LevelNote'
import { Mission } from './components/Mission'
import { Tabs } from './components/Tabs'
import { Terminal } from './components/Terminal'
import { Visual } from './components/Visual'
import { detectShell } from './engine/profiles'
import type { ShellId } from './engine/types'
import { levels } from './levels'
import { failCheck, load, passLevel, save, setGoals, setHints, startLevel, xpEarned, type Progress, type Theme } from './progress'
import { check, createStage, dismiss, hintFocus, pillRows, repoSummary, repoView, reset, run, setSession, showHint, showPath, viewFor, type Stage, type View } from './stage'
import { strings } from './strings'

type Pane = 'terminal' | 'picture'

/** "#/level/3" opens level 3; anything else is the homepage. */
function levelFromHash(hash: string): number | undefined {
  const match = /^#\/level\/(\d+)$/.exec(hash)
  const at = match ? levels.findIndex((level) => level.id === Number(match[1])) : -1
  return at >= 0 ? at : undefined
}

export function App() {
  const [progress, setProgress] = useState<Progress>(() => load())
  const [route, setRoute] = useState(() => levelFromHash(location.hash))
  const theme: Theme = progress.theme ?? 'light'
  // Until the "Which terminal?" card exists: the saved pick, else Git Bash on Windows and others, zsh on Mac.
  const shell: ShellId = progress.shell ?? detectShell(navigator.userAgent)

  useEffect(() => save(progress), [progress])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    // The phone's status bar takes the page colour of the picked theme, read from the tokens.
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.append(meta)
    }
    meta.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
  }, [theme])
  useEffect(() => {
    const onHash = () => setRoute(levelFromHash(location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const toggleTheme = () => setProgress((old) => ({ ...old, theme: theme === 'dark' ? 'light' : 'dark' }))
  const open = (id: number) => {
    location.hash = `#/level/${id}`
  }

  if (route === undefined) {
    return (
      <Home
        progress={progress}
        theme={theme}
        shell={shell}
        onTheme={toggleTheme}
        onShell={(pick) => setProgress((old) => ({ ...old, shell: pick }))}
        onOpen={open}
      />
    )
  }
  return <Play key={route} index={route} shell={shell} theme={theme} progress={progress} setProgress={setProgress} onTheme={toggleTheme} onPick={(at) => open(levels[at].id)} />
}

type PlayProps = {
  index: number
  shell: ShellId
  theme: Theme
  progress: Progress
  setProgress: (change: (old: Progress) => Progress) => void
  onTheme: () => void
  onPick: (index: number) => void
}

function Play({ index, shell, theme, progress, setProgress, onTheme, onPick }: PlayProps) {
  const [stage, setStage] = useState<Stage>(() => createStage(levels[index], shell))
  const cleared = new Set(Object.entries(progress.levels).filter(([, saved]) => saved.passed).map(([id]) => Number(id)))
  // Every level opens with Mia's note.
  const [card, setCard] = useState<'note' | 'clear' | undefined>('note')
  const [hintOpen, setHintOpen] = useState(false)
  // XP the last pass paid, for Stage clear.
  const [earned, setEarned] = useState(0)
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

  // What the level leaves behind for the homepage and the Logbook: started, goals met, hints, failed checks, passes.
  const metGoals = pills.flatMap((pill, at) => (!pill.keep && pill.met ? [at] : []))
  const metKey = metGoals.join()
  useEffect(() => {
    setProgress((old) => startLevel(old, level.id, tasks.length))
    // Once per level: Play is keyed by level.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(
    () => setProgress((old) => setGoals(old, level.id, metGoals, tasks.length)),
    // metKey stands for metGoals, a new array each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setProgress, level.id, metKey, tasks.length],
  )
  useEffect(() => setProgress((old) => setHints(old, level.id, stage.hintsShown)), [setProgress, level.id, stage.hintsShown])

  const pick = (next: number) => onPick(next)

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
    if (next.checked === 'clear') setEarned(xpEarned(progress, level.id, stage.hintsShown))
    setProgress((old) => (next.checked === 'clear' ? passLevel(old, level.id, stage.hintsShown) : failCheck(old, level.id)))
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
        records={progress.levels}
        progress={tasks.length ? tasks.filter((pill) => pill.met).length / tasks.length : 0}
        xp={progress.xp}
        streak={progress.streak}
        theme={theme}
        onPick={pick}
        onTheme={onTheme}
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
        <ClearCard
          id={level.id}
          title={title}
          takeaway={level.takeaway}
          debrief={level.debrief}
          steps={level.realWorld(shell)}
          hints={stage.hintsShown}
          earned={earned}
          onClose={closeCard} onReplay={restart} onNext={isLast ? undefined : () => pick(index + 1)} />
      )}
    </div>
  )
}
