import type { CSSProperties } from 'react'
import type { Level } from '../levels'
import { strings } from '../strings'
import { Icon } from './Icon'

export const REPO_URL = 'https://github.com/Rounak-Bhattacharjee/gitowl'
const TOTAL = 8

import type { LevelRecord, Theme } from '../progress'
export type { Theme }

type Props = {
  levels: readonly Level[]
  current: number
  /** Level ids cleared since the page loaded. */
  cleared: ReadonlySet<number>
  /** How much of the current level is done, 0 to 1. */
  progress: number
  xp: number
  streak: number
  /** Saved records, for each level's status in the level menu. */
  records?: Readonly<Record<number, LevelRecord>>
  theme: Theme
  onPick: (index: number) => void
  onTheme: () => void
}

export function Header({ levels, current, cleared, progress, xp, streak, records = {}, theme, onPick, onTheme }: Props) {
  const text = strings.header
  const level = levels[current]
  // Only the level number goes into the issue; nothing the player typed.
  const issue = `${REPO_URL}/issues/new?title=${encodeURIComponent(text.stuckTitle(level.id))}`
  const themeLabel = theme === 'dark' ? text.light : text.dark
  return (
    <header className="hd">
      <a className="logo-link" href="#/" aria-label={strings.home.homeLabel}>
        {/* The bar is dark in both themes, as on the homepage. */}
        <img className="logo" src="/logo-dark.svg" alt="" width={374} height={128} />
      </a>
      {/* Stands in for the map until it exists. The native select sits on top of the drawn button. */}
      <label className="level-menu">
        <span className="sr-only">{text.levelMenu}</span>
        <span aria-hidden="true">
          {text.level(level.id)} <small>{text.ofTotal}</small>
        </span>
        <Icon name="down" />
        <select value={current} onChange={(event) => onPick(Number(event.target.value))}>
          {levels.map((each, index) => (
            <option key={each.id} value={index}>
              {`${strings.levelPicker.option(each.id, each.title)}, ${strings.levelPicker.status(!!records[each.id]?.passed, records[each.id]?.stars ?? 0, !!records[each.id]?.started)}`}
            </option>
          ))}
        </select>
      </label>
      <div className="journey">
        <div className="bar8" role="img" aria-label={text.progress(level.id)}>
          {Array.from({ length: TOTAL }, (_, index) => {
            const id = index + 1
            if (id === level.id) return <i key={id} className="is-now" style={{ '--done': `${Math.round(progress * 100)}%` } as CSSProperties} />
            return <i key={id} className={cleared.has(id) ? 'is-done' : undefined} />
          })}
        </div>
        <p className="chapter">
          {text.chapter(level.chapter + 1)} <b>{text.chapters[level.chapter]}</b>
        </p>
      </div>
      <div className="hud">
        <button type="button" className="icon-button theme-button" aria-label={themeLabel} title={themeLabel} onClick={onTheme}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
        <span className="sep" aria-hidden="true" />
        <p className="stat stat-xp" title={text.xp}>
          <Icon name="coin" />
          <span className="sr-only">{text.xp} </span>
          {xp}
        </p>
        <p className="stat stat-streak" title={text.streak}>
          <Icon name="fire" />
          <span className="sr-only">{text.streak} </span>
          {streak}
        </p>
        <a id="level-logbook" className="icon-button level-logbook" href={`#/logbook/${level.id}`} aria-label={strings.logbook.title} title={strings.logbook.title}>
          <Icon name="book" />
        </a>
        <a className="icon-button stuck" href={issue} target="_blank" rel="noreferrer" aria-label={text.stuckLabel}>
          <Icon name="help" />
          <span>{text.stuck}</span>
        </a>
      </div>
    </header>
  )
}
