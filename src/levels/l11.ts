// Pro level 3: Mia pushed to main. Fetch, look, drop the red test line, then pull.
import { gitCommands } from '../engine/git'
import { ancestors, serverKey, teammatePush, treeOf, workingTree } from '../engine/git/model'
import { execute, type ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, headTree, isClean, repoAt } from './setup'
import { done, inProject, lost } from './step'
import { HOLIDAY, rookieDone, SITE, siteFiles, TEAM_URLS } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l11
const ROOT = SITE
const RED = 'body { background: red; }'
const KEY = serverKey(TEAM_URLS.github)!

const mia = (state: ShellState) => [...state.git.commits.values()].find((commit) => commit.message === HOLIDAY)!.id
const main = (state: ShellState) => repoAt(state, ROOT)?.branches.get('main')
const hasHours = (state: ShellState) => ancestors(state.git, main(state)).has(mia(state))
const red = (files: ReadonlyMap<string, string>) => [...files.values()].some((content) => content.includes(RED))
const redCommitted = (state: ShellState) => [...ancestors(state.git, main(state))].some((id) => red(treeOf(state.git, id)))

const gone = (state: ShellState) => isClean(state, ROOT) && !red(workingTree(state.fs, ROOT)) && !redCommitted(state)

function look(state: ShellState, last = ''): Step {
  const t = text.step
  if (l11.goals.every((goal) => goal.check(state))) return done(t.done)
  const repo = repoAt(state, ROOT)
  if (!repo || !main(state)) return lost(t.repoGone)
  const team = state.git.servers.get(KEY)!.get('main')!
  const theirs = ancestors(state.git, team)
  if (!theirs.has(mia(state))) return lost(t.forced)

  const current = 'branch' in repo.head ? repo.head.branch : 'HEAD'
  const behind = !hasHours(state)
  const fetched = repo.tracking.get('origin/main') === team
  const ahead = [...ancestors(state.git, main(state))].filter((id) => !theirs.has(id)).length
  const reset = ahead > 0 && (behind || redCommitted(state))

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
    ...(behind && !fetched ? ['git fetch'] : []),
    ...(behind ? ['git diff main origin/main'] : []),
    ...clean,
    ...(current === 'main' ? [] : ['git switch main']),
    ...(reset ? [`git reset --hard HEAD~${ahead}`] : []),
    ...(behind ? ['git pull'] : []),
  ]
  const step = (say: string, how: string, focus: string[]): Step => ({ say, how, then: t.then, commands, focus })

  if (reset) return step(redCommitted(state) ? t.committed : t.extraCommit, t.committedHow, ['branch:main'])
  if (current !== 'main') return step(t.elsewhere(current), t.elsewhereHow, ['branch:main'])
  if (!behind) return step(t.leftovers, t.leftoversHow, ['zone:working', 'zone:staging'])
  if (!clean.length) return step(t.clean, t.cleanHow, ['branch:main'])
  if (fetched && /^\s*git\s+(pull|merge)\b/.test(last)) return step(t.refused, t.refusedHow, [`${ROOT}/style.css`])
  if (fetched) return step(t.fetched, t.fetchedHow, ['branch:main'])
  return step(t.start, t.startHow, ['zone:commits'])
}

export const l11: Level = {
  id: 11,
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
    const state = build(shell, siteFiles(), ROOT, rookieDone, Object.values(TEAM_URLS))
    // Mia commits from her own computer, after your last download.
    const tree = treeOf(state.git, state.git.servers.get(KEY)!.get('main'))
    const git = teammatePush(state.git, TEAM_URLS.github, 'main', HOLIDAY, {
      'index.html': `${tree.get('index.html')}<p>Holiday hours: closed 25 December</p>\n`,
      'style.css': `${tree.get('style.css')}.holiday { color: saddlebrown; }\n`,
    })
    const tested = execute({ ...state, shell: 'gitbash', git }, `echo "${RED}" >> style.css`, gitCommands).state
    return { ...tested, shell, previousCwd: undefined }
  },
  goals: [
    { text: text.goals[0], check: hasHours },
    { text: text.goals[1], check: gone },
  ],
  step: (state, last) => inProject(state, look(state, last)),
  chips: () => ['git status', 'git fetch', 'git log --oneline origin/main', 'git diff main origin/main', 'git diff', 'git restore ', 'git pull'],
  realWorld: () => text.realWorld,
}
