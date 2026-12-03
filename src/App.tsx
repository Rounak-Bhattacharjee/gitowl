import { useState } from 'react'
import { ActionBar } from './components/ActionBar'
import { Header } from './components/Header'
import { RepoPanel } from './components/RepoPanel'
import { StoryCard } from './components/StoryCard'
import { Terminal } from './components/Terminal'
import { strings } from './strings'

export function App() {
  const [repoHidden, setRepoHidden] = useState(false)
  const [note, setNote] = useState<string>(strings.actions.preview)
  const notYet = (name: string) => setNote(strings.actions.notYet(name))

  return (
    <div className="app">
      <Header title={strings.l6.title} xp={0} streak={0} />
      <main className={repoHidden ? 'stage repo-hidden' : 'stage'}>
        <div className="work">
          <StoryCard />
          <Terminal onChip={notYet} />
          <details className="real">
            <summary>{strings.real.summary}</summary>
            <p>{strings.real.body}</p>
          </details>
        </div>
        <div className="dock">
          <RepoPanel hidden={repoHidden} onToggleHidden={() => setRepoHidden((value) => !value)} />
          <ActionBar note={note} onPress={notYet} />
        </div>
      </main>
    </div>
  )
}
