import type { Level } from '../levels'
import { strings } from '../strings'

const REPO_URL = 'https://github.com/Rounak-Bhattacharjee/gitowl'

type Props = { title: string; xp: number; streak: number; levels: readonly Level[]; current: number; onPick: (index: number) => void }

export function Header({ title, xp, streak, levels, current, onPick }: Props) {
  const text = strings.header
  return (
    <header className="hud">
      <img className="logo" src="/logo-dark.svg" alt={text.logoAlt} width={323} height={126} />
      <h1>{title}</h1>
      {/* Stands in for the map until it exists. */}
      <label className="level-pick">
        <span>{strings.levelPicker.label}</span>
        <select value={current} onChange={(event) => onPick(Number(event.target.value))}>
          {levels.map((level, index) => (
            <option key={level.id} value={index}>
              {strings.levelPicker.option(level.id, level.title)}
            </option>
          ))}
        </select>
      </label>
      <dl className="counters">
        <div>
          <dt>{text.xp}</dt>
          <dd>{xp}</dd>
        </div>
        <div>
          <dt>{text.streak}</dt>
          <dd>{streak}</dd>
        </div>
      </dl>
      <a className="repo-link" href={REPO_URL} aria-label={text.repoLinkLabel}>
        {text.repoLink}
      </a>
    </header>
  )
}
