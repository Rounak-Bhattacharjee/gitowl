// Pro level 8: the check on your open pull request (pipeline on GitLab) is red. Read the log, fix the line it names, push until it is green.
import { runFor } from '../engine/ci'
import { GH_USER } from '../engine/gh'
import { ancestors, checkAt, pullsOf, seedPull, serverKey, setCheck, startPulls, treeOf, workingTree } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import type { HostId } from '../engine/types'
import { hosts, strings } from '../strings'
import { build, fileAt, headTree, repoAt } from './setup'
import { done, inProject, lost } from './step'
import { rookieDoneOn, SITE, siteFiles, TEAM_URLS } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l16
const ROOT = SITE
const BRANCH = 'order-total'
const COMMIT = 'Add order page'
const PAGE = 'order.html'
const NUMBER = 9
const TOTAL_LINE = 4
const HEAD = '<h1>Order</h1>'
const BREAD = '<p>Bread box  $8.00</p>'
const JAM = '<p>Jam  $4.00</p>'
const TOTAL_WRONG = '<p>Total  $11.00</p>'
const TOTAL_RIGHT = '<p>Total  $12.00</p>'
/** What types the file the way it should read: the stand-in for editing it in the sheet. */
const WRITE = [`echo '${HEAD}' > order.html`, `echo '${BREAD}' >> order.html`, `echo '${JAM}' >> order.html`, `echo '${TOTAL_RIGHT}' >> order.html`]
/** The branches on the team repository when the level begins. Any other means a second branch for one change. */
const BRANCHES = ['main', 'newsletter', BRANCH]

const find = (state: ShellState, message: string) => [...state.git.commits.values()].find((commit) => commit.message === message)?.id
const lines = (content: string | undefined) => (content ?? '').split('\n').filter(Boolean)
/** Only the total line decides the check; the rest of the page must stay as it was. */
const fixed = (content: string | undefined) => lines(content).length === TOTAL_LINE && lines(content)[TOTAL_LINE - 1] === TOTAL_RIGHT

