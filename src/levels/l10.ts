// Pro level 2: a new laptop. Clone the team repository into projects and get back on newsletter.
import { ancestors, serverKey, type Repo } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, fileAt, headTree, HOME, isDir, repoAt, stepToward } from './setup'
import { cdTo, done } from './step'
import { rookieDone, SITE, siteFiles, TEAM_URLS } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l10
const PROJECTS = `${HOME}/projects`
const BRANCH = 'newsletter'
const URL = TEAM_URLS.github
const TEAM = new Set(Object.values(TEAM_URLS).map((url) => serverKey(url)!))

const teamRemote = (repo: Repo) => [...repo.remotes].find(([, url]) => TEAM.has(serverKey(url) ?? ''))

/** Folders holding a repository connected to the team's, the ones inside projects first. */
function copies(state: ShellState) {
  const found = [...state.fs.keys()]
    .filter((path) => path.endsWith('/.git'))
    .map((path) => path.slice(0, -'/.git'.length))
    .filter((root) => {
      const repo = repoAt(state, root)
      return !!repo && !!teamRemote(repo)
    })
  return found.sort((a, b) => Number(b.startsWith(`${PROJECTS}/`)) - Number(a.startsWith(`${PROJECTS}/`)))
}
const inside = (state: ShellState) => copies(state).filter((root) => root.startsWith(`${PROJECTS}/`))

/** The newsletter commit the team has, for this copy's remote. */
function theirs(state: ShellState, repo: Repo) {
  const [, url] = teamRemote(repo)!
  return state.git.servers.get(serverKey(url)!)!.get(BRANCH)!
}

function onBranch(state: ShellState, root: string) {
  const repo = repoAt(state, root)!
  const [name] = teamRemote(repo)!
  const upstream = repo.upstream.get(BRANCH)
  const here = 'branch' in repo.head && repo.head.branch === BRANCH
  return here && upstream?.remote === name && upstream.branch === BRANCH && ancestors(state.git, repo.branches.get(BRANCH)).has(theirs(state, repo))
}

/** `cd`-style path for use as an argument to another command. */
const arg = (path: string) => cdTo(path).slice('cd '.length)

/** The commands from inside an existing copy to being on the team's newsletter branch. `at` is where the folder will be. */
function switchTo(state: ShellState, root: string, at = root): string[] {
  const repo = repoAt(state, root)!
  const [name] = teamRemote(repo)!
  const enter = state.cwd === at || state.cwd.startsWith(`${at}/`) ? [] : [cdTo(at)]
  // Edits to the team's files would stop a switch, and this level has none worth keeping.
  const head = headTree(state, root)
  const edited = [...head].some(([path, content]) => fileAt(state, `${root}/${path}`) !== content || repo.index.get(path) !== content)
  const undo = edited ? ['git reset --hard'] : []
  const fetched = repo.tracking.has(`${name}/${BRANCH}`) ? [] : [`git fetch ${name}`]
  const mine = repo.branches.get(BRANCH)
  const current = 'branch' in repo.head ? repo.head.branch : undefined
  if (!mine) return [...enter, ...fetched, ...undo, `git switch ${BRANCH}`]
  if (ancestors(state.git, mine).has(theirs(state, repo))) {
    const linked = repo.upstream.get(BRANCH)?.remote === name && repo.upstream.get(BRANCH)?.branch === BRANCH
    return [...enter, ...fetched, ...(current === BRANCH ? [] : [...undo, `git switch ${BRANCH}`]), ...(linked ? [] : [`git push -u ${name} ${BRANCH}`])]
  }
  // A newsletter branch that started somewhere else: copy the team's instead.
  const other = [...repo.branches.keys()].find((each) => each !== BRANCH) ?? 'main'
  const away = current === other ? [] : [...undo, `git switch ${other}`]
  const merged = ancestors(state.git, repo.branches.get(other)).has(mine)
  return [...enter, ...fetched, ...away, `git branch ${merged ? '-d' : '-D'} ${BRANCH}`, `git switch ${BRANCH}`]
}

