import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ActionBar } from './components/ActionBar'
import { setComplete } from './badges'
import { ClearCard } from './components/ClearCard'
import { Dialog } from './components/Dialog'
import { EditorSheet } from './components/EditorSheet'
import { Header } from './components/Header'
import { HostSwitch } from './components/HostSwitch'
import { Home } from './components/Home'
import { LearningPoint } from './components/LearningPoint'
import { HintPanel } from './components/HintPanel'
import { LevelList, LevelSteps } from './components/LevelList'
import { Icon } from './components/Icon'
import { Learn, LearnEnd } from './components/Learn'
import { LevelNote } from './components/LevelNote'
import { Logbook, LogbookEnd } from './components/Logbook'
import { SiteFooter } from './components/SiteFooter'
import { GoalStrip } from './components/GoalStrip'
import { TONES } from './components/LevelCard'
import { Mission } from './components/Mission'
import { Privacy, PRIVACY_ROUTE } from './components/Privacy'
import { PostCreator } from './components/PostCreator'
import { SetFinish } from './components/SetFinish'
import { PhoneBar } from './components/PhoneBar'
import { PhoneLevelFoot, PhoneLevelHead } from './components/PhoneLevel'
import { FAQ_ROUTE, SiteHeader } from './components/SiteHeader'
import { Starter } from './components/Starter'
import { ShellPicker } from './components/ShellPicker'
import { Terminal } from './components/Terminal'
import { Visual } from './components/Visual'
import { detectShell } from './engine/profiles'
import { useAppHeight } from './hooks/useAppHeight'
import { isNarrow, useBackClose, useNarrow } from './hooks/useBackClose'
import { useSwipeDown } from './hooks/useSwipeDown'
import { pulled, slideAway, timing } from './sheetMotion'
import type { HostId, ShellId } from './engine/types'
import { levelToPlay } from './home'
import { hintsOf, inSet, isLastInSet, levelNumber, levels, PUSH_LEVEL, type SetId } from './levels'
import { isKnownAddress } from './routes'
import { NotFound } from './components/NotFound'
import { attemptsBefore, failCheck, fromOtherTab, load, opensNote, passLevel, record, resolveTheme, save, setAttempts, setGoals, setHints, startLevel, xpEarned, type Progress, type Theme } from './progress'
import { check, createStage, dismiss, hintFocus, hintsSpent, justFinished, pillRows, repoSummary, repoView, reset, run, saveFile, setSession, showHint, showPath, stepFor, typedThisRun, viewFor, type Stage, type View } from './stage'
import { hosts, strings } from './strings'

type Pane = 'terminal' | 'picture'

/** Where the picture is a sheet over the terminal: upright phones and short sideways screens. Matches styles.css. */
const PICTURE_SHEET = '(max-width: 40rem), (max-width: 64rem) and (max-height: 30rem) and (orientation: landscape)'

/** "#/level/3" opens level 3; anything else is the homepage. */
function levelFromHash(hash: string): number | undefined {
  const match = /^#\/level\/(\d+)$/.exec(hash)
  const at = match ? levels.findIndex((level) => level.id === Number(match[1])) : -1
  return at >= 0 ? at : undefined
}

/** The homepage: no page address, or one of its own sections ("#path"). */
const onHome = (hash: string) => !hash.startsWith('#/') || hash === '#/'

