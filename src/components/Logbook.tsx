import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { detectShell } from '../engine/profiles'
import { shortTitle } from '../home'
import { inSet, levelNumber, levels, levelTag, type Level, type SetId } from '../levels'
import { canSave, exportProgress, fresh, MAX_FILE, minutesTaken, nextLevel, record, setDoneForReal, tryParse, xpFor, type Progress } from '../progress'
import { saveFile, saveFileAndWait } from '../saveFile'
import { buildReport, deviceText, feedbackUrl, stalledAt, tookText, type Answers } from '../report'
import { REPO_URL } from './Header'
import { strings } from '../strings'
import { useResultLine } from '../hooks/useResultLine'
import { useResult } from './FloatingNote'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { SetPicker } from './SetPicker'
import { LevelStars, TONES } from './LevelCard'
import { ThickPiece } from './Piece'
import { Pins } from './Pins'
import { RealTerm } from './RealTerm'
import { LEVEL_ART, NAMED_ART } from '../pixelArt'

const text = strings.logbook

type Props = { set: SetId; onSet: (set: SetId) => void; progress: Progress; setProgress: (change: (old: Progress) => Progress) => void; fromLevel?: number }

/** Two failed checks, or two hints, is when a level earns its tip. */
const needsTip = (failed: number, hints: number) => failed >= 2 || hints >= 2

type RealProps = { steps: readonly string[]; done: boolean; onDone: (done: boolean) => void }