function make(host: HostId): Level {
  const w = hosts[host]
  const key = serverKey(TEAM_URLS[host])!
  const mine = (state: ShellState) => repoAt(state, ROOT)?.branches.get(BRANCH)
  const main = (state: ShellState) => repoAt(state, ROOT)?.branches.get('main')
  const server = (state: ShellState) => state.git.servers.get(key)
  const hosted = (state: ShellState) => server(state)?.get(BRANCH)
  const team = (state: ShellState) => server(state)?.get('main')
  const original = (state: ShellState) => find(state, COMMIT)

  /** The page reads right and every other file is as it was in the commit this tip builds on. */
  const right = (state: ShellState, tip: string | undefined) => {
    const was = original(state)
    if (!tip || !was) return false
    const [now, before] = [treeOf(state.git, tip), treeOf(state.git, was)]
    return fixed(now.get(PAGE)) && now.size === before.size && [...before].every(([path, content]) => path === PAGE || now.get(path) === content)
  }
  /** Nothing but the order page changed since the original commit: a wrong guess at the total is allowed, a stray file is not. */
  const tidy = (state: ShellState, tip: string | undefined) => {
    const was = original(state)
    if (!tip || !was) return false
    const [now, before] = [treeOf(state.git, tip), treeOf(state.git, was)]
    return now.size === before.size && [...before].every(([path, content]) => path === PAGE || now.get(path) === content)
  }
  const after = (state: ShellState, tip: string | undefined) => {
    const was = original(state)
    return !!tip && !!was && tip !== was && ancestors(state.git, tip).has(was)
  }
  const sameBranches = (state: ShellState) => [...(server(state)?.keys() ?? [])].sort().join() === BRANCHES.join()
  const onlyRequest = (state: ShellState) => {
    const all = pullsOf(state.git, key)
    return all.length === 1 && all[0].number === NUMBER && all[0].state === 'open' && all[0].head === BRANCH
  }
  const untouched = (state: ShellState) => !!team(state) && !treeOf(state.git, team(state)).has(PAGE)
  const green = (state: ShellState) => !!hosted(state) && !!checkAt(state.git, key, hosted(state)!)?.passed

  const committed = (state: ShellState) => after(state, mine(state)) && right(state, mine(state))
  const pushed = (state: ShellState) =>
    after(state, hosted(state)) && right(state, hosted(state)) && green(state) && onlyRequest(state) && sameBranches(state) && untouched(state)

  /** The commands that read the failed run, with the run number as it is now. */
  const readLog = (state: ShellState): string[] => {
    if (host === 'gitlab') return ['glab ci status', 'glab ci trace test']
    const run = runFor(state.git, key, NUMBER)
    return ['gh pr checks', ...(run ? [`gh run view ${run.id} --log-failed`] : [])]
  }

  function look(state: ShellState): Step {
    const t = text.step
    if (level.goals.every((goal) => goal.check(state))) return done(t.done)
    const repo = repoAt(state, ROOT)
    if (!repo || !main(state)) return lost(t.repoGone)
    const was = original(state)
    if (!was || !hosted(state) || !ancestors(state.git, hosted(state)).has(was)) return lost(t.lostBranch)
    if (hosted(state) !== was && !tidy(state, hosted(state))) return lost(t.extra)
    if (!onlyRequest(state) || !sameBranches(state) || !untouched(state)) return lost(t.second(w))

    const here = 'branch' in repo.head ? repo.head.branch : 'HEAD'
    const mainBad = main(state) !== team(state)
    const file = fileAt(state, `${ROOT}/${PAGE}`)
    const onBranch = here === BRANCH

    // Loose changes would travel with you, or stop the switch. The order page is the one thing meant to change, and only on its branch.
    const head = headTree(state, ROOT)
    const work = workingTree(state.fs, ROOT)
    const keep = (path: string) => onBranch && path === PAGE
    const staged = [...new Set([...head.keys(), ...repo.index.keys()])].filter((path) => head.get(path) !== repo.index.get(path) && !keep(path))
    const edited = [...head.keys()].filter((path) => work.get(path) !== head.get(path) && !keep(path))
    const loose = !onBranch && work.has(PAGE) && !head.has(PAGE)
    const clean = [...staged.map((path) => `git restore --staged ${path}`), ...edited.map((path) => `git restore ${path}`), ...(loose ? [`rm ${PAGE}`] : [])]

    const commands: string[] = [...clean]
    let at = here
    const type = (command: string, moves?: string) => {
      commands.push(command)
      if (moves) at = moves
    }
    if (mainBad) {
      if (at !== 'main') type('git switch main', 'main')
      type('git reset --hard origin/main')
    }
    if (at !== BRANCH) type(`git switch ${BRANCH}`, BRANCH)
    // Your copy of the branch was rewound but not pushed, or holds more than the total: take the pushed version back first.
    const spoiled = after(state, mine(state)) && !tidy(state, mine(state))
    const behind = !!mine(state) && (!ancestors(state.git, mine(state)!).has(was) || spoiled)
    if (behind) type(`git reset --hard origin/${BRANCH}`)
    const keepFile = onBranch && !mainBad && !behind && fixed(file)
    // A wrong guess already pushed: the log is worth another read.
    const redPushed = hosted(state) !== was && !green(state)
    if (!committed(state)) {
      if (!keepFile) readLog(state).forEach((command) => type(command))
      if (!keepFile) WRITE.forEach((command) => type(command))
      type('git commit -am "Fix the total"')
    }
    if (!pushed(state)) type('git push')
    const step = (say: string, how: string, focus: string[]): Step => ({ say, how, then: t.then, commands, focus })

    if (clean.length) return step(loose ? t.loose : t.leftovers, loose ? t.looseHow : t.leftoversHow, ['zone:working', 'zone:staging'])
    if (behind) return step(spoiled ? t.spoiled : t.behind, t.behindHow, [`branch:${BRANCH}`])
    if (mainBad) return step(t.mainFix(w), t.mainFixHow, ['branch:main'])
    if (!onBranch && !committed(state)) return step(t.elsewhere(w, here), t.elsewhereHow(w), [`branch:${BRANCH}`])
    if (!committed(state)) {
      if (fixed(file)) return step(t.commit, t.commitHow, ['zone:working'])
      return redPushed ? step(t.stillRed(w), t.stillRedHow(w), [`${ROOT}/${PAGE}`]) : step(t.edit(w), t.editHow(w), [`${ROOT}/${PAGE}`])
    }
    return step(t.push(w), t.pushHow(w), ['branch:' + BRANCH])
  }

  const level: Level = {
    id: 16,
    set: 'pro',
    chapter: 5,
    title: text.title,
    report: text.report(w),
    takeaway: text.takeaway,
    welcome: text.welcome(w),
    note: text.note(w),
    words: text.words(w),
    learn: text.learn(w),
    pills: onePerGoal(text.pills(w)),
    debrief: text.debrief(w),
    start: (shell) => {
      const history = [
        `git switch -c ${BRANCH}`,
        `echo '${HEAD}' > order.html`,
        `echo '${BREAD}' >> order.html`,
        `echo '${JAM}' >> order.html`,
        `echo '${TOTAL_WRONG}' >> order.html`,
        `git add ${PAGE}`,
        `git commit -m "${COMMIT}"`,
        `git push -u origin ${BRANCH}`,
      ]
      const state = build(shell, siteFiles(), ROOT, [...rookieDoneOn(host), ...history], Object.values(TEAM_URLS))
      // Eight requests came before yours. The team repository runs one test on every request: the total on the order page.
      const url = TEAM_URLS[host]
      let git = setCheck(startPulls(state.git, url, NUMBER - 1), url, { name: 'test', file: PAGE, line: TOTAL_LINE, expected: TOTAL_RIGHT, title: text.test })
      git = seedPull(git, url, { number: NUMBER, title: COMMIT, body: '', base: 'main', head: BRANCH, author: GH_USER })
      return { ...state, git, previousCwd: undefined }
    },
    goals: [
      { text: text.goals(w)[0], check: committed },
      { text: text.goals(w)[1], check: pushed },
    ],
    step: (state) => inProject(state, look(state)),
    chips: () => ['git status', w.status, host === 'gitlab' ? 'glab ci trace test' : 'gh run view --log-failed', 'cat order.html', 'code order.html'],
    realWorld: () => text.realWorld(w),
    forHost: make,
  }
  return level
}

export const l16 = make('github')
