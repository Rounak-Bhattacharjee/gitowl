// Level 4: the menu link and styles are done, menu.js is not. Commit only the finished two.
import { findRepo, headId } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, fileAt, headTree, repoAt, subjects } from './setup'
import { history, MENU_WORK, SITE, SITE_FILES, siteFiles } from './story'
import { onePerGoal, type Level } from './types'

const text = strings.levels.l4
const ROOT = SITE

type Worked = keyof typeof MENU_WORK
const done = (name: Worked) => `${SITE_FILES[name]}${MENU_WORK[name]}\n`

/** At least one commit made after the starting one. */
const committedSince = (state: ShellState) => {
  const repo = repoAt(state, ROOT)
  return !!repo && subjects(state, headId(repo)).length > 1
}

export const l4: Level = {
  id: 4,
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
        return committedSince(state) && tree.get('index.html') === done('index.html') && tree.get('style.css') === done('style.css')
      },
    },
    {
      text: text.goals[1],
      check: (state) =>
        committedSince(state) && headTree(state, ROOT).get('menu.js') === SITE_FILES['menu.js'] && fileAt(state, `${ROOT}/menu.js`) === done('menu.js'),
    },
  ],
  hints: () => [
    { text: text.hints[0], commands: ['git status', 'git diff'] },
    { text: text.hints[1], commands: ['git add index.html', 'git diff --staged'] },
    { text: text.hints[2], commands: ['git add index.html style.css', 'git commit -m "Add menu link and styles"'] },
  ],
  nudge: (state) => {
    if (l4.goals.every((goal) => goal.check(state))) return text.nudges.done
    if (fileAt(state, `${ROOT}/menu.js`) !== done('menu.js')) return text.nudges.lost
    if (committedSince(state)) return text.nudges.wrongCommit
    const index = findRepo(state.fs, ROOT)?.repo.index
    const staged = (name: Worked) => index?.get(name) === done(name)
    if (staged('menu.js')) return text.nudges.menuStaged
    if (staged('index.html') && staged('style.css')) return text.nudges.ready
    return text.nudges.look
  },
  focus: (state) => (findRepo(state.fs, ROOT)?.repo.index.get('menu.js') === done('menu.js') ? 'zone:staging' : 'zone:working'),
  chips: () => ['git status', 'git diff', 'git add ', 'git diff --staged', 'git restore --staged ', 'git commit -m ""'],
  realWorld: () => text.realWorld,
}