function copy(state: ShellState, last = ''): Step {
  const t = text.step
  if (l10.goals.every((goal) => goal.check(state))) return done(t.done)
  const powershell = state.shell === 'powershell'
  const remove = powershell ? 'rm -Recurse -Force .git' : 'rm -rf .git'

  const stray = [HOME, PROJECTS].filter((folder) => {
    const repo = repoAt(state, folder)
    return !!repo && !teamRemote(repo)
  })
  const root = inside(state)[0]
  const outside = copies(state)[0]

  // Where a fresh clone can go: an empty or missing folder.
  const taken = (name: string) => {
    const path = `${PROJECTS}/${name}`
    const entry = state.fs.get(path)
    return !!entry && (entry.kind === 'file' || [...state.fs.keys()].some((each) => each.startsWith(`${path}/`)))
  }
  const name = taken('juniper-bakery') ? 'juniper-bakery-copy' : 'juniper-bakery'
  const fresh = () => [
    ...(isDir(state, PROJECTS) ? [] : [`mkdir ${arg(PROJECTS)}`]),
    cdTo(PROJECTS),
    name === 'juniper-bakery' ? `git clone ${URL}` : `git clone ${URL} ${name}`,
    cdTo(`${PROJECTS}/${name}`),
    `git switch ${BRANCH}`,
  ]
  const moveIn = (from: string) => {
    const to = `${PROJECTS}/${from.split('/').pop()}`
    return [cdTo(PROJECTS), `mv ${arg(from)} ${arg(PROJECTS)}`, ...switchTo({ ...state, cwd: PROJECTS }, from, to)]
  }
  const rest = root ? switchTo(state, root) : outside ? moveIn(outside) : fresh()
  const commands = [...stray.flatMap((folder) => [cdTo(folder), remove]), ...rest]
  const step = (say: string, how: string, focus: (string | undefined)[] = []): Step => ({ say, how, then: t.then, commands, focus: focus.filter((each) => each !== undefined) })

  if (powershell && /^\s*rm\s+-rf\b/i.test(last)) return step(t.rmRf, t.rmRfHow, stray)
  if (stray.length) return step(t.stray, t.strayHow(remove), stray)
  if (!root) {
    if (outside) return step(t.outside, t.outsideHow, [outside, PROJECTS])
    return step(t.start, t.startHow, [PROJECTS])
  }
  if (state.cwd !== root && !state.cwd.startsWith(`${root}/`)) return step(t.stepIn, t.stepInHow, [stepToward(state, root)])
  const repo = repoAt(state, root)!
  const mine = repo.branches.get(BRANCH)
  if (mine && !ancestors(state.git, mine).has(theirs(state, repo))) return step(t.wrongBranch, t.wrongBranchHow, [`branch:${BRANCH}`])
  if (mine && repo.upstream.get(BRANCH)?.remote !== teamRemote(repo)![0]) return step(t.noLink, t.noLinkHow, [`branch:${BRANCH}`])
  return step(t.onMain, t.onMainHow, ['branch:main'])
}

export const l10: Level = {
  id: 10,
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
  shellNotes: {
    powershell: {
      lesson: {
        ...text.lesson,
        after: (_, command) => /^\s*rm\s+-(rf|fr)\b/i.test(command),
        right: (typed) => [typed.trim().replace(/-(rf|fr)\b/i, '-Recurse -Force')],
        example: 'rm -rf old',
        used: (command) => /^\s*(rm|remove-item|ri)\b.*-recurse/i.test(command),
      },
    },
  },
  debrief: text.debrief,
  start: (shell) => {
    // The old laptop's history fills the team repository; this laptop starts without the folder.
    const state = build(shell, siteFiles(), SITE, rookieDone, Object.values(TEAM_URLS))
    const fs = new Map([...state.fs].filter(([path]) => path !== SITE && !path.startsWith(`${SITE}/`)))
    return { ...state, fs, cwd: PROJECTS }
  },
  goals: [
    { text: text.goals[0], check: (state) => inside(state).length > 0 },
    { text: text.goals[1], check: (state) => inside(state).some((root) => onBranch(state, root)) },
  ],
  step: copy,
  chips: () => ['pwd', 'ls', 'cd ', 'git clone ', URL, TEAM_URLS.gitlab, 'git status', 'git branch -a', 'git switch '],
  realWorld: () => text.realWorld,
}
