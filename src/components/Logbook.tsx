import { useEffect, useRef, useState } from 'react'
import { shortTitle } from '../home'
import { levels } from '../levels'
import { exportProgress, fresh, minutesTaken, nextLevel, passedCount, record, tryParse, xpFor, type Progress } from '../progress'
import { buildReport, feedbackUrl, tookText } from '../report'
import { REPO_URL } from './Header'
import { strings } from '../strings'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { PixelIcon } from './PixelIcon'
import { Stars } from './Stars'

const text = strings.logbook

type Props = { progress: Progress; setProgress: (change: (old: Progress) => Progress) => void; fromLevel?: number }

/** Not a design value: how long the exported file's link stays alive for the browser to save it. */
const FREE_FILE_AFTER_MS = 10_000

/** Two failed checks, or two hints, is when a level earns its tip. */
const needsTip = (failed: number, hints: number) => failed >= 2 || hints >= 2

export function Logbook({ progress, setProgress, fromLevel }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const resetButton = useRef<HTMLButtonElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const next = nextLevel(progress, levels.map((level) => level.id))
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set(next === undefined ? [] : [next]))
  const [asking, setAsking] = useState(false)
  const [message, setMessage] = useState('')
  const done = passedCount(progress)
  const stars = levels.reduce((sum, level) => sum + (record(progress, level.id).passed ? record(progress, level.id).stars : 0), 0)
  const empty = !levels.some((level) => record(progress, level.id).started || record(progress, level.id).passed)
  const totals = [
    { label: text.xp, value: strings.home.count(progress.xp), tone: 'is-xp' },
    { label: text.stars, value: strings.home.count(stars) },
    { label: text.streak, value: strings.home.count(progress.streak), tone: 'is-streak' },
    { label: text.done, value: text.doneValue(done, levels.length), tone: 'is-done' },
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

  const download = () => {
    try {
      const url = URL.createObjectURL(new Blob([exportProgress(progress)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = text.file
      // In the page and freed a little later: Firefox and Safari can drop a download whose link is freed at once.
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), FREE_FILE_AFTER_MS)
      setMessage(text.exported)
    } catch {
      setMessage(text.importBad)
    }
  }

  const upload = async (file: File | undefined) => {
    if (!file) return
    const imported = file.size > 100_000 ? null : tryParse(await file.text().catch(() => ''))
    if (!imported) {
      setMessage(text.importBad)
    } else {
      // The theme and terminal on this browser stay as they are; the record comes from the file.
      setProgress((old) => ({ ...imported, theme: old.theme, shell: old.shell }))
      setMessage(text.imported)
      leaveLevel()
    }
    if (fileInput.current) fileInput.current.value = ''
  }

  const reset = () => {
    setProgress((old) => ({ ...fresh(), theme: old.theme, shell: old.shell }))
    setAsking(false)
    setOpen(new Set([1]))
    setMessage(text.resetDone)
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
          <span className="set-tag">{text.set}</span>
        </div>
        <p className="home-lead">{text.lead}</p>
      </section>

      <dl className="stats-list lb-stats" aria-label={text.statsLabel}>
        {totals.map(({ label, value, tone }) => (
          <div key={label} className={tone ? `stat-cell ${tone}` : 'stat-cell'}>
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
          {levels.map((level) => {
            const saved = record(progress, level.id)
            const started = saved.started || saved.passed
            const state = saved.passed ? 'done' : started ? 'unfinished' : 'fresh'
            const status = saved.passed ? text.passed : started ? text.unfinished : text.notStarted
            const isOpen = open.has(level.id)
            const panel = `lb-panel-${level.id}`
            return (
              <li key={level.id} className={`lb-lv is-${state}${isOpen ? ' is-open' : ''}`} data-level={level.id}>
                <h3>
                  <button type="button" className="lb-toggle" aria-expanded={isOpen} aria-controls={panel} onClick={() => toggle(level.id)}
                    aria-label={text.cardLabel(level.id, shortTitle(level.title), status, saved.passed ? strings.home.ticket.starsLabel(saved.stars) : '')}>
                    <span className="lb-art" aria-hidden="true">
                      <span className="lb-num">{level.id}</span>
                      <PixelIcon level={level.id} />
                    </span>
                    <span className="lb-main">
                      <span className="lv-chapter">{strings.header.chapters[level.chapter]}</span>
                      <span className="lv-title">{shortTitle(level.title)}</span>
                      <code className="lv-tags">{strings.home.path.tags[level.id - 1]}</code>
                    </span>
                    <span className="lb-status">
                      <span className="lb-tag">
                        {saved.passed && <Icon name="tick" />}
                        {status}
                      </span>
                      {saved.passed && <Stars count={saved.stars} />}
                      {state === 'unfinished' && saved.goalsTotal > 0 && <span className="lb-goals">{strings.home.path.goals(saved.goalsMet, saved.goalsTotal)}</span>}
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
                  <a className={state === 'done' ? 'sticker-btn' : 'sticker-btn is-primary'} href={`#/level/${level.id}`}>
                    {text.openLevel(level.id, state)}
                  </a>
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="lb-safe" aria-labelledby="lb-safe">
        <div className="lb-safe-copy">
          <h2 id="lb-safe" className="lb-h2">{text.safeHeading}</h2>
          <p>{text.safeBody}</p>
        </div>
        <div className="lb-safe-actions">
          <button type="button" className="sticker-btn" onClick={download}>{text.export}</button>
          <button type="button" className="sticker-btn" onClick={() => fileInput.current?.click()}>{text.import}</button>
          <input ref={fileInput} hidden type="file" accept="application/json,.json" aria-label={text.importPrompt} onChange={(event) => void upload(event.target.files?.[0])} />
          {/* Erasing is rarer and harder to undo, so it is a quieter link, not a third equal button. */}
          <button type="button" className="text-link lb-reset" ref={resetButton} onClick={() => setAsking(true)} aria-haspopup="dialog">{text.reset}</button>
          {/* Under the buttons and always one line tall, so a message never moves the page. */}
          <p className="lb-message" role="status">{message}</p>
        </div>
        {asking && (
          // A modal, not an inline panel: erasing is rare and final, so it gets the whole screen's attention.
          <Dialog label={text.resetTitle} closeLabel={text.resetNo} onClose={cancelReset}>
            <h2>{text.resetTitle}</h2>
            <p>{text.resetAsk}</p>
            <div className="card-actions lb-confirm">
              <button type="button" className="sticker-btn is-primary" data-autofocus onClick={cancelReset}>{text.resetNo}</button>
              <button type="button" className="sticker-btn" onClick={reset}>{text.resetYes}</button>
            </div>
          </Dialog>
        )}
      </section>
    </>
  )
}

/** The dark band before the footer, laid out like the homepage ending: copy left, the report itself right, one wide button. */
export function LogbookEnd({ progress }: { progress: Progress }) {
  const t = text.testers
  const report = buildReport(progress)
  const preview = useRef<HTMLPreElement>(null)
  const [status, setStatus] = useState<'copied' | 'failed'>()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report)
      setStatus('copied')
    } catch {
      // No clipboard: select the preview so one keyboard shortcut copies it.
      setStatus('failed')
      const box = preview.current
      const selection = window.getSelection()
      if (box && selection) {
        box.focus()
        selection.selectAllChildren(box)
      }
    }
  }
  return (
    <div className="home-end">
      <div className="home-wrap">
        <section className="home-real lb-real" aria-labelledby="lb-end">
          <div className="real-copy">
            <h2 id="lb-end" className="real-title">{t.heading}</h2>
            <p className="real-lead">{t.lead}</p>
          </div>
          <figure className="real-term" aria-labelledby="lb-report-bar">
            <figcaption className="real-term-bar">
              <span id="lb-report-bar">{t.bar}</span>
              <span className="real-term-shell">{t.kind}</span>
            </figcaption>
            {/* Scrolls when long, so it is a tab stop: keyboard users can read every line too. */}
            <pre ref={preview} className="mini-term lb-report" tabIndex={0} aria-label={t.reportTitle}>
              {report.split('\n').map((line, index) => (
                <span key={index} className="mini-line">{line}</span>
              ))}
            </pre>
          </figure>
          {/* One action: GitHub opens with the report filled in. A silent copy rides along in case the page drops it. */}
          <div className="lb-copy-wrap">
            <a
              className="real-go"
              href={feedbackUrl(REPO_URL, report)}
              target="_blank"
              rel="noreferrer"
              onClick={() => void navigator.clipboard?.writeText(report).catch(() => undefined)}
            >
              <span>{t.send}<span className="sr-only">{t.sendNote}</span></span>
              <Icon name="external" className="lb-copy-icon" />
            </a>
            <div className="lb-copy-after">
              <p className="lb-fallback">
                {t.fallbackBefore}{' '}
                <button type="button" className="lb-copy-link" onClick={copy}>{t.copy}</button>{' '}
                {t.fallbackAfter}
              </p>
              <p className="lb-message" role="status">{status === 'copied' ? t.copied : status === 'failed' ? t.failed : ''}</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
