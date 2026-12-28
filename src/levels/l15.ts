// Pro level 7: Mia asked for changes on your open pull request (merge request on GitLab). Fix it on the same branch and push.
import { GH_USER } from '../engine/gh'
import { ancestors, pullsOf, seedPull, serverKey, startPulls, treeOf, workingTree } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import type { HostId } from '../engine/types'
import { hosts, strings } from '../strings'
import { build, fileAt, headTree, repoAt } from './setup'
import { done, inProject, lost } from './step'
import { rookieDoneOn, SITE, siteFiles, TEAM_URLS } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l15
const ROOT = SITE
const BRANCH = 'menu-prices'
const COMMIT = 'Add menu prices'
const PAGE = 'menu.html'
const NUMBER = 8
/** The three lines of menu.html: Mia wants the latte at two decimals. */
const HEAD = '<h1>Menu</h1>'
const SCONE = '<p>Scone  $3.25</p>'
const LATTE_WRONG = '<p>Latte  $4.5</p>'
const LATTE_RIGHT = '<p>Latte  $4.50</p>'
/** What types the file the way it should read: the stand-in for editing it in the sheet. */
const WRITE = [`echo '${HEAD}' > menu.html`, `echo '${LATTE_RIGHT}' >> menu.html`, `echo '${SCONE}' >> menu.html`]
/** The branches on the team repository when the level begins. Any other means a second branch for one change. */
const BRANCHES = ['main', 'menu-prices', 'newsletter']

const find = (state: ShellState, message: string) => [...state.git.commits.values()].find((commit) => commit.message === message)?.id
const lines = (content: string | undefined) => (content ?? '').split('\n').filter(Boolean)
const fixed = (content: string | undefined) => {
  const [head, latte, scone, ...more] = lines(content)
  return head === HEAD && scone === SCONE && !more.length && latte !== undefined && /^<p>Latte\s+\$4\.50<\/p>$/.test(latte)
}

