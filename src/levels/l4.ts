// Level 4: commit two of three changed files.
import { headId } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, fileAt, headTree, HOME, repoAt, subjects } from './setup'
import type { Level } from './types'

const text = strings.levels.l4
const ROOT = `${HOME}/shop`

const BEFORE = { 'index.html': '<h1>Shop</h1>\n', 'style.css': 'body { margin: 0; }\n', 'cart.js': 'const items = []\n' }
const ADDED = {
  'index.html': '<a href="/cart">Cart</a>',
  'style.css': '.cart { color: teal; }',
  'cart.js': '// WIP: the total is wrong, do not commit yet',
}
export const AFTER = Object.fromEntries(Object.entries(BEFORE).map(([name, content]) => [name, `${content}${ADDED[name as keyof typeof ADDED]}\n`]))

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
  welcome: text.welcome,
  debrief: text.debrief,
  start: (shell) =>
    build(
      shell,
      Object.fromEntries(Object.entries(BEFORE).map(([name, content]) => [`shop/${name}`, content])),
      ROOT,
      [
        'git init',
        'git add .',
        'git commit -m "Initial shop"',
        ...Object.entries(ADDED).map(([name, line]) => `echo '${line}' >> ${name}`),
      ],
    ),
  goals: [
    {
      text: text.goals[0],
      check: (state) => {
        const tree = headTree(state, ROOT)
        return committedSince(state) && tree.get('index.html') === AFTER['index.html'] && tree.get('style.css') === AFTER['style.css']
      },
    },
    {
      text: text.goals[1],
      check: (state) =>
        committedSince(state) && headTree(state, ROOT).get('cart.js') === BEFORE['cart.js'] && fileAt(state, `${ROOT}/cart.js`) === AFTER['cart.js'],
    },
  ],
  hints: () => [
    { text: text.hints[0], commands: ['git status', 'git diff'] },
    { text: text.hints[1], commands: ['git add index.html', 'git diff --staged'] },
    { text: text.hints[2], commands: ['git add index.html style.css', 'git commit -m "Add cart link and style"'] },
  ],
  chips: () => ['git status', 'git diff', 'git add ', 'git diff --staged', 'git restore --staged ', 'git commit -m ""'],
  focus: () => 'zone:staging',
  realWorld: () => text.realWorld,
}
