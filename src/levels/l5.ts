// Level 5: the AI assistant drafted a pricing page. Commit it on a new branch and leave main alone.
import { findRepo, treeOf } from '../engine/git/model'
import { strings } from '../strings'
import { build, repoAt, subjects } from './setup'
import { FIRST, history, MENU, SITE, siteFiles } from './story'
import { onePerGoal, type Level } from './types'

const text = strings.levels.l5
const ROOT = SITE
export const PRICING = '<h1>Pricing</h1>\n<p>Bread box: 12 a week.</p>\n'
const MAIN = [MENU, FIRST].join('\n')

const onBranch = (state: Parameters<NonNullable<Level['nudge']>>[0]) => {
  const head = findRepo(state.fs, ROOT)?.repo.head
  return head && 'branch' in head ? head.branch : undefined
}

export const l5: Level = {
  id: 5,
  chapter: 2,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  pills: onePerGoal(text.pills),
  debrief: text.debrief,
  concept: 'branch',
  start: (shell) =>
    build(shell, siteFiles(), ROOT, [
      ...history.first,
      ...history.menu,
      // The assistant's draft: a new, untracked file.
      'echo "<h1>Pricing</h1>" > pricing.html',
      'echo "<p>Bread box: 12 a week.</p>" >> pricing.html',
    ]),
  goals: [
    {
      text: text.goals[0],
      check: (state) => {
        const repo = repoAt(state, ROOT)
        if (!repo) return false
        return [...repo.branches].some(([name, id]) => name !== 'main' && treeOf(state.git, id).get('pricing.html') === PRICING)
      },
    },
    {
      text: text.goals[1],
      keep: true,
      check: (state) => {
        const main = repoAt(state, ROOT)?.branches.get('main')
        return !!main && subjects(state, main).join('\n') === MAIN
      },
    },
  ],
  hints: () => [
    { text: text.hints[0], commands: ['git status', 'git branch'] },
    { text: text.hints[1], commands: ['git switch -c pricing'] },
    { text: text.hints[2], commands: ['git switch -c pricing', 'git add pricing.html', 'git commit -m "Add pricing page"'] },
  ],
  nudge: (state) => {
    const [saved, kept] = l5.goals.map((goal) => goal.check(state))
    if (!kept) return text.nudges.broken
    if (saved) return text.nudges.done
    const branch = onBranch(state)
    return branch === 'main' || !branch ? text.nudges.onMain : text.nudges.onBranch(branch)
  },
  focus: (state) => (onBranch(state) === 'main' ? 'branch:main' : 'zone:working'),
  chips: () => ['git status', 'git branch', 'git switch -c ', 'git add ', 'git commit -m ""', 'git log --oneline --all'],
  realWorld: () => text.realWorld,
}