function make(host: HostId): Level {
  const w = hosts[host]
  const key = serverKey(TEAM_URLS[host])!
  const mine = (state: ShellState) => repoAt(state, ROOT)?.branches.get(BRANCH)
  const main = (state: ShellState) => repoAt(state, ROOT)?.branches.get('main')
  const server = (state: ShellState) => state.git.servers.get(key)
  const hosted = (state: ShellState) => server(state)?.get(BRANCH)
  const team = (state: ShellState) => server(state)?.get('main')
  const original = (state: ShellState) => find(state, COMMIT)

  /** Menu fixed and nothing else touched, in the commit this tip points at. */
  const right = (state: ShellState, tip: string | undefined) => {
    const was = original(state)
    if (!tip || !was) return false
    const [now, before] = [treeOf(state.git, tip), treeOf(state.git, was)]
    return fixed(now.get(PAGE)) && now.size === before.size && [...before].every(([path, content]) => path === PAGE || now.get(path) === content)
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

  const committed = (state: ShellState) => after(state, mine(state)) && right(state, mine(state))
  const pushed = (state: ShellState) =>
    after(state, hosted(state)) && right(state, hosted(state)) && onlyRequest(state) && sameBranches(state) && untouched(state)

  function look(state: ShellState): Step {
    const t = text.step
    if (level.goals.every((goal) => goal.check(state))) return done(t.done)
    const repo = repoAt(state, ROOT)
    if (!repo || !main(state)) return lost(t.repoGone)
    const was = original(state)
    if (!was || !hosted(state) || !ancestors(state.git, hosted(state)).has(was)) return lost(t.lostBranch(w))
    if (hosted(state) !== was && !right(state, hosted(state))) return lost(t.extra(w))
    if (!onlyRequest(state) || !sameBranches(state) || !untouched(state)) return lost(t.second(w))

    const here = 'branch' in repo.head ? repo.head.branch : 'HEAD'
    // Work done on main instead of on Mia's branch.
    const mainBad = main(state) !== team(state)
    const file = fileAt(state, `${ROOT}/${PAGE}`)
    const onBranch = here === BRANCH

    // Loose changes would travel with you, or stop the switch. The menu is the one thing meant to change, and only on Mia's branch.
    const head = headTree(state, ROOT)
    const work = workingTree(state.fs, ROOT)
    const keep = (path: string) => onBranch && path === PAGE
    const staged = [...new Set([...head.keys(), ...repo.index.keys()])].filter((path) => head.get(path) !== repo.index.get(path) && !keep(path))
    const edited = [...head.keys()].filter((path) => work.get(path) !== head.get(path) && !keep(path))
    // A new menu.html on another branch: git will not switch over it.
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
    // Your copy of the branch was rewound but not pushed: take Mia's version back before adding to it.
    const spoiled = after(state, mine(state)) && !right(state, mine(state))
    const behind = !!mine(state) && (!ancestors(state.git, mine(state)!).has(was) || spoiled)
    if (behind) type(`git reset --hard origin/${BRANCH}`)
    const keepFile = onBranch && !mainBad && !behind && fixed(file)
    if (!committed(state)) {
      // Only the fix itself counts: a file the player wrote right, on the branch, needs just the commit.
      if (!keepFile) type(WRITE[0])
      if (!keepFile) WRITE.slice(1).forEach((command) => type(command))
      type('git commit -am "Use two decimals"')
    }
    if (!pushed(state)) type('git push')
    const step = (say: string, how: string, focus: string[]): Step => ({ say, how, then: t.then, commands, focus })

    if (clean.length) return step(loose ? t.loose(w) : t.leftovers, loose ? t.looseHow : t.leftoversHow, ['zone:working', 'zone:staging'])
    if (behind) return step(spoiled ? t.spoiled : t.behind, t.behindHow, [`branch:${BRANCH}`])
    if (mainBad) return step(t.mainFix(w), t.mainFixHow, ['branch:main'])
    if (!onBranch && !committed(state)) return step(t.elsewhere(w, here), t.elsewhereHow(w), [`branch:${BRANCH}`])
    if (!committed(state)) return fixed(file) ? step(t.commit, t.commitHow, ['zone:working']) : step(t.edit, t.editHow, [`${ROOT}/${PAGE}`])
    return step(t.push, t.pushHow, ['branch:' + BRANCH])
  }

  const level: Level = {
    id: 15,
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
        `echo '${HEAD}' > menu.html`,
        `echo '${LATTE_WRONG}' >> menu.html`,
        `echo '${SCONE}' >> menu.html`,
        `git add ${PAGE}`,
        `git commit -m "${COMMIT}"`,
        `git push -u origin ${BRANCH}`,
        'git switch main',
      ]
      const state = build(shell, siteFiles(), ROOT, [...rookieDoneOn(host), ...history], Object.values(TEAM_URLS))
      // Seven requests came before yours. Mia has asked for changes on #8.
      const url = TEAM_URLS[host]
      let git = startPulls(state.git, url, NUMBER - 1)
      git = seedPull(git, url, {
        number: NUMBER,
        title: COMMIT,
        body: '',
        base: 'main',
        head: BRANCH,
        author: GH_USER,
        comments: [{ author: 'mia-at-juniper', kind: 'review', state: 'changes requested', body: text.review }],
      })
      return { ...state, git, previousCwd: undefined }
    },
    goals: [
      { text: text.goals(w)[0], check: committed },
      { text: text.goals(w)[1], check: pushed },
    ],
    step: (state) => inProject(state, look(state)),
    chips: () => ['git status', 'git log --oneline --graph --all', `${w.view} 8 --comments`, 'cat menu.html', 'code menu.html'],
    realWorld: () => text.realWorld(w),
    forHost: make,
  }
  return level
}

export const l15 = make('github')
