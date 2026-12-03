// Level 5: commit new work on a branch and leave main alone.
import { strings } from '../strings'
import { build, HOME, repoAt, subjects } from './setup'
import { treeOf } from '../engine/git/model'
import type { Level } from './types'

const text = strings.levels.l5
const ROOT = `${HOME}/studio`
export const PRICING = '<h1>Pricing</h1>\n<p>Free for students.</p>\n'

export const l5: Level = {
  id: 5,
  chapter: 2,
  title: text.title,
  report: text.report,
  welcome: text.welcome,
  debrief: text.debrief,
  start: (shell) =>
    build(shell, { 'studio/index.html': '<h1>Studio</h1>\n' }, ROOT, [
      'git init',
      'git add .',
      'git commit -m "Home page"',
      // The assistant's draft: a new, untracked file.
      'echo "<h1>Pricing</h1>" > pricing.html',
      'echo "<p>Free for students.</p>" >> pricing.html',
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
        const repo = repoAt(state, ROOT)
        const main = repo?.branches.get('main')
        return !!main && subjects(state, main).join('\n') === 'Home page'
      },
    },
  ],
  hints: () => [
    { text: text.hints[0], commands: ['git status', 'git branch'] },
    { text: text.hints[1], commands: ['git switch -c pricing-page'] },
    { text: text.hints[2], commands: ['git switch -c pricing-page', 'git add pricing.html', 'git commit -m "Add pricing page"'] },
  ],
  chips: () => ['git status', 'git branch', 'git switch -c ', 'git add ', 'git commit -m ""', 'git log --oneline --all'],
  focus: () => 'branch:main',
  realWorld: () => text.realWorld,
}
