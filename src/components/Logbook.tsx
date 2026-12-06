import { useEffect, useRef, useState } from 'react'
import { shortTitle } from '../home'
import { levels } from '../levels'
import { record, xpFor, type Progress } from '../progress'
import { strings } from '../strings'

const text = strings.logbook

type Props = { progress: Progress; fromLevel?: number }

export function Logbook({ progress, fromLevel }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed'>()
  const rows = levels.map((level) => {
    const saved = record(progress, level.id)
    return {
      id: level.id,
      title: shortTitle(level.title),
      started: saved.started || saved.passed,
      passed: saved.passed,
      status: saved.passed ? text.passed : saved.started ? text.unfinished : text.notStarted,
      counts: text.counts(saved.failedChecks, saved.hintsUsed),
      stars: saved.passed ? saved.stars : 0,
    }
  })
  const empty = !rows.some((row) => row.started)
  const totals = [
    { label: text.xp, value: strings.home.count(progress.xp), tone: 'is-xp' },
    { label: text.stars, value: strings.home.count(rows.reduce((count, row) => count + row.stars, 0)) },
    { label: text.streak, value: strings.home.count(progress.streak), tone: 'is-streak' },
    { label: text.retries, value: text.unlimited },
  ]
  const report = [
    text.reportTitle,
    ...totals.map(({ label, value }) => `${label} — ${value}`),
    '',
    ...rows.map((row) => {
      const details: string[] = [row.status]
      if (row.started) details.push(row.counts)
      if (row.passed) details.push(text.reward(xpFor(row.stars), row.stars))
      return `${row.id}. ${row.title} | ${details.join(' | ')}`
    }),
  ].join('\n')

  useEffect(() => heading.current?.focus({ preventScroll: true }), [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  return (
    <>
      <div className="extra-heading logbook-heading">
        <div className="extra-heading">
          <h1 className="home-h2" ref={heading} tabIndex={-1}>{text.title}</h1>
          <p className="home-lead">{text.lead}</p>
        </div>
        <button className="sticker-btn is-primary" type="button" onClick={copy} disabled={empty}>{text.copy}</button>
      </div>
      <dl className="stats-list logbook-totals">
        {totals.map(({ label, value, tone }) => (
          <div key={label} className={tone ? `stat-cell ${tone}` : 'stat-cell'}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <p className="logbook-copy-status" role="status">{copyStatus === 'copied' ? text.copied : copyStatus === 'failed' ? text.copyFailed : ''}</p>
      {copyStatus === 'failed' && (
        <textarea className="logbook-report" aria-label={text.reportTitle} value={report} readOnly rows={6} onFocus={(event) => event.target.select()} />
      )}
      <section className="logbook-results" aria-labelledby="logbook-results">
        <header className="logbook-results-head">
          <h2 id="logbook-results">{text.results}</h2>
          <p>{text.passedCount(rows.filter((row) => row.passed).length, rows.length)}</p>
        </header>
        {empty ? <p className="logbook-empty">{text.empty}</p> : (
          <ol>
            {rows.map((row) => (
              <li key={row.id} className="logbook-row">
                <div className="logbook-name"><span>{row.id}</span><b>{row.title}</b></div>
                <div className="logbook-detail">
                  <span className={row.passed ? 'is-passed' : row.started ? 'is-unfinished' : undefined}>{row.status}</span>
                  {row.started && <span>{row.counts}</span>}
                  {row.passed && <span className="logbook-reward">{text.reward(xpFor(row.stars), row.stars)}</span>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
      <div className="extra-actions">
        <p>{text.reportNote}</p>
        <a className="text-link" href={fromLevel ? `#/level/${fromLevel}` : '#/'}>{fromLevel ? text.backToLevel(fromLevel) : text.backHome}</a>
        <a className="text-link" href="#/setup/terminal/logbook">{text.changeShell}</a>
        <a className="text-link" href="#/setup/github/logbook">{text.practice}</a>
      </div>
    </>
  )
}
