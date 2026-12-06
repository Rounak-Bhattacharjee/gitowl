import { useEffect, useRef, useState } from 'react'
import { shortTitle } from '../home'
import { levels } from '../levels'
import { exportProgress, fresh, minutesTaken, nextLevel, passedCount, record, tryParse, xpFor, type Progress } from '../progress'
import { buildReport } from '../report'
import { strings } from '../strings'
import { Icon } from './Icon'
import { PixelIcon } from './PixelIcon'
import { Stars } from './Stars'

const text = strings.logbook

type Props = { progress: Progress; setProgress: (change: (old: Progress) => Progress) => void; fromLevel?: number }

/** Two failed checks, or two hints, is when a level earns its tip. */
const needsTip = (failed: number, hints: number) => failed >= 2 || hints >= 2

export function Logbook({ progress, setProgress, fromLevel }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const resetButton = useRef<HTMLButtonElement>(null)
  const keepButton = useRef<HTMLButtonElement>(null)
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
  useEffect(() => {
    if (asking) keepButton.current?.focus()
  }, [asking])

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
      link.click()
      URL.revokeObjectURL(url)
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
        <h2 id="lb-levels" className="lb-h2">{text.levelsHeading}</h2>
        {empty && <p className="lb-empty">{text.empty}</p>}
        <ol aria-label={text.levelsLabel}>
          {levels.map((level) => {
            const saved = record(progress, level.id)
            const started = saved.started || saved.passed
            const state = saved.passed ? 'done' : started ? 'unfinished' : 'fresh'
            const status = saved.passed ? text.passed : started ? text.unfinished : text.notStarted
            const isOpen = open.has(level.id)
            const minutes = minutesTaken(saved)
            const panel = `lb-panel-${level.id}`
            return (
              <li key={level.id} className={`lb-lv is-${state}${isOpen ? ' is-open' : ''}`} data-level={level.id}>
                <h3>
                  <button type="button" className="lb-toggle" aria-expanded={isOpen} aria-controls={panel} onClick={() => toggle(level.id)}>
                    <span className="lb-art" aria-hidden="true">
                      <span className="lb-num">{level.id}</span>
                      <PixelIcon level={level.id} />
                    </span>
                    <span className="lb-main">
                      <span className="lv-chapter">{strings.header.chapters[level.chapter]}</span>
                      <span className="lv-title">{shortTitle(level.title)}</span>
                    </span>
                    <span className="lb-tag">
                      {saved.passed && <Icon name="tick" />}
                      {status}
                    </span>
                    <span className="lb-stars">{saved.passed ? <Stars count={saved.stars} /> : null}</span>
                    <Icon name="down" className="lb-chevron" />
                  </button>
                </h3>
                <div id={panel} className="lb-panel" role="region" aria-label={`${shortTitle(level.title)}: ${status}`} hidden={!isOpen}>
                  {started ? (
                    <dl className="lb-facts">
                      <div><dt>{text.failed}</dt><dd>{saved.failedChecks}</dd></div>
                      <div><dt>{text.hints}</dt><dd>{saved.hintsUsed}</dd></div>
                      <div>
                        <dt>{text.took}</dt>
                        <dd className={minutes === null ? 'is-text' : undefined}>{minutes === null ? text.noTime : text.minutes(minutes)}</dd>
                      </div>
                      {saved.passed && <div><dt>{text.reward(xpFor(saved.stars), saved.stars)}</dt></div>}
                    </dl>
                  ) : (
                    <p className="lb-note">{text.notStartedBody}</p>
                  )}
                  <p className="lb-story"><b>{text.incident}</b> {level.report}</p>
                  {saved.passed && <p className="lb-story"><b>{text.learned}</b> {level.takeaway}</p>}
                  {started && needsTip(saved.failedChecks, saved.hintsUsed) && (
                    <p className="lb-tip"><b>{text.tipLabel}</b> {text.tips[level.id - 1]}</p>
                  )}
                  <a className="text-link" href={`#/level/${level.id}`}>
                    {text.openLevel(level.id, started)}
                    <Icon name="down" className="lb-go" />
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
          <button type="button" className="sticker-btn" ref={resetButton} onClick={() => setAsking(true)} aria-expanded={asking} hidden={asking}>{text.reset}</button>
        </div>
        {asking && (
          <div className="lb-confirm" role="group" aria-label={text.reset}>
            <p>{text.resetAsk}</p>
            <button type="button" className="sticker-btn is-primary" ref={keepButton} onClick={cancelReset}>{text.resetNo}</button>
            <button type="button" className="sticker-btn" onClick={reset}>{text.resetYes}</button>
          </div>
        )}
        <p className="lb-message" role="status">{message}</p>
      </section>
    </>
  )
}

/** The dark band before the footer: one button that copies the report. */
export function LogbookEnd({ progress }: { progress: Progress }) {
  const t = text.testers
  const report = buildReport(progress)
  const [status, setStatus] = useState<'copied' | 'failed'>()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }
  return (
    <div className="home-end lb-end">
      <div className="home-wrap">
        <section className="lb-end-grid" aria-labelledby="lb-end">
          <div className="real-copy">
            <h2 id="lb-end" className="real-title">{t.heading}</h2>
            <p className="real-lead">{t.lead}</p>
          </div>
          <div className="lb-end-act">
            <button type="button" className="real-go" onClick={copy}>
              <span>{t.copy}</span>
            </button>
            <p className="lb-message" role="status">{status === 'copied' ? t.copied : status === 'failed' ? t.failed : ''}</p>
            {status === 'failed' && <textarea className="logbook-report" aria-label={t.reportTitle} value={report} readOnly rows={6} onFocus={(event) => event.target.select()} />}
          </div>
        </section>
      </div>
    </div>
  )
}
