// Level 3: put the bakery project under git with a first commit, in the right folder.
import { findRepo } from '../engine/git/model'
import { strings } from '../strings'
import { build, headTree, HOME, repoAt, stepToward, where } from './setup'
import { SITE, SITE_FILES, siteFiles } from './story'
import { onePerGoal, type Level } from './types'

const text = strings.levels.l3
const ROOT = SITE
const PARENTS = [HOME, `${HOME}/projects`]

export const l3: Level = {
  id: 3,
  chapter: 1,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  pills: onePerGoal(text.pills),
  debrief: text.debrief,
  concept: 'git',
  // Starts in the home folder, next to other files, so git init in the wrong place is possible.
  start: (shell) =>
    build(shell, { ...siteFiles(), 'projects/old-portfolio/index.html': '<h1>2025</h1>\n', 'Downloads/invoice.pdf': 'not a real pdf\n', Desktop: null }, HOME),
  goals: [
    { text: text.goals[0], check: (state) => !!repoAt(state, ROOT) && PARENTS.every((folder) => !repoAt(state, folder)) },
    {
      text: text.goals[1],
      check: (state) => {
        const tree = headTree(state, ROOT)
        return Object.entries(SITE_FILES).every(([name, content]) => tree.get(name) === content)
      },
    },
  ],
  hints: () => [
    { text: text.hints[0], commands: ['cd projects/juniper-bakery', 'pwd'] },
    { text: text.hints[1], commands: ['git init', 'git status'] },
    { text: text.hints[2], commands: ['cd ~/projects/juniper-bakery', 'git init', 'git add .', 'git commit -m "First version"'] },
  ],
  nudge: (state) => {
    if (l3.goals.every((goal) => goal.check(state))) return text.nudges.done
    const wrong = PARENTS.find((folder) => repoAt(state, folder))
    if (wrong) return text.nudges.tooHigh(where({ ...state, cwd: wrong }))
    if (state.cwd !== ROOT) return text.nudges.away(where(state))
    const repo = findRepo(state.fs, state.cwd)?.repo
    if (!repo) return text.nudges.noRepo
    if (!repo.index.size) return text.nudges.empty
    return headTree(state, ROOT).size ? text.nudges.partly : text.nudges.staged
  },
  focus: (state) => {
    if (state.cwd !== ROOT) return stepToward(state, ROOT)
    return repoAt(state, ROOT) ? 'zone:staging' : ROOT
  },
  chips: () => ['pwd', 'ls', 'cd ', 'git init', 'git status', 'git add ', 'git commit -m ""'],
  realWorld: () => text.realWorld,
}
