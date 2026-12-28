// Level 3: put the bakery project under git with a first commit, in the right folder.
import { strings } from '../strings'
import { build, fileAt, headTree, HOME, isDir, repoAt, stepToward, where } from './setup'
import { cdTo, done, lost } from './step'
import { SITE, SITE_FILES, siteFiles } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l3
const ROOT = SITE
const PARENTS = [HOME, `${HOME}/projects`]

export const l3: Level = {
  id: 3,
  set: 'rookie',
  chapter: 1,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  words: text.words,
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
  step: (state) => {
    const t = text.step
    if (l3.goals.every((goal) => goal.check(state))) return done(t.done)
    const tree = headTree(state, ROOT)
    const intact = Object.entries(SITE_FILES).every(([name, content]) => tree.get(name) === content || fileAt(state, `${ROOT}/${name}`) === content)
    if (!isDir(state, ROOT) || !intact) return lost(t.filesGone)

    // Repositories where none belongs: above the project, or inside it.
    const wrong = [...PARENTS, `${ROOT}/notes`].filter((folder) => repoAt(state, folder))
    const repo = repoAt(state, ROOT)
    const removeGit = state.shell === 'powershell' ? 'rm -Recurse -Force .git' : 'rm -rf .git'
    const commands = wrong.flatMap((folder) => [cdTo(folder), removeGit])
    if (wrong.length || state.cwd !== ROOT) commands.push(cdTo(ROOT))
    if (!repo) commands.push('git init')
    const unsaved = !l3.goals[1].check(state)
    if (unsaved) commands.push('git add .', 'git commit -m "First version"')
    const step = (say: string, how: string, focus: (string | undefined)[]): Step => ({ say, how, then: t.then, commands, focus: focus.filter((each) => each !== undefined) })

    if (wrong.length) {
      const folder = where({ ...state, cwd: wrong[0] })
      return step(PARENTS.includes(wrong[0]) ? t.tooHigh(folder) : t.nested(folder), t.wrongRepoHow(removeGit), [wrong[0]])
    }
    if (state.cwd !== ROOT) return step(t.away(where(state)), t.awayHow, [stepToward(state, ROOT)])
    if (!repo) return step(t.noRepo, t.noRepoHow, [ROOT])
    if (!repo.index.size) return step(t.empty, t.emptyHow, ['zone:working', 'zone:staging'])
    if (tree.size) return step(t.partly, t.emptyHow, ['zone:working', 'zone:staging'])
    return step(t.staged, t.stagedHow, ['zone:staging', 'zone:commits'])
  },
  chips: () => ['pwd', 'ls', 'cd ', 'git init', 'git status', 'git add ', 'git commit -m ""'],
  realWorld: () => text.realWorld,
}
