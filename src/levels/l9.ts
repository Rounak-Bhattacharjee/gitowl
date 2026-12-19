// Pro level 1: keep the secret key in .env out of git, then commit the new order code.
import { isUtf16, unreadable } from '../engine/encoding'
import { ignorer } from '../engine/git/ignore'
import { ancestors, headId, treeOf, type Tree } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, fileAt, headTree, repoAt } from './setup'
import { done, inProject, lost } from './step'
import { rookieDone, SITE, siteFiles, TEAM_URLS } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l9
const ROOT = SITE
const KEY = 'demo-not-a-real-key'

const isEnv = (path: string) => path === '.env' || path.endsWith('/.env')
/** The file in this tree that would share the key, if any. */
const leakIn = (tree: Tree) => [...tree].find(([path, content]) => isEnv(path) || content.includes(KEY))?.[0]
const leaks = (state: ShellState, id: string | undefined) => [...ancestors(state.git, id)].some((each) => leakIn(treeOf(state.git, each)) !== undefined)

const onServer = (state: ShellState) => [...state.git.servers.values()].some((server) => [...server.values()].some((id) => leaks(state, id)))

function keptOut(state: ShellState) {
  const repo = repoAt(state, ROOT)
  if (!repo || leakIn(repo.index) !== undefined || onServer(state)) return false
  return ![headId(repo), ...repo.branches.values(), ...repo.tracking.values()].some((id) => leaks(state, id))
}

function ignored(state: ShellState) {
  const repo = repoAt(state, ROOT)
  const list = fileAt(state, `${ROOT}/.gitignore`)
  if (!repo || list === undefined || repo.index.has('.env') || !fileAt(state, `${ROOT}/.env`)?.includes(KEY)) return false
  return ignorer(new Map([['.gitignore', list]]))('.env')
}

function committed(state: ShellState) {
  const tree = headTree(state, ROOT)
  return tree.has('orders.js') && tree.has('.gitignore') && ignorer(tree)('.env')
}

function keep(state: ShellState): Step {
  const t = text.step
  if (l9.goals.every((goal) => goal.check(state))) return done(t.done)
  const repo = repoAt(state, ROOT)
  if (!repo) return lost(t.repoGone)
  if (onServer(state)) return lost(t.pushed)
  if (!fileAt(state, `${ROOT}/.env`)?.includes(KEY)) return lost(t.keyGone)
  if (fileAt(state, `${ROOT}/orders.js`) === undefined && !headTree(state, ROOT).has('orders.js')) return lost(t.filesGone)

  const powershell = state.shell === 'powershell'
  const write = powershell ? 'Add-Content .gitignore ".env"' : 'echo ".env" >> .gitignore'
  const list = fileAt(state, `${ROOT}/.gitignore`)
  const skips = ignorer(new Map(list === undefined ? [] : [['.gitignore', list]]))
  const tooMuch = skips('orders.js') && !repo.index.has('orders.js')
  // What .gitignore needs before anything is staged.
  const fix = tooMuch
    ? powershell ? ['rm .gitignore', write] : ['echo ".env" > .gitignore']
    : skips('.env') ? []
    : list !== undefined && isUtf16(list) ? ['rm .gitignore', write]
    : [write]
  const save = [...fix, 'git add .', 'git commit -m "Add online orders"']
  const step = (say: string, how: string, commands: string[], focus: string[]): Step => ({ say, how, then: t.then, commands, focus })

  const current = 'branch' in repo.head ? repo.head.branch : undefined
  const leaking = [current, ...repo.branches.keys()].find((name) => name !== undefined && leaks(state, repo.branches.get(name)))
  if (leaking) {
    const file = leakIn(treeOf(state.git, repo.branches.get(leaking)))
    if (file !== undefined && !isEnv(file)) return lost(t.copied(file))
    let commit = repo.branches.get(leaking)
    let back = 0
    while (commit && leaks(state, commit)) {
      commit = state.git.commits.get(commit)!.parents[0]
      back++
    }
    const unstage = repo.index.has('.env') ? ['git restore --staged .env'] : []
    const move = leaking === current ? [] : [`git switch ${leaking}`]
    return step(t.committed, t.committedHow, [...move, `git reset --soft HEAD~${back}`, ...unstage, ...save], [`branch:${leaking}`])
  }
  if (repo.index.has('.env')) return step(t.staged, t.stagedHow, ['git restore --staged .env', ...save], ['zone:staging'])
  const copy = leakIn(repo.index)
  if (copy !== undefined) return lost(t.copied(copy))

  if (tooMuch) return step(t.tooMuch, powershell ? t.tooMuchHowPowershell : t.tooMuchHow, save, [`${ROOT}/.gitignore`])
  if (!skips('.env')) {
    if (list?.split('\n').some(unreadable)) return step(t.utf16, t.utf16How, save, [`${ROOT}/.gitignore`])
    if (list !== undefined) return step(t.misspelt, t.misspeltHow, save, [`${ROOT}/.gitignore`])
    return step(t.start, powershell ? t.startHowPowershell : t.startHow, save, [`${ROOT}/.env`])
  }
  return step(t.ready, t.readyHow, save, ['zone:working', 'zone:staging'])
}

export const l9: Level = {
  id: 9,
  set: 'pro',
  chapter: 3,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  words: text.words,
  learn: text.learn,
  pills: onePerGoal(text.pills),
  debrief: text.debrief,
  shellNotes: {
    powershell: {
      lesson: {
        ...text.lesson,
        after: (state, command) => />.*\.gitignore/i.test(command) && isUtf16(fileAt(state, `${ROOT}/.gitignore`) ?? ''),
        right: () => ['rm .gitignore', 'Add-Content .gitignore ".env"'],
        example: 'echo ".env" > .gitignore',
        used: (command) => /^\s*(add-content|ac)\b.*\.gitignore/i.test(command),
      },
    },
  },
  start: (shell) =>
    build(shell, siteFiles(), ROOT, [...rookieDone, `echo "ORDERS_KEY=${KEY}" > .env`, 'echo "const orders = []" > orders.js'], Object.values(TEAM_URLS)),
  goals: [
    { text: text.goals[0], check: ignored },
    { text: text.goals[1], check: committed },
    { text: text.goals[2], check: keptOut, keep: true },
  ],
  step: (state) => inProject(state, keep(state)),
  chips: (shell) => [
    'ls',
    ...(shell === 'powershell' ? [] : ['ls -a']),
    'cat ',
    shell === 'powershell' ? 'Add-Content .gitignore ' : 'echo "" >> .gitignore',
    'git status',
    'git add ',
    'git commit -m ""',
    'git restore --staged ',
    'git log --oneline',
  ],
  realWorld: (shell) => (shell === 'powershell' ? text.powershellRealWorld : text.realWorld),
}
