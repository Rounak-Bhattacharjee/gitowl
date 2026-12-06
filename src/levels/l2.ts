// Level 2: tidy the bakery project before Mia's review. mkdir, touch, echo, cat, mv, rm.
import { strings } from '../strings'
import { build, fileAt, isDir, stepToward, where } from './setup'
import { CURRENT_BRIEF, IDEAS, IN_SITE, SITE, SITE_FILES } from './story'
import type { Level } from './types'

const text = strings.levels.l2
const ROOT = SITE

const blank = (content: string | undefined) => content !== undefined && content.trim() === ''

export const l2: Level = {
  id: 2,
  chapter: 0,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  learn: text.learn,
  pills: [
    { label: text.pills[0], goals: [0, 1, 2] },
    { label: text.pills[1], goals: [3] },
    { label: text.pills[2], goals: [4] },
  ],
  debrief: text.debrief,
  start: (shell) =>
    build(
      shell,
      {
        [`${IN_SITE}/index.html`]: SITE_FILES['index.html'],
        [`${IN_SITE}/style.css`]: SITE_FILES['style.css'],
        [`${IN_SITE}/menu.js`]: SITE_FILES['menu.js'],
        [`${IN_SITE}/ideas.txt`]: IDEAS,
        // The names alone do not say which brief is out of date: cat does.
        [`${IN_SITE}/brief.md`]: 'Old brief, replaced by brief-v2.md. Safe to delete.\n',
        [`${IN_SITE}/brief-v2.md`]: CURRENT_BRIEF,
      },
      ROOT,
    ),
  goals: [
    { text: text.goals[0], check: (state) => isDir(state, `${ROOT}/notes`) },
    { text: text.goals[1], check: (state) => !!fileAt(state, `${ROOT}/notes/README.md`)?.trim() },
    { text: text.goals[2], check: (state) => blank(fileAt(state, `${ROOT}/notes/todo.md`)) },
    {
      text: text.goals[3],
      check: (state) => fileAt(state, `${ROOT}/notes/ideas.txt`) === IDEAS && !state.fs.has(`${ROOT}/ideas.txt`),
    },
    {
      text: text.goals[4],
      check: (state) => fileAt(state, `${ROOT}/brief-v2.md`) === CURRENT_BRIEF && !state.fs.has(`${ROOT}/brief.md`),
    },
  ],
  hints: (shell) => {
    const powershell = shell === 'powershell'
    const words = powershell ? text.powershellHints : text.hints
    const blankFile = powershell ? 'New-Item notes/todo.md' : 'touch notes/todo.md'
    return [
      { text: words[0], commands: ['cat brief.md', 'cat brief-v2.md'] },
      { text: words[1], commands: ['mkdir notes', blankFile] },
      {
        text: words[2],
        commands: ['rm brief.md', 'mkdir notes', 'echo "Notes for the Juniper Bakery site" > notes/README.md', blankFile, 'mv ideas.txt notes'],
      },
    ]
  },
  nudge: (state) => {
    if (!state.cwd.startsWith(ROOT)) return text.nudges.away(where(state))
    const next = l2.goals.findIndex((goal) => !goal.check(state))
    return next < 0 ? text.nudges.done : text.nudges.next[next]
  },
  chips: (shell) => ['ls', 'cat ', 'mkdir ', shell === 'powershell' ? 'New-Item ' : 'touch ', 'echo "" > ', 'mv ', 'rm '],
  focus: (state) => {
    if (!state.cwd.startsWith(ROOT)) return stepToward(state, ROOT)
    // Light the place the first unfinished goal is about.
    const places = [ROOT, `${ROOT}/notes`, `${ROOT}/notes`, `${ROOT}/ideas.txt`, `${ROOT}/brief.md`]
    return places[l2.goals.findIndex((goal) => !goal.check(state))]
  },
  realWorld: (shell) => (shell === 'powershell' ? text.powershellRealWorld : text.realWorld),
}
