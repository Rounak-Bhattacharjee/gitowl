// Level 6: move two commits made on main by mistake to a new branch.
import { strings } from '../strings'
import { build, HOME, isClean, repoAt, subjects } from './setup'
import type { Level } from './types'

const text = strings.levels.l6
const ROOT = `${HOME}/signup`
const WORK = ['Add signup form', 'Add signup styles']

export const l6: Level = {
  id: 6,
  chapter: 2,
  title: text.title,
  report: text.report,
  welcome: text.welcome,
  debrief: text.debrief,
  start: (shell) =>
    build(
      shell,
      { 'signup/index.html': '<h1>Hi</h1>\n', 'signup/style.css': 'body {}\n', 'signup/notes.md': 'todo\n' },
      ROOT,
      [
        'git init',
        'git add .',
        'git commit -m "Initial page"',
        'echo "form {}" >> style.css',
        'git commit -am "Add signup styles"',
        'echo "<form></form>" >> index.html',
        'git commit -am "Add signup form"',
      ],
    ),
  goals: [
    {
      text: text.goals[0],
      check: (state) => {
        const repo = repoAt(state, ROOT)
        if (!repo) return false
        return [...repo.branches].some(([name, id]) => name !== 'main' && WORK.every((work) => subjects(state, id).includes(work)))
      },
    },
    {
      text: text.goals[1],
      check: (state) => {
        const main = repoAt(state, ROOT)?.branches.get('main')
        return !!main && subjects(state, main).join('\n') === 'Initial page' && isClean(state, ROOT)
      },
    },
  ],
  hints: () => [
    { text: text.hints[0], commands: ['git log --oneline', 'git status'] },
    { text: text.hints[1], commands: ['git branch'] },
    { text: text.hints[2], commands: ['git branch signup', 'git reset --hard HEAD~2'] },
  ],
  chips: () => ['git log --oneline', 'git status', 'git branch ', 'git reset --hard HEAD~2', 'git switch ', 'git log --oneline --all'],
  focus: () => 'branch:main',
  realWorld: () => text.realWorld,
}
