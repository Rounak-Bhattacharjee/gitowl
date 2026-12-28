// Pro level 4: the push is rejected because Mia pushed first. Bring her commit in with a merge, then push.
import { ancestors, serverKey, teammatePush, treeOf, workingTree } from '../engine/git/model'
import { configValue } from '../engine/git/config'
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, headTree, repoAt } from './setup'
import { done, inProject, lost } from './step'
import { HOLIDAY, rookieDone, SITE, siteFiles, TEAM_URLS } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l12
const ROOT = SITE
const BANNER = 'Add banner'
const KEY = serverKey(TEAM_URLS.github)!

const find = (state: ShellState, message: string) => [...state.git.commits.values()].find((commit) => commit.message === message)?.id
const main = (state: ShellState) => repoAt(state, ROOT)?.branches.get('main')
const team = (state: ShellState) => state.git.servers.get(KEY)?.get('main')
const has = (state: ShellState, tip: string | undefined, message: string) => {
  const id = find(state, message)
  return !!id && ancestors(state.git, tip).has(id)
}

const bothInMain = (state: ShellState) => has(state, main(state), BANNER) && has(state, main(state), HOLIDAY)
const pushed = (state: ShellState) => !!main(state) && main(state) === team(state) && has(state, team(state), BANNER) && has(state, team(state), HOLIDAY)

function look(state: ShellState, last = ''): Step {
  const t = text.step
  if (l12.goals.every((goal) => goal.check(state))) return done(t.done)
  const repo = repoAt(state, ROOT)
  if (!repo || !main(state)) return lost(t.repoGone)
  if (!has(state, team(state), HOLIDAY)) return lost(t.forced)
  if (!has(state, main(state), BANNER) && !has(state, team(state), BANNER)) return lost(t.lostBanner)

  const current = 'branch' in repo.head ? repo.head.branch : 'HEAD'
  const behind = !has(state, main(state), HOLIDAY)
  const fetched = repo.tracking.get('origin/main') === team(state)

  // Anything not yet committed: unstage, undo edits, remove new files.
  const head = headTree(state, ROOT)
  const work = workingTree(state.fs, ROOT)
  const staged = [...new Set([...head.keys(), ...repo.index.keys()])].some((path) => head.get(path) !== repo.index.get(path))
  const edited = [...head.keys()].filter((path) => work.get(path) !== head.get(path))
  const extra = [...work.keys()].filter((path) => !head.has(path))
  const clean = [
    ...(staged ? ['git restore --staged .'] : []),
    ...(edited.length ? [edited.length === 1 ? `git restore ${edited[0]}` : 'git restore .'] : []),
    ...extra.map((path) => `rm ${path}`),
  ]
  const commands = [
    ...clean,
    ...(current === 'main' ? [] : ['git switch main']),
    ...(behind ? [...(fetched ? [] : ['git fetch']), 'git pull --no-rebase'] : []),
    ...(pushed(state) ? [] : ['git push']),
  ]
  const step = (say: string, how: string, focus: string[]): Step => ({ say, how, then: t.then, commands, focus })

  if (repo.merging) return step(t.merging, t.mergingHow, ['branch:main'])
  if (current !== 'main') return step(t.elsewhere(current), t.elsewhereHow, ['branch:main'])
  if (clean.length) return step(t.leftovers, t.leftoversHow, ['zone:working', 'zone:staging'])
  if (bothInMain(state)) return step(t.joined, t.joinedHow, ['branch:main'])
  if (/^\s*git\s+pull\b/.test(last) && fetched && !/--no-rebase/.test(last)) {
    return configValue(state.git, repo, 'pull.rebase') === 'true' || /--rebase|\s-r\b/.test(last) ? step(t.rebase, t.rebaseHow, ['branch:main']) : step(t.divergent, t.divergentHow, ['branch:main'])
  }
  if (fetched) return step(t.fetched, t.fetchedHow, ['branch:main'])
  return step(t.start, t.startHow, ['zone:commits'])
}

export const l12: Level = {
  id: 12,
  set: 'pro',
  chapter: 4,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  words: text.words,
  learn: text.learn,
  pills: onePerGoal(text.pills),
  debrief: text.debrief,
  start: (shell) => {
    const banner = ['echo \'<div class="banner">Fresh bread every morning</div>\' > banner.html', 'git add banner.html', `git commit -m "${BANNER}"`]
    const state = build(shell, siteFiles(), ROOT, [...rookieDone, ...banner], Object.values(TEAM_URLS))
    // Mia pushed to main from her own computer. Your laptop has not downloaded it.
    const tree = treeOf(state.git, state.git.servers.get(KEY)!.get('main'))
    const git = teammatePush(state.git, TEAM_URLS.github, 'main', HOLIDAY, {
      'index.html': `${tree.get('index.html')}<p>Holiday hours: closed 25 December</p>\n`,
    })
    return { ...state, git, previousCwd: undefined }
  },
  goals: [
    { text: text.goals[0], check: bothInMain },
    { text: text.goals[1], check: pushed },
  ],
  step: (state, last) => inProject(state, look(state, last)),
  chips: () => ['git push', 'git status', 'git fetch', 'git log --oneline --graph --all', 'git pull --no-rebase'],
  realWorld: () => text.realWorld,
}
