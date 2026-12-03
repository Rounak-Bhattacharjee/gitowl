// Level 3: first repository and first commit, in the right folder.
import { strings } from '../strings'
import { build, headTree, HOME, repoAt, stepToward } from './setup'
import type { Level } from './types'

const text = strings.levels.l3
const ROOT = `${HOME}/portfolio`

export const FILES = {
  'index.html': '<h1>Hi, I design things</h1>\n',
  'about.html': '<p>Designer moving into product.</p>\n',
  'style.css': 'body { font-family: sans-serif; }\n',
}

export const l3: Level = {
  id: 3,
  chapter: 1,
  title: text.title,
  report: text.report,
  welcome: text.welcome,
  debrief: text.debrief,
  // Starts in the home folder, next to other files, so git init in the wrong place is possible.
  start: (shell) =>
    build(
      shell,
      {
        ...Object.fromEntries(Object.entries(FILES).map(([name, content]) => [`portfolio/${name}`, content])),
        'Downloads/invoice.pdf': 'not a real pdf\n',
        Desktop: null,
      },
      HOME,
    ),
  goals: [
    { text: text.goals[0], check: (state) => !!repoAt(state, ROOT) && !repoAt(state, HOME) },
    {
      text: text.goals[1],
      check: (state) => {
        const tree = headTree(state, ROOT)
        return Object.entries(FILES).every(([name, content]) => tree.get(name) === content)
      },
    },
  ],
  hints: () => [
    { text: text.hints[0], commands: ['cd portfolio', 'pwd'] },
    { text: text.hints[1], commands: ['git init', 'git status'] },
    { text: text.hints[2], commands: ['cd portfolio', 'git init', 'git add .', 'git commit -m "First version of the portfolio"'] },
  ],
  chips: () => ['pwd', 'cd ', 'git init', 'git status', 'git add .', 'git commit -m ""'],
  focus: (state) => {
    if (state.cwd !== ROOT) return stepToward(state, ROOT)
    return repoAt(state, ROOT) ? 'zone:staging' : ROOT
  },
  realWorld: () => text.realWorld,
}
