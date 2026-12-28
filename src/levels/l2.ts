// Level 2: tidy the bakery project before Mia's review. mkdir, touch, echo, cat, mv, rm.
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, fileAt, isDir, showPath } from './setup'
import { done, inProject, lost } from './step'
import { CURRENT_BRIEF, IDEAS, IN_SITE, SITE, SITE_FILES } from './story'
import type { Level, Step } from './types'

const text = strings.levels.l2
const ROOT = SITE

const blank = (content: string | undefined) => content !== undefined && content.trim() === ''

/** Which goal a command was about, so the hint follows what the player is trying. File names say more than command names. */
const ABOUT: readonly [RegExp, number][] = [
  [/ideas/i, 3],
  [/brief/i, 4],
  [/readme/i, 1],
  [/todo/i, 2],
  [/^\s*mv\b/, 3],
  [/^\s*rm\b/, 4],
  [/^\s*echo\b/i, 1],
  [/^\s*(touch|ni|new-item)\b/i, 2],
  [/^\s*mkdir\b/, 0],
]

const filesWith = (state: ShellState, content: string) =>
  [...state.fs].filter(([, entry]) => entry.kind === 'file' && entry.content === content).map(([path]) => path)

/** The hints for L2: what is wrong or next, and every command still needed, in an order that works. */
function tidy(state: ShellState, last = ''): Step {
  const unmet = l2.goals.flatMap((goal, at) => (goal.check(state) ? [] : [at]))
  if (!unmet.length) return done(text.step.done)
  if (!isDir(state, ROOT)) return lost(text.step.projectGone)

  const t = text.step
  const powershell = state.shell === 'powershell'
  const make = powershell ? 'New-Item' : 'touch'
  const notes = `${ROOT}/notes`
  const [readme, todo, ideas, brief, current] = [`${notes}/README.md`, `${notes}/todo.md`, `${ROOT}/ideas.txt`, `${ROOT}/brief.md`, `${ROOT}/brief-v2.md`]
  const moved = `${notes}/ideas.txt`
  const inside = (path: string) => (path.startsWith(`${ROOT}/`) ? path.slice(ROOT.length + 1) : showPath('gitbash', path))

  const commands: string[] = []
  // A real problem comes before the next goal, whatever the player was trying.
  let problem: Step | undefined
  const trouble = (say: string, how: string, focus: string[]) => (problem ??= { say, how, then: t.then, focus })
  const gone = new Set<string>()

  if (fileAt(state, current) !== CURRENT_BRIEF) {
    const at = filesWith(state, CURRENT_BRIEF).find((path) => path.startsWith(`${ROOT}/`))
    if (!at) return lost(t.briefGone)
    commands.push(`mv ${inside(at)} brief-v2.md`)
    gone.add(at)
    trouble(t.briefMoved(inside(at)), t.renameHow, [at])
  }

  // Where the ideas are now: in place, still loose, or somewhere they were moved to.
  let ideasAt: string | undefined
  if (fileAt(state, moved) !== IDEAS) {
    const places = filesWith(state, IDEAS)
    ideasAt = places.includes(ideas) ? ideas : places[0]
    if (!ideasAt) return lost(t.ideasGone)
  }

  // "mv ideas.txt notes" before the folder exists renames the file to notes.
  const notesFile = state.fs.get(notes)?.kind === 'file' && !gone.has(notes)
  if (notesFile && ideasAt === notes) {
    commands.push('mv notes ideas.txt')
    ideasAt = ideas
    trouble(t.notesIsIdeas, t.renameHow, [notes])
  } else if (notesFile) {
    commands.push('rm notes')
    trouble(t.notesIsFile, t.notesIsFileHow, [notes])
  }

  if (!isDir(state, notes)) commands.push('mkdir notes')
  if (!fileAt(state, readme)?.trim()) {
    if (isDir(state, readme)) commands.push('rm -r notes/README.md')
    commands.push('echo "Notes for the Juniper Bakery site" > notes/README.md')
  }
  if (!blank(fileAt(state, todo))) {
    if (isDir(state, todo)) commands.push('rm -r notes/todo.md')
    commands.push(fileAt(state, todo) === undefined ? `${make} notes/todo.md` : 'echo "" > notes/todo.md')
  }
  if (ideasAt) commands.push(`mv ${inside(ideasAt)} notes/ideas.txt`)
  // A second copy left in the project keeps the goal open.
  else if (state.fs.has(ideas)) commands.push('rm ideas.txt')
  if (state.fs.has(brief) && !gone.has(brief)) commands.push(isDir(state, brief) ? 'rm -r brief.md' : 'rm brief.md')

  if (problem) return { ...problem, commands }

  const tried = ABOUT.find(([pattern]) => pattern.test(last))?.[1]
  const goal = tried !== undefined && unmet.includes(tried) ? tried : unmet[0]
  const hasNotes = isDir(state, notes)
  const step = (say: string, how: string, focus: string[]): Step => ({ say, how, then: t.then, commands, focus })

  if (goal === 4) return step(t.brief, t.briefHow, [brief, current])
  if (!hasNotes) {
    if (goal === 3) return step(t.ideasNeedNotes, t.folderHow, [ROOT, ideasAt ?? ideas])
    return step(t.folder, t.folderHow, [ROOT])
  }
  if (goal === 1) return step(t.readme, t.readmeHow, [readme])
  if (goal === 2) {
    const written = fileAt(state, todo) !== undefined
    return step(written ? t.todoWritten : t.todo, written ? t.todoWrittenHow : t.todoHow(make), [todo])
  }
  if (!ideasAt) return step(t.ideasTwice, t.ideasTwiceHow, [ideas, moved])
  if (ideasAt !== ideas) return step(t.ideasElsewhere(inside(ideasAt)), t.moveHow, [ideasAt, notes])
  return step(state.cwd === notes ? t.ideasFromNotes : t.ideas, state.cwd === notes ? t.ideasFromNotesHow : t.moveHow, [ideas, notes])
}

export const l2: Level = {
  id: 2,
  set: 'rookie',
  chapter: 0,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  learn: text.learn,
  shellNotes: {
    powershell: {
      lesson: {
        ...text.lesson,
        after: (_, command) => /^\s*touch(\s|$)/i.test(command),
        // New-Item takes one name at a time, so each file gets its own line.
        right: (typed) => {
          const names = typed.trim().split(/\s+/).slice(1)
          return (names.length ? names : ['notes/todo.md']).map((name) => `New-Item ${name}`)
        },
        example: 'touch notes/todo.md',
        used: (command) => /^\s*(new-item|ni)\b/i.test(command),
      },
    },
  },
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
  step: (state, last) => inProject(state, tidy(state, last)),
  chips: (shell) => ['ls', 'cat ', 'mkdir ', shell === 'powershell' ? 'New-Item ' : 'touch ', 'echo "" > ', 'mv ', 'rm '],
  realWorld: (shell) => (shell === 'powershell' ? text.powershellRealWorld : text.realWorld),
}
