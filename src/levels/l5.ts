// Level 5: the AI assistant drafted a pricing page. Commit it on a new branch and leave main alone.
import { findRepo, treeOf } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, fileAt, repoAt, subjects } from './setup'
import { done, inProject, lost } from './step'
import { FIRST, history, MENU, SITE, siteFiles } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l5
const ROOT = SITE
export const PRICING = '<h1>Pricing</h1>\n<p>Bread box: 12 a week.</p>\n'
const MAIN = [MENU, FIRST].join('\n')

const onBranch = (state: ShellState) => {
  const head = findRepo(state.fs, ROOT)?.repo.head
  return head && 'branch' in head ? head.branch : undefined
}

function sideBranch(state: ShellState): Step {
  const t = text.step
  const [saved, kept] = l5.goals.map((goal) => goal.check(state))
  const repo = repoAt(state, ROOT)
  if (!repo) return lost(t.repoGone)
  if (!kept) return lost(t.broken)
  if (saved) return done(t.done)
  const staged = repo.index.get('pricing.html') === PRICING
  if (!staged && fileAt(state, `${ROOT}/pricing.html`) !== PRICING) return lost(t.draftGone)

  const branch = onBranch(state)
  const away = !branch || branch === 'main'
  const other = [...repo.branches.keys()].find((name) => name !== 'main')
  const commands = [
    ...(away ? [other ? `git switch ${other}` : 'git switch -c pricing'] : []),
    ...(staged ? [] : ['git add pricing.html']),
    'git commit -m "Add pricing page"',
  ]
  const step = (say: string, how: string, focus: string[]): Step => ({ say, how, then: t.then, commands, focus })
  if (away && other) return step(t.haveBranch(other), t.switchHow, [`branch:${other}`])
  if (away) return step(t.onMain, t.onMainHow, ['branch:main'])
  if (staged) return step(t.staged(branch), t.stagedHow, ['zone:staging', 'zone:commits'])
  return step(t.onBranch(branch), t.onBranchHow, ['zone:working', 'zone:staging'])
}

export const l5: Level = {
  id: 5,
  set: 'rookie',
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
  step: (state) => inProject(state, sideBranch(state)),
  chips: () => ['git status', 'git branch', 'git switch -c ', 'git add ', 'git commit -m ""', 'git log --oneline --all'],
  realWorld: () => text.realWorld,
}
