// Level 4: the menu link and styles are done, menu.js is not. Commit only the finished two.
import { headId } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, fileAt, headTree, repoAt, subjects } from './setup'
import { done, inProject, lost } from './step'
import { history, MENU_WORK, SITE, SITE_FILES, siteFiles } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l4
const ROOT = SITE

type Worked = keyof typeof MENU_WORK
const finished = (name: Worked) => `${SITE_FILES[name]}${MENU_WORK[name]}\n`

/** At least one commit made after the starting one. */
const committedSince = (state: ShellState) => {
  const repo = repoAt(state, ROOT)
  return !!repo && subjects(state, headId(repo)).length > 1
}

const FINISHED = ['index.html', 'style.css'] as const

function commitTwo(state: ShellState): Step {
  const t = text.step
  if (l4.goals.every((goal) => goal.check(state))) return done(t.done)
  const repo = repoAt(state, ROOT)
  if (!repo) return lost(t.repoGone)
  if (fileAt(state, `${ROOT}/menu.js`) !== finished('menu.js')) return lost(t.lost)
  const head = headTree(state, ROOT)
  if (head.get('menu.js') !== SITE_FILES['menu.js']) return lost(t.menuCommitted)
  const waiting = FINISHED.filter((name) => head.get(name) !== finished(name))
  const unstaged = waiting.filter((name) => repo.index.get(name) !== finished(name))
  if (unstaged.some((name) => fileAt(state, `${ROOT}/${name}`) !== finished(name))) return lost(t.finishedLost)

  const menuStaged = repo.index.get('menu.js') !== head.get('menu.js')
  const commands = [
    ...(menuStaged ? ['git restore --staged menu.js'] : []),
    ...(unstaged.length ? [`git add ${unstaged.join(' ')}`] : []),
    'git commit -m "Add menu link and styles"',
  ]
  const step = (say: string, how: string, focus: string[]): Step => ({ say, how, then: t.then, commands, focus })
  if (menuStaged) return step(t.menuStaged, t.menuStagedHow, ['zone:staging', 'zone:working'])
  if (!unstaged.length) return step(t.ready, t.readyHow, ['zone:staging', 'zone:commits'])
  if (waiting.length === 1) return step(t.oneWaiting(waiting[0]), t.lookHow, ['zone:working', 'zone:staging'])
  if (unstaged.length === 1) return step(t.oneToStage(unstaged[0]), t.lookHow, ['zone:working', 'zone:staging'])
  return step(t.look, t.lookHow, ['zone:working'])
}

export const l4: Level = {
  id: 4,
  set: 'rookie',
  chapter: 1,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  pills: onePerGoal(text.pills),
  debrief: text.debrief,
  concept: 'staging',
  start: (shell) =>
    build(shell, siteFiles(), ROOT, [
      ...history.first,
      ...Object.entries(MENU_WORK).map(([name, line]) => `echo '${line}' >> ${name}`),
    ]),
  goals: [
    {
      text: text.goals[0],
      check: (state) => {
        const tree = headTree(state, ROOT)
        return committedSince(state) && tree.get('index.html') === finished('index.html') && tree.get('style.css') === finished('style.css')
      },
    },
    {
      text: text.goals[1],
      check: (state) =>
        committedSince(state) && headTree(state, ROOT).get('menu.js') === SITE_FILES['menu.js'] && fileAt(state, `${ROOT}/menu.js`) === finished('menu.js'),
    },
  ],
  step: (state) => inProject(state, commitTwo(state)),
  chips: () => ['git status', 'git diff', 'git add ', 'git diff --staged', 'git restore --staged ', 'git commit -m ""'],
  realWorld: () => text.realWorld,
}
