import { strings } from '../strings'

const REPO_URL = 'https://github.com/Rounak-Bhattacharjee/gitowl'

export function Header({ title, xp, streak }: { title: string; xp: number; streak: number }) {
  const text = strings.header
  return (
    <header className="hud">
      <img className="logo" src="/logo-dark.svg" alt={text.logoAlt} width={323} height={126} />
      <h1>{title}</h1>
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