/** The level's steps for the player's own computer: one quiet line until asked for (owner, 2027-01-01). Ticked, the line itself says so. */
function ForReal({ steps, done, onDone }: RealProps) {
  return (
    <details className="lb-fold">
      <summary>
        {done && <Icon name="tick" className="lb-fold-done" />}
        <span>{done ? text.realDone : strings.result.realSummary}</span>
        <Icon name="down" className="lb-fold-arrow" />
      </summary>
      <ol className="lb-steps">
        {steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      <p className="lb-care">{strings.result.realBody}</p>
      <label className="lb-did">
        <input type="checkbox" checked={done} onChange={(event) => onDone(event.target.checked)} />
        <span>{text.realTick}</span>
      </label>
    </details>
  )
}

export function Logbook({ set, onSet, progress, setProgress, fromLevel }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const resetButton = useRef<HTMLButtonElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const importButton = useRef<HTMLButtonElement>(null)
  const shown = inSet(levels, set)
  const [saving] = useState(() => canSave())
  // Each set opens on the level to play next.
  const nextIn = (list: readonly Level[]) => nextLevel(progress, list.map((level) => level.id))
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set([nextIn(inSet(levels, 'rookie')), nextIn(inSet(levels, 'pro'))].filter((id) => id !== undefined)))
  const [asking, setAsking] = useState(false)
  // A good file waiting for the player to say it may replace what is here.
  const [pending, setPending] = useState<Progress>()
  // Import and Erase change how much of the page sits above the progress box, so it would jump away from the finger
  // (owner's iPhone, 2026-12-28). The page scrolls by that change, keeping the box where it was on screen. It waits a
  // frame, until the page has also changed address if a level was open behind the Logbook.
  const safeBox = useRef<HTMLElement>(null)
  const { phone, say, line, float } = useResult(safeBox)
  const boxWasAt = useRef<number | undefined>(undefined)
  const holdBox = () => {
    boxWasAt.current = safeBox.current?.getBoundingClientRect().top
  }
  useLayoutEffect(() => {
    const from = boxWasAt.current
    if (from === undefined) return
    boxWasAt.current = undefined
    requestAnimationFrame(() => {
      const box = safeBox.current
      if (box) window.scrollBy(0, box.getBoundingClientRect().top - from)
    })
  }, [progress])
  const done = shown.filter((level) => record(progress, level.id).passed).length
  // The steps of the terminal and host the player uses.
  const shell = progress.shell ?? detectShell(navigator.userAgent)
  const stepsOf = (level: Level) => (level.forHost?.(progress.host ?? 'github') ?? level).realWorld(shell)
  const empty = !shown.some((level) => record(progress, level.id).started || record(progress, level.id).passed)
  const totals = [
    { label: text.xp, value: strings.home.count(progress.xp), tone: 'gold' },
    { label: text.streak, value: strings.home.count(progress.streak), tone: 'pink' },
    { label: strings.home.path.done, value: text.doneValue(done, shown.length), tone: 'green' },
  ]

  useEffect(() => heading.current?.focus({ preventScroll: true }), [])

  const toggle = (id: number) =>
    setOpen((old) => {
      const copy = new Set(old)
      if (!copy.delete(id)) copy.add(id)
      return copy
    })

  // A level kept running behind the Logbook would still hold the old record, so changed progress leaves it.
  const leaveLevel = () => {
    if (fromLevel) location.hash = '#/logbook'
  }

  const download = async () => {
    const file = new Blob([exportProgress(progress)], { type: 'application/json' })
    try {
      // Desktop browsers can ask where to save first: "Saved." waits for that window, and a cancel says nothing.
      if (phone) saveFile(file, text.file)
      else if (!(await saveFileAndWait(file, text.file))) return
      say(text.exported)
    } catch {
      say(text.exportFailed, true)
    }
  }

  const upload = async (file: File | undefined) => {
    if (!file) return
    const imported = file.size > MAX_FILE ? null : tryParse(await file.text().catch(() => ''))
    if (fileInput.current) fileInput.current.value = ''
    if (!imported) say(text.importBad, true)
    // Nothing played here yet: there is nothing to ask about.
    else if (Object.values(progress.levels).some((level) => level.started || level.passed)) {
      // The box hands focus back to whatever had it when it opened: the file picker does not always leave it here.
      importButton.current?.focus()
      setPending(imported)
    } else replace(imported)
  }

  const replace = (imported: Progress) => {
    // The theme and terminal on this browser stay as they are; the record comes from the file.
    holdBox()
    setProgress((old) => ({ ...imported, theme: old.theme, shell: old.shell }))
    say(text.imported)
    leaveLevel()
  }

  const reset = () => {
    holdBox()
    setProgress((old) => ({ ...fresh(), theme: old.theme, shell: old.shell, host: old.host }))
    setAsking(false)
    setOpen(new Set([inSet(levels, 'rookie')[0].id, inSet(levels, 'pro')[0].id]))
    say(text.resetDone)
    leaveLevel()
    queueMicrotask(() => heading.current?.focus({ preventScroll: true }))
  }

  const cancelReset = () => {
    setAsking(false)
    queueMicrotask(() => resetButton.current?.focus())
  }

  return (
    <>
      <section className="lb-head" aria-labelledby="lb-title">
        <div className="path-head">
          <h1 id="lb-title" className="home-h2" ref={heading} tabIndex={-1}>{text.title}</h1>
          <SetPicker set={set} onSet={onSet} records={progress.levels} pieces />
        </div>
        <p className="home-lead">{text.lead}</p>
      </section>

      <dl className="stats-list lb-stats" aria-label={text.statsLabel}>
        {totals.map(({ label, value, tone }) => (
          <div key={label} className="stat-cell" data-tone={tone}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <section className="lb-levels" aria-labelledby="lb-levels">
        {/* The cards say what they are, as the homepage level grid does; the heading is for screen readers. */}
        <h2 id="lb-levels" className="sr-only">{text.levelsHeading}</h2>
        {empty && <p className="lb-empty">{text.empty}</p>}
        <ol aria-label={text.levelsLabel}>
          {shown.map((level) => {
            const number = levelNumber(level)
            const saved = record(progress, level.id)
            const started = saved.started || saved.passed
            const state = saved.passed ? 'done' : started ? 'unfinished' : 'fresh'
            const status = saved.passed ? text.passed : started ? text.unfinished : text.notStarted
            const isOpen = open.has(level.id)
            const panel = `lb-panel-${level.id}`
            return (
              <li key={level.id} className={`lb-lv is-${state}${isOpen ? ' is-open' : ''}`} data-tone={TONES[(number - 1) % TONES.length]}>
                <h3>
                  <button type="button" className="lb-toggle" aria-expanded={isOpen} aria-controls={panel} onClick={() => toggle(level.id)}
                    aria-label={text.cardLabel(number, shortTitle(level.title), status, saved.passed ? strings.home.ticket.starsLabel(saved.stars) : '')}>
                    <span className="lb-art" aria-hidden="true">
                      <span className="lb-num">{number}</span>
                      <ThickPiece rows={LEVEL_ART[level.id]} className="lb-piece" />
                    </span>
                    <span className="lb-main">
                      <span className="lv-chapter">{strings.header.chapters[level.chapter]}</span>
                      <span className="lv-title">{shortTitle(level.title)}</span>
                      {/* One item per command; a flag stays with its command. */}
                      <span className="lv-tags">
                        {strings.home.path.tags[level.id - 1].split(/ (?!-)/).map((command) => <Fragment key={command}><code>{command}</code>{' '}</Fragment>)}
                      </span>
                    </span>
                    <span className="lb-status">
                      {/* The stickers of the homepage's level cards. Nothing to show yet: plain words, no sticker. The button's label says it all. */}
                      {saved.passed && <LevelStars count={saved.stars} />}
                      <span className={started ? 'lb-tag' : 'lb-plain'}>{status}</span>
                    </span>
                    <Icon name="down" className="lb-chevron" />
                  </button>
                </h3>
                <div id={panel} className="lb-panel" role="region" aria-label={`${shortTitle(level.title)}: ${status}`} hidden={!isOpen}>
                  {/* The level's own story line, as the homepage ticket shows it: no label above it. */}
                  <p className="lb-incident">{level.report}</p>
                  {started && (
                    <dl className="stats-list lb-facts" aria-label={text.factsLabel}>
                      <div className="stat-cell"><dt>{text.failed}</dt><dd>{strings.home.count(saved.failedChecks)}</dd></div>
                      <div className="stat-cell"><dt>{text.hints}</dt><dd>{saved.hintsUsed}</dd></div>
                      <div className="stat-cell">
                        <dt>{text.took}</dt>
                        <dd className={minutesTaken(saved) === null ? 'is-text' : undefined}>{tookText(saved)}</dd>
                      </div>
                      {saved.passed && <div className="stat-cell is-xp"><dt>{text.xpEarned}</dt><dd>{xpFor(saved.stars)}</dd></div>}
                    </dl>
                  )}
                  {saved.passed && (
                    <div className="lb-note is-lesson">
                      <p className="lb-note-head"><Icon name="tick" />{text.learned}</p>
                      <p>{level.takeaway}</p>
                    </div>
                  )}
                  {started && needsTip(saved.failedChecks, saved.hintsUsed) && (
                    <div className="lb-note is-tip">
                      <p className="lb-note-head"><Icon name="bulb" />{text.tipLabel}</p>
                      <p>{text.tips[level.id - 1]}</p>
                    </div>
                  )}
                  {saved.passed && (
                    <ForReal steps={stepsOf(level)} done={saved.doneForReal} onDone={(done) => setProgress((old) => setDoneForReal(old, level.id, done))} />
                  )}
                  <a className={state === 'done' ? 'sticker-btn' : 'sticker-btn is-primary'} href={`#/level/${level.id}`}>
                    {text.openLevel(number, state)}
                  </a>
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      <Pins progress={progress} />

      <section ref={safeBox} className="lb-safe" data-tone="blue" aria-labelledby="lb-safe">
        <span className="lb-safe-art" aria-hidden="true">
          <ThickPiece rows={NAMED_ART.safe} className="safe-piece" />
        </span>
        <div className="lb-safe-copy">
          <h2 id="lb-safe" className="lb-h2">{text.safeHeading}</h2>
          <p>{text.safeBody}</p>
          {!saving && <p className="lb-nosave" role="alert">{text.notSaving}</p>}
        </div>
        <div className="lb-safe-actions">
          <button type="button" className="sticker-btn" onClick={() => void download()}>{text.export}</button>
          <button type="button" className="sticker-btn" ref={importButton} onClick={() => fileInput.current?.click()}>{text.import}</button>
          <input ref={fileInput} hidden type="file" accept="application/json,.json" aria-label={text.importPrompt} onChange={(event) => void upload(event.target.files?.[0])} />
          {/* Erasing is rarer and harder to undo, so it is a quieter link, not a third equal button. */}
          <button type="button" className="text-link lb-reset" ref={resetButton} onClick={() => setAsking(true)} aria-haspopup="dialog">{text.reset}</button>
          {line}
        </div>
        {float}
        {asking && (
          // A modal, not an inline panel: erasing is rare and final, so it gets the whole screen's attention.
          <Dialog label={text.resetTitle} closeLabel={text.resetNo} onClose={cancelReset} className="card is-ask">
            <h2>{text.resetTitle}</h2>
            <p>{text.resetAsk}</p>
            <div className="card-actions lb-confirm">
              <button type="button" className="sticker-btn is-primary" data-autofocus onClick={cancelReset}>{text.resetNo}</button>
              <button type="button" className="sticker-btn" onClick={reset}>{text.resetYes}</button>
            </div>
          </Dialog>
        )}
        {pending && (
          <Dialog label={text.importTitle} closeLabel={text.resetNo} onClose={() => setPending(undefined)} className="card is-ask">
            <h2>{text.importTitle}</h2>
            <p>{text.importAsk}</p>
            <div className="card-actions lb-confirm">
              <button type="button" className="sticker-btn is-primary" data-autofocus onClick={() => setPending(undefined)}>{text.resetNo}</button>
              <button type="button" className="sticker-btn" onClick={() => { replace(pending); setPending(undefined) }}>{text.importYes}</button>
            </div>
          </Dialog>
        )}
      </section>
    </>
  )
}

/** The dark band before the footer: one button. The questions live in a card, so the page stays calm. */
export function LogbookEnd({ set, progress }: { set: SetId; progress: Progress }) {
  const t = text.testers
  const shown = inSet(levels, set)
  // The answers live only on this page: closing the card keeps them, leaving the page drops them.
  const [open, setOpen] = useState(false)
  const [answers, setAnswers] = useState<Answers>({})
  const [status, setStatus, statusLine] = useResultLine<'copied' | 'failed' | undefined>(undefined)
  const writeButton = useRef<HTMLButtonElement>(null)
  const added = useRef<HTMLDetailsElement>(null)
  const preview = useRef<HTMLPreElement>(null)
  const shell = t.shells[progress.shell ?? detectShell(navigator.userAgent)]
  const device = deviceText(navigator.userAgent, shell, window.innerWidth, window.innerHeight)
  // The card speaks about where this player is. The push question only makes sense once all levels are done.
  const done = shown.filter((level) => record(progress, level.id).passed).length
  const finished = done === shown.length
  const stalled = finished ? undefined : stalledAt(progress, shown)
  const report = buildReport(progress, { ...answers, device }, stalled ?? null)
  const title = t.title(stalled?.id)
  const answer = (change: Answers) => {
    setAnswers((old) => ({ ...old, ...change }))
    setStatus(undefined)
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }
  const close = () => {
    setOpen(false)
    setStatus(undefined)
    queueMicrotask(() => writeButton.current?.focus())
  }
  // The report prints once, when the terminal scrolls into view.
  const run = useRef<HTMLPreElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (!run.current || typeof IntersectionObserver === 'undefined') return setSeen(true)
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setSeen(true)
      watch.disconnect()
    }, { threshold: 0.4 })
    watch.observe(run.current)
    return () => watch.disconnect()
  }, [])
  // A glimpse of what gets sent, from their own progress.
  const head: ReactNode[] = [
    t.reportTitle,
    <>{t.said.note}: {answers.note?.trim() || <span className="is-ghost">{t.yourWords}</span>}</>,
    ...(stalled ? [`${t.said.stuck}: ${levelTag(stalled)}. ${shortTitle(stalled.title)}`] : []),
    `${t.said.device}: ${device}`,
    '',
  ]
  const rows = shown.map((level) => {
    const saved = record(progress, level.id)
    const state = saved.passed ? 'done' : !saved.started ? 'todo' : saved.failedChecks ? 'stuck' : 'open'
    return <><span className={`is-${state}`}>{t.runStates[state].padEnd(7)}</span>{levelNumber(level)} {shortTitle(level.title)}</>
  })
  // No clipboard: unfold the text and select it, so one keyboard shortcut copies it.
  useEffect(() => {
    const selection = window.getSelection()
    if (status !== 'failed' || !added.current || !preview.current || !selection) return
    added.current.open = true
    preview.current.focus()
    selection.selectAllChildren(preview.current)
  }, [status])
  return (
    <>
    <div className="home-end">
      <div className="home-wrap">
        <section className="home-real lb-real" aria-labelledby="lb-end">
          <div className="real-copy">
            <h2 id="lb-end" className="real-title">{t.heading}</h2>
            <p className="real-lead">{t.lead}</p>
          </div>
          <RealTerm label={t.run}>
            <figcaption className="real-term-bar">
              <span>{t.run}</span>
              <span className="real-term-shell">{t.progress(done, shown.length)}</span>
            </figcaption>
            <pre ref={run} className={seen ? 'mini-term lb-run is-seen' : 'mini-term lb-run'} tabIndex={0} aria-label={t.reportTitle}>
              {[...head, ...rows].map((line, index) => (
                <span key={index} className="mini-line" style={{ '--i': index } as CSSProperties}>{line}</span>
              ))}
              <span className="mini-line" style={{ '--i': head.length + rows.length } as CSSProperties} aria-hidden="true">
                <span className="real-caret" />
              </span>
            </pre>
          </RealTerm>
          <button type="button" className="real-go" ref={writeButton} onClick={() => setOpen(true)} aria-haspopup="dialog">
            <span>{t.write}</span>
          </button>
        </section>
      </div>
    </div>
    {open && (
      // Outside the dark band, so the card keeps the page's own colours and focus ring.
      <Dialog label={title} closeLabel={t.close} onClose={close} className="card lb-feedback">
        <h2>{title}</h2>
        <label className="lb-field">
          <span>{finished ? t.questionDone : t.question(stalled && shortTitle(stalled.title))}</span>
          <textarea rows={4} maxLength={500} data-autofocus placeholder={t.placeholder} value={answers.note ?? ''} onChange={(event) => answer({ note: event.target.value })} />
        </label>
        {finished && <div className="lb-field" role="group" aria-labelledby="lb-pushed">
          <span id="lb-pushed">{t.pushed}</span>
          <div className="lb-chips">
            {t.pushedChoices.map((choice) => (
              <button key={choice} type="button" className="lb-chip" aria-pressed={answers.pushed === choice} onClick={() => answer({ pushed: answers.pushed === choice ? '' : choice })}>{choice}</button>
            ))}
          </div>
        </div>}
        <section className="lb-sent" aria-labelledby="lb-sent">
          <h3 id="lb-sent">{t.sent}</h3>
          <ul>
            {stalled && (
              <li>
                <b>{t.said.stuck} {levelNumber(stalled)}: {shortTitle(stalled.title)}</b>
                <span>{text.counts(record(progress, stalled.id).failedChecks, record(progress, stalled.id).hintsUsed)}</span>
              </li>
            )}
            <li><b>{t.progress(done, shown.length)}</b></li>
            <li><b>{device}</b></li>
          </ul>
        <details ref={added} className="lb-added">
          <summary><span>{t.exact}</span><Icon name="down" /></summary>
          <pre ref={preview} className="mini-term lb-report" tabIndex={0} aria-label={t.reportTitle}>
            {report.split('\n').map((line, index) => (
              <span key={index} className="mini-line">{line}</span>
            ))}
          </pre>
        </details>
        </section>
        {/* A tap here keeps the focus in the text box: otherwise the keyboard closes as the finger goes down, the sheet
            grows under it and the first tap is lost (owner's iPhone, 2026-12-28). Same as the pin's name screen. */}
        <div className="card-actions lb-confirm" onMouseDown={(event) => event.preventDefault()}>
          <a className="sticker-btn is-primary" href={feedbackUrl(REPO_URL, report)} target="_blank" rel="noopener noreferrer">
            {t.send}<span className="sr-only">{t.issueNote}</span>
            <Icon name="external" />
          </a>
        </div>
        <p className="lb-next">{t.next}</p>
        <p className="lb-issue">
          {t.noAccount}{' '}
          <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={copy}>{t.copy}</button>{' '}
          {t.noAccountAfter}
        </p>
        <p ref={statusLine} className="lb-message" role="status">{status === 'copied' ? t.copied : status === 'failed' ? t.failed : ''}</p>
      </Dialog>
    )}
    </>
  )
}