export function App() {
  const [progress, setProgress] = useState<Progress>(() => load())
  const [route, setRoute] = useState(() => location.hash)
  const lastRoute = useRef(route)
  // The set the homepage and Logbook show: the last one played, until the player picks another.
  const [set, setSet] = useState<SetId>(() => levels.find((level) => level.id === progress.currentLevel)?.set ?? 'rookie')
  useAppHeight()
  const [systemDark, setSystemDark] = useState(() => !!window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!media) return
    const change = () => setSystemDark(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  const theme: Theme = resolveTheme(progress.theme, systemDark)
  const shell: ShellId = progress.shell ?? detectShell(navigator.userAgent)
  const logbookHash = /^#\/logbook(?:\/(\d+))?$/.exec(route)
  const logbook = !!logbookHash
  const learn = route === '#/learn' || route === FAQ_ROUTE
  const privacy = route === PRIVACY_ROUTE
  const levelRoute = logbookHash?.[1] ? `#/level/${logbookHash[1]}` : route
  const playIndex = levelFromHash(levelRoute)
  const liveLevel = useRef(playIndex === undefined || logbook || privacy ? undefined : playIndex)
  const missing = !isKnownAddress(location.pathname, route)
  const [setupStep, suffix = ''] = /^#\/setup\/(terminal|github)(\/(?:\d+|logbook))?$/.exec(route)?.slice(1) ?? []

  useEffect(() => save(progress), [progress])
  // Another tab saved or cleared: follow it, so this tab's older copy never writes cleared data back.
  useEffect(() => {
    const follow = (event: StorageEvent) => {
      const next = fromOtherTab(event)
      if (next) setProgress(next)
    }
    window.addEventListener('storage', follow)
    return () => window.removeEventListener('storage', follow)
  }, [])
  // Each screen names its browser tab; the homepage is just the product.
  const page = missing ? strings.states.missing.page : logbook ? strings.logbook.title : learn ? strings.learn.title : privacy ? strings.privacy.title : setupStep ? (setupStep === 'github' ? strings.starter.githubStep : strings.starter.terminal) : playIndex !== undefined ? levels[playIndex].title : undefined
  useEffect(() => {
    document.title = page ? strings.home.tabTitle(page) : 'GitOwl'
  }, [page])
  // Esc puts away a step's name tip; it comes back with the next hover or focus.
  useEffect(() => {
    const root = document.documentElement
    const hide = (event: KeyboardEvent) => {
      if (event.key === 'Escape') root.dataset.tipsOff = ''
    }
    const restore = () => delete root.dataset.tipsOff
    window.addEventListener('keydown', hide, true)
    document.addEventListener('pointerout', restore)
    document.addEventListener('focusout', restore)
    return () => {
      window.removeEventListener('keydown', hide, true)
      document.removeEventListener('pointerout', restore)
      document.removeEventListener('focusout', restore)
    }
  }, [])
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
  // Where the clicked link should land once its page is drawn: '' is the top, anything else a section id.
  // Back and Forward click nothing, so the browser still restores their scroll position.
  const landing = useRef<string | undefined>(location.hash === FAQ_ROUTE ? 'learn-faq' : undefined)
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const href = (event.target as Element).closest?.('a[href^="#"]')?.getAttribute('href')
      if (!href) return
      if (!href.startsWith('#/')) {
        // A section on this page is the browser's job; one on another page waits for that page.
        landing.current = document.getElementById(href.slice(1)) ? undefined : href.slice(1)
      } else if (href === location.hash) {
        const section = href === FAQ_ROUTE ? document.getElementById('learn-faq') : null
        if (section) {
          section.scrollIntoView()
          section.focus({ preventScroll: true })
        } else window.scrollTo(0, 0)
      } else landing.current = href === FAQ_ROUTE ? 'learn-faq' : ''
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])
  useEffect(() => {
    const onHash = () => setRoute(location.hash)
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  // Where the homepage was scrolled to. Back from another page used to land short: the browser put the old position
  // back while the shorter page was still drawn (owner's desktop, 2026-12-27). Saved only while the homepage is both
  // the address and on screen: leaving, the address changes first; coming back, the page is drawn last, and Firefox
  // scrolls in between.
  const homeScroll = useRef(0)
  const homeShown = useRef(onHome(location.hash))
  useEffect(() => {
    const save = () => {
      if (onHome(location.hash) && homeShown.current) homeScroll.current = scrollY
    }
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [])
  useEffect(() => {
    // Back and Forward click no link, so nothing says where to land.
    const traversed = landing.current === undefined
    const returning = lastRoute.current.replace('#/logbook/', '#/level/') === route && lastRoute.current !== route
    if (returning) {
      // On a phone the link lives in the menu, so focus goes to the menu button.
      const link = document.getElementById('level-logbook')
      const target = link?.getClientRects().length ? link : document.querySelector<HTMLElement>('.level-bar .menu-button, .phone-bar .menu-button')
      target?.focus({ preventScroll: true })
    }
    if ((logbook || learn || privacy || setupStep) && lastRoute.current !== route && !lastRoute.current.startsWith('#/setup/')) window.scrollTo(0, 0)
    if (!logbook && !learn && !privacy) liveLevel.current = playIndex
    if (landing.current !== undefined) {
      const section = landing.current ? document.getElementById(landing.current) : null
      if (section) {
        section.scrollIntoView()
        section.focus({ preventScroll: true })
      } else window.scrollTo(0, 0)
      landing.current = undefined
    }
    // Coming home from another page, focus goes to the heading instead of being lost.
    const home = route === '' || route === '#/'
    // Back or Forward to the homepage: the place it was left, once the homepage is drawn again.
    if (traversed && onHome(route) && !onHome(lastRoute.current)) {
      const to = homeScroll.current
      requestAnimationFrame(() => window.scrollTo(0, to))
    }
    homeShown.current = onHome(route)
    // The browser keeps one setting per history entry: on the homepage's entries it leaves the scroll to the game, so
    // WebKit cannot put its cut-short position back after the game's. Other pages keep the browser's own.
    history.scrollRestoration = onHome(route) ? 'manual' : 'auto'
    if (home && lastRoute.current !== route && lastRoute.current.startsWith('#/') && lastRoute.current !== '#/') {
      const heading = document.querySelector<HTMLElement>('main h1')
      if (heading) {
        heading.tabIndex = -1
        heading.focus({ preventScroll: true })
      }
    }
    lastRoute.current = route
  }, [route, logbook, learn, privacy, playIndex, setupStep])

  const toggleTheme = () => setProgress((old) => ({ ...old, theme: theme === 'dark' ? 'light' : 'dark' }))
  const open = (id: number) => {
    location.hash = `#/level/${id}`
  }
  const onShell = (pick: ShellId) => setProgress((old) => ({ ...old, shell: pick }))
  const firstVisit = !progress.setupDone && !Object.values(progress.levels).some((level) => level.started || level.passed)
  const openStart = (id: number) => {
    // Setup practice leads into Rookie; Pro starts at its own level.
    if (firstVisit && levels.find((level) => level.id === id)?.set === 'rookie') location.hash = '#/setup/terminal'
    else open(id)
  }

  const toPlay = levelToPlay(progress, set)
  // On What the what! and the Logbook, Play and the Logbook link lead back to the level still running behind them.
  const behind = (logbook || learn || privacy) && liveLevel.current !== undefined ? levels[liveLevel.current].id : undefined
  // A finished set leads on to the other one, even with a passed level of it still open behind this page.
  const onward = toPlay.crosses && behind !== undefined && record(progress, behind).passed
  const barLevel = behind === undefined || onward ? toPlay.level : levels.find((level) => level.id === behind)!
  const barSet = barLevel === toPlay.level && toPlay.crosses ? barLevel.set : undefined
  const logbookHref = logbook ? route : behind ? `#/logbook/${behind}` : '#/logbook'
  const barAction = { label: strings.home.play, ariaLabel: firstVisit ? strings.home.startGame : strings.home.playLabel(levelNumber(barLevel), barSet), onClick: () => openStart(barLevel.id) }

  if (missing) {
    const path = location.pathname === '/' || location.pathname === '/index.html' ? route.slice(1) : location.pathname
    return <NotFound path={path} progress={progress} theme={theme} onTheme={toggleTheme} />
  }
  if (!logbook && !learn && !privacy && !setupStep && playIndex === undefined) {
    return (
      <Home
        progress={progress}
        theme={theme}
        shell={shell}
        set={set}
        onSet={setSet}
        onTheme={toggleTheme}
        onShell={onShell}
        onStart={openStart}
        startsWithSetup={firstVisit}
        onOpen={(id) => id === 1 ? openStart(id) : open(id)}
      />
    )
  }
  // The Logbook and What the what! keep the level you came from alive behind them, so its work is still there.
  const away = logbook || learn || privacy
  const shown = learn || privacy ? liveLevel.current : logbook && liveLevel.current !== playIndex ? undefined : playIndex
  const fromLevel = suffix === `/${PUSH_LEVEL.id}`
  const fromLogbook = suffix === '/logbook'

  // Setup is laid out like a level: full height, its own header and action bar, no footer.
  if (setupStep) {
    return (
      <Starter
        key={suffix}
        shell={shell}
        github={setupStep === 'github'}
        settings={fromLogbook && setupStep === 'terminal'}
        terminalHref={fromLogbook ? undefined : `#/setup/terminal${suffix}`}
        githubHref={`#/setup/github${suffix}`}
        exitHref={fromLogbook ? '#/logbook' : fromLevel ? `#/level/${PUSH_LEVEL.id}` : '#/level/1'}
        exitLabel={fromLogbook ? strings.starter.backToLogbook : fromLevel ? strings.starter.returnToLevel(levelNumber(PUSH_LEVEL)) : strings.starter.start}
        fromLevel={fromLevel}
        xp={progress.xp}
        streak={progress.streak}
        theme={theme}
        level={toPlay.level.id}
        onTheme={toggleTheme}
        onShell={onShell}
        onDone={() => setProgress((old) => ({ ...old, setupDone: true }))}
      />
    )
  }

  return (
    <>
      {shown !== undefined && (
        <div className={away ? 'level-away' : undefined} inert={away}>
          <Play onPlaying={setSet} onShell={onShell} key={shown} active={!away} index={shown} shell={shell} theme={theme} progress={progress} setProgress={setProgress} onTheme={toggleTheme} onPick={(at) => open(levels[at].id)} />
        </div>
      )}
      {away && (
        // "home" brings the new look.
        <div className="home">
          <SiteHeader page={logbook ? 'logbook' : privacy ? 'privacy' : 'learn'} progress={progress} theme={theme} onTheme={toggleTheme} logbookHref={logbookHref} action={barAction} />
          {/* The Logbook's dark report band sits inside main, full bleed, as the homepage ending does. */}
          <main>
            <div className="home-wrap extra-page lb-page">
              {learn ? (
                <Learn shell={shell} />
              ) : privacy ? (
                <Privacy setProgress={setProgress} onCleared={() => { liveLevel.current = undefined }} />
              ) : (
                <Logbook set={set} onSet={setSet} progress={progress} setProgress={setProgress} fromLevel={playIndex === undefined ? undefined : levels[playIndex].id} />
              )}
            </div>
            {logbook && <LogbookEnd set={set} progress={progress} />}
            {learn && <LearnEnd shell={shell} onPlay={() => openStart(barLevel.id)} />}
          </main>
          <SiteFooter logbookHref={logbookHref} />
        </div>
      )}
    </>
  )
}

type PlayProps = {
  active: boolean
  index: number
  shell: ShellId
  theme: Theme
  progress: Progress
  setProgress: (change: (old: Progress) => Progress) => void
  onTheme: () => void
  onPick: (index: number) => void
  onPlaying: (set: SetId) => void
  onShell: (shell: ShellId) => void
}

function Play({ onPlaying, onShell, active, index, shell, theme, progress, setProgress, onTheme, onPick }: PlayProps) {
  const [stage, setStage] = useState<Stage>(() => createStage(levels[index], shell, progress.setupDone, progress.host ?? 'github'))
  // The terminal and files are not saved, so coming back is a new attempt, and the note says which.
  const [before, setBefore] = useState(() => attemptsBefore(record(progress, levels[index].id)))
  // A level passed before this visit says so on its note. Passing it just now does not change the note.
  const [passedStars] = useState(() => (record(progress, levels[index].id).passed ? record(progress, levels[index].id).stars : undefined))
  // Mia's note is a card on desktop and the top of the level card on phone and tablet.
  // On a computer it opens only the first time a level is opened; a phone or tablet always starts with it.
  const [card, setCard] = useState<'note' | 'clear' | 'finish' | 'post' | 'levels' | 'reset' | 'shell' | undefined>(() => (opensNote(record(progress, levels[index].id), isNarrow()) ? 'note' : undefined))
  // The note opened from the Goal button mid-level only needs closing; at a level's start it says Start.
  const [reading, setReading] = useState(false)
  const [hintOpen, setHintOpen] = useState(false)
  // The host the player tapped to switch to, until they confirm or stay.
  const [askHost, setAskHost] = useState<HostId>()
  // The command that ran into the shell's own behaviour. The learning point is open until closed, then recalled.
  const [hit, setHit] = useState<string>()
  const [lessonOpen, setLessonOpen] = useState(false)
  // The file `code <file>` opened in the editor sheet.
  const [editing, setEditing] = useState<string>()
  // The clear card has been opened for this pass: the bar then offers the next level straight away.
  const [clearSeen, setClearSeen] = useState(false)
  // Set once a pass in this visit finishes the whole set: Level clear then leads to its pin.
  const [finished, setFinished] = useState(false)
  // XP the last pass paid, for Level clear.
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
  // Goals, not chips: one chip can cover several goals, and every count the player sees is a goal count.
  const tasks = level.goals.filter((goal) => !goal.keep)
  const openGoal = level.goals.find((goal, at) => !goal.keep && !stage.goals[at])?.text
  const view = repoView(stage.session.shell)
  const selected = picked ?? (view.kind === 'repo' ? 'repo' : 'folder')
  const isLast = isLastInSet(levels, level)
  // The set being played is the one the homepage and Logbook come back to.
  useEffect(() => onPlaying(level.set), [onPlaying, level.set])
  const hintShowing = hintOpen && stage.hintsShown > 0
  const lit = hintShowing ? hintFocus(stage) : []
  // While a hint is open the picture follows it: from the folder to the staging area, say, once the player has stepped in.
  const litView = lit.length ? viewFor(lit[0], view.kind === 'repo') : undefined
  useEffect(() => {
    if (litView) setPicked(litView)
  }, [litView])
  // Hints opened after the level is cleared are free: stars, XP and the record stop at what the clear cost.
  const spent = hintsSpent(stage)

  // What the level leaves behind for the homepage and the Logbook: started, goals met, hints, failed checks, passes.
  const metGoals = level.goals.flatMap((goal, at) => (!goal.keep && stage.goals[at] ? [at] : []))
  const metKey = metGoals.join()
  useEffect(() => {
    setProgress((old) => startLevel(old, level.id, tasks.length))
    // Once per level: Play is keyed by level.
  }, [])
  useEffect(
    () => setProgress((old) => setGoals(old, level.id, metGoals, tasks.length)),
    // metKey stands for metGoals, a new array each render.
    [setProgress, level.id, metKey, tasks.length],
  )
  useEffect(() => setProgress((old) => setHints(old, level.id, spent)), [setProgress, level.id, spent])

  const afterCard = stage.checked === 'clear' && clearSeen && card !== 'clear'
  useEffect(() => {
    if (stage.checked !== 'clear') setClearSeen(false)
  }, [stage.checked])

  const worked = metGoals.length > 0 || stage.hintsShown > 0 || stage.checked !== undefined
  useEffect(() => {
    if (worked) setProgress((old) => setAttempts(old, level.id, before + 1))
  }, [setProgress, level.id, worked, before])

  const closeCard = () => {
    setCard(undefined)
    refocus()
  }

  // Puts away every sheet and card, and hands focus back to the terminal.
  const closeAll = () => {
    setHintOpen(false)
    setLessonOpen(false)
    setEditing(undefined)
    setPicked(undefined)
    setCard(undefined)
    refocus()
  }

  const restart = () => {
    setBefore((old) => Math.max(old, attemptsBefore(record(progress, level.id))))
    setStage(reset)
    closeAll()
  }

  // Another shell is another computer, so the level starts again.
  const switchShell = (pick: ShellId) => {
    setStage((old) => ({ ...createStage(level, pick, old.setupDone, old.host), hintsShown: old.hintsShown }))
    onShell(pick)
    setHit(undefined)
    closeAll()
  }

  // Another host is another team repository, so the level starts again. Nothing to lose before the first command: no question.
  const switchHost = (pick: HostId) => {
    setAskHost(undefined)
    setStage((old) => ({ ...createStage(level, old.session.shell.shell, old.setupDone, pick), hintsShown: old.hintsShown }))
    setProgress((old) => ({ ...old, host: pick }))
    setHit(undefined)
    closeAll()
  }
  const wantHost = (pick: HostId) => (typedThisRun(stage) ? setAskHost(pick) : switchHost(pick))
  const hostSwitch = level.forHost && <HostSwitch host={stage.host} onSwitch={wantHost} />
  // The last command was the other host's tool: say so, with one tap to the host it belongs to.
  const wrongHost: HostId | undefined = !level.forHost
    ? undefined
    : stage.host === 'github' && /^\s*glab\s+(mr|ci|release)\b/.test(stage.session.history.at(-1) ?? '')
      ? 'gitlab'
      : stage.host === 'gitlab' && /^\s*gh\s+(pr|run|release)\b/.test(stage.session.history.at(-1) ?? '')
        ? 'github'
        : undefined

  // From Level clear the run starts clean, so a retry really can earn 3 stars. Reset in the terminal keeps the hints.
  const playAgain = () => {
    restart()
    setHit(undefined)
    setStage((old) => ({ ...old, hintsShown: 0 }))
  }

  const enter = () => {
    const next = run(stage, true)
    // Stepping into or out of a repository changes what there is to see.
    if (repoView(next.session.shell).kind !== view.kind) setPicked(undefined)
    // On a phone the on-screen keyboard hides Check it. Meeting the last goal puts the keyboard away so it shows.
    // Only the typing field on a touch screen: a hardware keyboard keeps its focus.
    const field = document.activeElement
    if (phone && justFinished(stage, next) && field?.matches('input.term-input') && window.matchMedia?.('(pointer: coarse)').matches) (field as HTMLElement).blur()
    const typed = next.session.history.at(-1)!
    if (lesson && next.session.history.length > stage.session.history.length && lesson.after(next.session.shell, typed)) {
      setHit(typed)
      setLessonOpen(true)
      setHintOpen(false)
    }
    setStage(next)
    if (next.session.opening) {
      setEditing(next.session.opening)
      setHintOpen(false)
      setLessonOpen(false)
    }
  }

  const closeEditor = () => {
    setEditing(undefined)
    refocus()
  }
  const saveEditor = (content: string) => {
    if (editing !== undefined) setStage((old) => saveFile(old, editing, content))
    closeEditor()
  }

  /** Opens the hint box, with the next hint when asked, and turns the picture to what the hint points at. */
  const openHint = (another: boolean) => {
    const next = another || !stage.hintsShown ? showHint(dismiss(stage)) : dismiss(stage)
    const [first] = hintFocus(next)
    if (first) setPicked(viewFor(first, view.kind === 'repo'))
    setStage(next)
    setHintOpen(true)
    setLessonOpen(false)
    setPane('terminal')
  }

  const phone = useNarrow()
  const picture = pane === 'picture'
  const closePicture = useBackClose(picture, () => setPane('terminal'))
  const swipePicture = useSwipeDown(closePicture)
  // Focus follows the sheet in, and back to the row that opened it.
  const pictureClose = useRef<HTMLButtonElement>(null)
  const pictureOpen = useRef<HTMLButtonElement>(null)
  const wasPicture = useRef(false)
  const leavingPicture = useRef<Animation>(undefined)
  useEffect(() => {
    // The terminal stops being inert first: an inert button cannot take focus back.
    document.querySelector('.panes .term')?.toggleAttribute('inert', picture && !!window.matchMedia?.(PICTURE_SHEET).matches)
    if (picture) pictureClose.current?.focus({ preventScroll: true })
    else if (wasPicture.current) pictureOpen.current?.focus({ preventScroll: true })
    wasPicture.current = picture
  }, [picture])
  // The picture stays on the page, so it is held in view until it has slid away.
  useLayoutEffect(() => {
    const work = document.querySelector<HTMLElement>('.work')
    const sheet = work?.querySelector<HTMLElement>('.picture')
    if (!picture || !work || !sheet) return
    // Opened again while it was still sliding away.
    leavingPicture.current?.cancel()
    leavingPicture.current = undefined
    delete work.dataset.leaving
    return () => {
      const from = pulled(sheet)
      sheet.style.translate = ''
      if (!window.matchMedia?.(PICTURE_SHEET).matches || !timing('--d-quick').duration) return
      work.dataset.leaving = ''
      const going = slideAway(sheet, from)
      leavingPicture.current = going
      going.onfinish = () => {
        delete work.dataset.leaving
        going.cancel()
      }
    }
  }, [picture])
  const peek = view.kind === 'repo' ? strings.peek.repo(view.working.filter((file) => file.kind !== 'clean').length, view.staged.length, view.head) : strings.peek.folder

  // The level list hands focus back to whatever opened it.
  const opener = useRef<HTMLElement>(null)
  const openLevels = (from: HTMLElement) => {
    opener.current = from
    setCard('levels')
  }
  const closeLevels = () => {
    setCard(undefined)
    requestAnimationFrame(() => opener.current?.focus())
  }

  const closeHint = () => {
    setHintOpen(false)
    refocus()
  }

  const closeLesson = () => {
    setLessonOpen(false)
    refocus()
  }
  const lesson = level.shellNotes?.[stage.session.shell.shell]?.lesson
  const point = lesson && { lesson, shell: stage.session.shell.shell, typed: hit, used: stage.session.history.some(lesson.used) }
  const livePoint = lessonOpen && hit !== undefined && point
  const changeShell = () => {
    setLessonOpen(false)
    setCard('shell')
  }

  const openClear = () => {
    setClearSeen(true)
    setCard('clear')
  }
  // Last level: the way forward is the Logbook.
  const goNext = () => {
    if (isLast) location.hash = `#/logbook/${level.id}`
    else onPick(index + 1)
  }

  const keepGoing = () => {
    setStage(dismiss)
    refocus()
  }

  const checkIt = () => {
    const next = check(stage)
    if (next.checked === 'clear') {
      setEarned(xpEarned(progress, level.id, spent))
      if (!setComplete(progress, level.set) && setComplete(passLevel(progress, level.id, spent), level.set)) setFinished(true)
    }
    setProgress((old) => (next.checked === 'clear' ? passLevel(old, level.id, spent) : failCheck(old, level.id)))
    setStage(next)
  }

  // Esc closes whatever is on top. The cards handle their own.
  useEffect(() => {
    if (!active) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || card || event.defaultPrevented) return
      if (stage.checked) keepGoing()
      else if (picture) closePicture()
      else if (livePoint) closeLesson()
      else if (hintShowing) closeHint()
      else if (full) setFull(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const fullLabel = full ? strings.terminal.exitFull : strings.terminal.full
  // In the terminal's title strip on a wide screen, in the picture's peek row on a phone.
  const tools = (
    <div className="term-tools">
      <button type="button" className="tool hit" aria-label={fullLabel} title={fullLabel} onClick={() => setFull(!full)}>
        <Icon name={full ? 'shrink' : 'grow'} />
      </button>
      <button type="button" className="tool hit" aria-label={strings.terminal.reset} title={strings.terminal.reset} onClick={() => (typedThisRun(stage) ? setCard('reset') : restart())}>
        <Icon name="reset" />
      </button>
    </div>
  )

  const hintPanel = (sheet: boolean) => (
    <HintPanel sheet={sheet} done={stage.goals.every(Boolean)} hints={hintsOf(stepFor(stage))} shown={stage.hintsShown} showSetup={level.id === PUSH_LEVEL.id && !progress.setupDone && !stage.session.shell.git.signedIn.has('github.com')} onNext={() => openHint(true)} onClose={closeHint} onPicture={phone && hintFocus(stage).length ? () => setPane('picture') : undefined} />
  )

  // Phone and tablet: the terminal's title strip holds what looks at it and what clears it.
  // Pressing these must not blur the command line first: the rows hidden while typing would come back and move the button from under the finger.
  const phoneTools = (
    <div className="term-tools" onPointerDown={(event) => event.preventDefault()}>
      <button ref={pictureOpen} type="button" className="strip-button goal-picture" aria-label={`${strings.peek.label}: ${peek}. ${strings.peek.open}`} title={strings.peek.label} onClick={() => setPane('picture')}>
        <Icon name="graph" />
      </button>
      <button type="button" className="strip-button" aria-label={fullLabel} title={fullLabel} aria-pressed={full} onClick={() => setFull(!full)}>
        <Icon name={full ? 'shrink' : 'grow'} />
      </button>
      <button type="button" className="strip-button" aria-label={strings.terminal.reset} title={strings.terminal.reset} onClick={() => (typedThisRun(stage) ? setCard('reset') : restart())}>
        <Icon name="reset" />
      </button>
    </div>
  )

  return (
    <div className={full ? 'app is-level is-full' : 'app is-level'} data-tone={TONES[(levelNumber(level) - 1) % TONES.length]}>
      {phone ? (
        <PhoneBar
          progress={progress}
          theme={theme}
          onTheme={onTheme}
          logbookHref={`#/logbook/${level.id}`}
          backHref="#/"
          extra={hostSwitch}
          title={
            <h1 className="phone-title">
              <button type="button" className="level-open" aria-haspopup="dialog" aria-label={`${title}. ${strings.levelList.open(levelNumber(level), inSet(levels, level.set).length)}`} onClick={(event) => openLevels(event.currentTarget)}>
                <span>{strings.phone.level(levelNumber(level))}</span>
                <Icon name="down" />
              </button>
            </h1>
          }
        />
      ) : (
        <>
          <Header id={level.id} xp={progress.xp} streak={progress.streak} theme={theme} onTheme={onTheme} />
          <Mission title={title} brief={level.report} onNote={() => setCard('note')} />
        </>
      )}
      <main className={`work show-${pane}`}>
        <div className="panes">
          {/* Phone and tablet: one framed card, as in setup. On desktop these boxes add nothing. */}
          <div className={phone ? 'phone-setup' : 'frame-plain'}>
          <div className={phone ? 'setup-frame level-frame' : 'frame-plain'}>
          {phone && <PhoneLevelHead level={level} title={title} stage={stage} onNote={() => (setReading(true), setCard('note'))} />}
          <Terminal
            session={stage.session}
            said={stage.said}
            chips={level.chips(stage.session.shell.shell)}
            where={showPath(stage.session.shell.shell, stage.session.shell.cwd)}
            goal={phone ? undefined : <GoalStrip stage={stage} />}
            tools={phone ? phoneTools : tools}
            hint={phone ? undefined : livePoint ? <LearningPoint {...livePoint} onClose={closeLesson} onSwitch={changeShell} /> : hintShowing ? hintPanel(false) : undefined}
            focusKey={focusKey}
            onSession={(session) => setStage((current) => setSession(current, session))}
            onEnter={enter}
            onChangeShell={() => setCard('shell')}
            extra={phone ? undefined : hostSwitch}
            notice={
              wrongHost && (
                <div className="host-tip" role="status">
                  <span>{strings.terminal.hostWrong(hosts[stage.host].name, hosts[wrongHost].tool, hosts[wrongHost].name)}</span>
                  <button type="button" className="host-go" onClick={() => (stage.goals.some(Boolean) ? setAskHost(wrongHost) : switchHost(wrongHost))}>
                    {strings.terminal.hostYes(hosts[wrongHost].name)}
                  </button>
                </div>
              )
            }
            phone={phone}
          />
          {phone && (
            <PhoneLevelFoot
              ready={pills.every((pill) => pill.met)}
              checked={stage.checked}
              openGoal={openGoal}
              broken={pills.some((pill) => pill.keep && !pill.met)}
              hintsShown={spent}
              hintOpen={hintShowing}
              onHint={() => (hintShowing ? closeHint() : openHint(false))}
              onCheck={checkIt}
              onKeepGoing={keepGoing}
              onReset={restart}
              onContinue={openClear}
              onNext={goNext}
              after={afterCard}
              last={isLast}
            />
          )}
          </div>
          </div>
          <div className="picture">
            {/* Phone: the picture is a sheet over the terminal, with its own head. */}
            <div className="picture-head" {...swipePicture}>
              <span className="grab" aria-hidden="true" />
              <b>{strings.peek.label}</b>
              <button ref={pictureClose} type="button" className="icon-button" aria-label={strings.peek.close} onClick={closePicture}>
                <Icon name="x" />
              </button>
            </div>
            <Visual
              key={stage.start}
              view={view}
              summary={repoSummary(view)}
              selected={selected}
              onSelect={setPicked}
              focus={lit}
              shown={!phone || picture}
              fresh={stage.fresh}
              ran={stage.ran}
              changed={stage.changed}
            />
          </div>
        </div>
      </main>
      {!phone && (
        <ActionBar
          steps={<LevelSteps levels={levels} current={index} records={progress.levels} onPick={onPick} onOpen={openLevels} />}
          pills={pills}
          hintsShown={spent}
          hintOpen={hintShowing}
          checked={stage.checked}
          openGoal={openGoal}
          onHint={() => (hintShowing ? closeHint() : openHint(false))}
          onCheck={checkIt}
          onKeepGoing={keepGoing}
          onShowHint={() => openHint(true)}
          onReset={restart}
          onContinue={openClear}
          onNext={goNext}
          after={afterCard}
          last={isLast}
        />
      )}
      {card === 'note' && <LevelNote key={level.id} number={levelNumber(level)} level={level} point={hit === undefined ? undefined : point} title={title} attempt={before ? before + 1 : undefined} met={stage.goals} passedStars={passedStars} reading={phone && reading} beginnerTip={level.set === 'pro' && levelNumber(level) === 1 && !setComplete(progress, 'rookie')} onClose={closeCard} />}
      {card === 'levels' && <LevelList levels={levels} current={index} records={progress.levels} onPick={(at) => (at === index ? closeLevels() : onPick(at))} onClose={closeLevels} />}
      {phone && hintShowing && !picture && !card && (
        <Dialog label={strings.hints.label} closeLabel={strings.hints.close} onClose={closeHint} className="card hint-card">
          {hintPanel(true)}
        </Dialog>
      )}
      {phone && livePoint && !picture && !card && (
        <Dialog label={strings.lesson.heading} closeLabel={strings.lesson.close} onClose={closeLesson} className="card hint-card">
          <LearningPoint sheet {...livePoint} onClose={closeLesson} onSwitch={changeShell} />
        </Dialog>
      )}
      {editing !== undefined && stage.session.shell.fs.get(editing)?.kind === 'file' && (
        <EditorSheet
          key={editing}
          name={editing.slice(editing.lastIndexOf('/') + 1)}
          content={(stage.session.shell.fs.get(editing) as { content: string }).content}
          onSave={saveEditor}
          onClose={closeEditor}
        />
      )}
      {card === 'reset' && (
        <Dialog label={strings.phone.resetTitle} closeLabel={strings.phone.resetNo} onClose={closeCard} className="card is-ask">
          <h2>{strings.phone.resetTitle}</h2>
          <p>{strings.phone.resetAsk}</p>
          <div className="card-actions lb-confirm">
            <button type="button" className="sticker-btn is-primary" data-autofocus onClick={closeCard}>{strings.phone.resetNo}</button>
            <button type="button" className="sticker-btn" onClick={restart}>{strings.terminal.reset}</button>
          </div>
        </Dialog>
      )}
      {askHost && (
        <Dialog label={strings.terminal.hostAsk(hosts[askHost].name)} closeLabel={strings.terminal.hostNo} onClose={() => { setAskHost(undefined); refocus() }} className="card is-ask">
          <h2>{strings.terminal.hostAsk(hosts[askHost].name)}</h2>
          <p>{strings.terminal.hostRestart}</p>
          <div className="card-actions lb-confirm">
            <button type="button" className="sticker-btn is-primary" data-autofocus onClick={() => { setAskHost(undefined); refocus() }}>{strings.terminal.hostNo}</button>
            <button type="button" className="sticker-btn" onClick={() => switchHost(askHost)}>{strings.terminal.hostYes(hosts[askHost].name)}</button>
          </div>
        </Dialog>
      )}
      {card === 'shell' && <ShellPicker current={stage.session.shell.shell} started={stage.session.history.length > 0} onPick={switchShell} onClose={closeCard} />}
      {card === 'clear' && (
        <ClearCard
          id={levelNumber(level)}
          title={title}
          takeaway={level.takeaway}
          debrief={level.debrief}
          point={point}
          steps={level.realWorld(stage.session.shell.shell)}
          hints={spent}
          earned={earned}
          onClose={() => setCard(undefined)}
          onReplay={playAgain}
          onNext={isLast ? undefined : () => onPick(index + 1)}
          onFinish={finished ? () => setCard('finish') : undefined}
          onLogbook={isLast ? () => { setCard(undefined); location.hash = `#/logbook/${level.id}` } : undefined}
        />
      )}
      {card === 'finish' && (
        <SetFinish
          set={level.set}
          onNextSet={level.set === 'rookie' ? () => { setCard(undefined); onPick(levels.indexOf(inSet(levels, 'pro')[0])) } : undefined}
          onShare={() => setCard('post')}
          onClose={closeCard}
        />
      )}
      {card === 'post' && <PostCreator set={level.set} onClose={closeCard} />}
    </div>
  )
}
