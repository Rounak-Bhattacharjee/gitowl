// Level 2: make, write, read, move and delete files.
import { strings } from '../strings'
import { build, fileAt, HOME, isDir, stepToward } from './setup'
import type { Level } from './types'

const text = strings.levels.l2
const ROOT = `${HOME}/launch`

export const IDEAS = 'Hero photo of the team\nCountdown to the sale\n'
export const CURRENT_BRIEF = 'Brief v2: spring sale page.\nLive on Friday. Questions to Sam.\n'

const blank = (content: string | undefined) => content !== undefined && content.trim() === ''

export const l2: Level = {
  id: 2,
  chapter: 0,
  title: text.title,
  report: text.report,
  welcome: text.welcome,
  debrief: text.debrief,
  start: (shell) =>
    build(
      shell,
      {
        'launch/index.html': '<h1>Spring sale</h1>\n',
        'launch/ideas.txt': IDEAS,
        // The names alone do not say which brief is out of date: cat does.
        'launch/brief.md': 'Old brief, replaced by brief-v2.md. Safe to delete.\n',
        'launch/brief-v2.md': CURRENT_BRIEF,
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
        commands: ['mkdir notes', 'echo "Notes for the spring sale page" > notes/README.md', blankFile, 'mv ideas.txt notes', 'rm brief.md'],
      },
    ]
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
