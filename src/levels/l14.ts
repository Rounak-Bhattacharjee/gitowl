// Pro level 6: main is locked. Push the branch, open a pull request (a merge request on GitLab), merge it, tidy up.
// One level, two hosts: `make` builds it for GitHub (gh) or GitLab (glab). The checks look at the same things either way.
import { ancestors, protectBranch, pullsOf, serverKey, treeOf, workingTree } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import type { HostId } from '../engine/types'
import { hosts, strings } from '../strings'
import { build, headTree, repoAt } from './setup'
import { done, inProject, lost } from './step'
import { rookieDoneOn, SITE, siteFiles, TEAM_URLS } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l14
const ROOT = SITE
const BRANCH = 'gift-cards'
const GIFT = 'Add gift card page'
const PAGE = 'gift.html'

const find = (state: ShellState, message: string) => [...state.git.commits.values()].find((commit) => commit.message === message)?.id

function make(host: HostId): Level {
  const w = hosts[host]
  const key = serverKey(TEAM_URLS[host])!
  const main = (state: ShellState) => repoAt(state, ROOT)?.branches.get('main')
  const mine = (state: ShellState) => repoAt(state, ROOT)?.branches.get(BRANCH)
  const team = (state: ShellState) => state.git.servers.get(key)?.get('main')
  const hosted = (state: ShellState) => state.git.servers.get(key)?.get(BRANCH)
  const requests = (state: ShellState) => pullsOf(state.git, key).filter((pull) => pull.head === BRANCH)
  /** The gift card page is on the team's main, however it got there. */
  const delivered = (state: ShellState) => !!treeOf(state.git, team(state)).get(PAGE)?.includes('Gift cards')

  const merged = (state: ShellState) => delivered(state) && requests(state).some((pull) => pull.state === 'merged')
  const tidy = (state: ShellState) => merged(state) && !!repoAt(state, ROOT) && !mine(state) && !hosted(state)
  const current = (state: ShellState) => {
    const repo = repoAt(state, ROOT)
    return repo && 'branch' in repo.head ? repo.head.branch : undefined
  }
  const upToDate = (state: ShellState) => {
    const repo = repoAt(state, ROOT)
    return merged(state) && current(state) === 'main' && !!team(state) && main(state) === team(state) && repo?.tracking.get('origin/main') === team(state)
  }

  function look(state: ShellState): Step {
    const t = text.step
    if (level.goals.every((goal) => goal.check(state))) return done(t.done)
    const repo = repoAt(state, ROOT)
    if (!repo || !main(state)) return lost(t.repoGone)

    const gift = find(state, GIFT)
    const tips = [...repo.branches.values(), ...repo.tracking.values(), ...(state.git.servers.get(key)?.values() ?? [])]
    if (!delivered(state) && !(gift && tips.some((tip) => ancestors(state.git, tip).has(gift)))) return lost(t.lostPage)

    const here = current(state) ?? 'HEAD'
    const wasMerged = merged(state)
    const open = requests(state).some((pull) => pull.state === 'open')
    // Squashed: the page is on main, but the original commit is not part of its history.
    const squashed = delivered(state) && !!gift && !ancestors(state.git, team(state)).has(gift)
    // Merged on your own main: the team's main will not take it from a push.
    const mainAhead = !delivered(state) && !!gift && ancestors(state.git, main(state)).has(gift)

    // Uncommitted edits would stop a switch of branch.
    const head = headTree(state, ROOT)
    const work = workingTree(state.fs, ROOT)
    const staged = [...new Set([...head.keys(), ...repo.index.keys()])].some((path) => head.get(path) !== repo.index.get(path))
    const edited = [...head.keys()].filter((path) => work.get(path) !== head.get(path))
    const clean = [...(staged ? ['git restore --staged .'] : []), ...(edited.length ? [edited.length === 1 ? `git restore ${edited[0]}` : 'git restore .'] : [])]

    // What is left to type, from where the player stands.
    const commands = [...clean]
    let at = here
    const type = (command: string, moves?: string) => {
      commands.push(command)
      if (moves) at = moves
    }
    if (!wasMerged) {
      if (mainAhead) {
        if (at !== 'main') type('git switch main', 'main')
        type('git reset --hard origin/main')
      }
      if (at !== BRANCH) type(`git switch ${BRANCH}`, BRANCH)
      if (!hosted(state)) type(`git push -u origin ${BRANCH}`)
      if (!open) type(w.create)
      type(w.merge)
      // glab removes the branch on the team repository only.
      if (host === 'gitlab') {
        type('git switch main', 'main')
        type('git pull')
        type(`git branch -d ${BRANCH}`)
      }
    } else {
      if (at !== 'main') type('git switch main', 'main')
      if (main(state) !== team(state) || repo.tracking.get('origin/main') !== team(state)) type('git pull')
      if (mine(state)) type(`git branch ${squashed ? '-D' : '-d'} ${BRANCH}`)
      if (hosted(state)) type(`git push origin --delete ${BRANCH}`)
    }
    const step = (say: string, how: string, focus: string[]): Step => ({ say, how, then: t.then, commands, focus })

    if (clean.length) return step(t.leftovers, t.leftoversHow, ['zone:working', 'zone:staging'])
    if (mainAhead) return step(t.mainAhead, t.mainAheadHow, ['branch:main'])
    if (wasMerged) {
      const needsMain = here !== 'main' || main(state) !== team(state) || repo.tracking.get('origin/main') !== team(state)
      const left = [...(needsMain ? [t.leftMain] : []), ...(mine(state) ? [t.leftBranch] : []), ...(hosted(state) ? [t.leftHosted] : [])]
      const how = [...(needsMain ? [t.mergedHow.main] : []), ...(mine(state) ? [squashed ? t.mergedHow.squashed : t.mergedHow.branch] : []), ...(hosted(state) ? [t.mergedHow.hosted] : [])]
      return step(t.merged(w, left), how.join(' '), ['branch:main'])
    }
    if (here !== BRANCH) return step(t.elsewhere(here), t.elsewhereHow, [`branch:${BRANCH}`])
    if (open) return step(t.open(w), t.openHow[host], ['branch:main'])
    if (hosted(state)) return step(t.pushed, t.pushedHow(w), ['branch:main'])
    return step(t.start(w), t.startHow(w), ['zone:commits'])
  }

  const level: Level = {
    id: 14,
    set: 'pro',
    chapter: 5,
    title: text.title,
    report: text.report(w),
    takeaway: text.takeaway(w),
    welcome: text.welcome,
    note: text.note(w),
    words: text.words(w),
    learn: text.learn(w),
    pills: onePerGoal(text.pills(w)),
    debrief: text.debrief(w),
    start: (shell) => {
      const gift = [
        `git switch -c ${BRANCH}`,
        'echo "<h1>Gift cards</h1>" > gift.html',
        'echo "<p>Give a loaf to a friend.</p>" >> gift.html',
        `git add ${PAGE}`,
        `git commit -m "${GIFT}"`,
      ]
      const state = build(shell, siteFiles(), ROOT, [...rookieDoneOn(host), ...gift], Object.values(TEAM_URLS))
      // The team locked main after the history was built: from now on it only takes pull requests.
      return { ...state, git: protectBranch(state.git, TEAM_URLS[host], 'main'), previousCwd: undefined }
    },
    goals: [
      { text: text.goals(w)[0], check: merged },
      { text: text.goals(w)[1], check: tidy },
      { text: text.goals(w)[2], check: upToDate },
    ],
    step: (state) => inProject(state, look(state)),
    chips: () => ['git status', 'git log --oneline --graph --all', 'git branch -a', w.view.replace(' view', ' list')],
    realWorld: () => text.realWorld(w),
    forHost: make,
  }
  return level
}

export const l14 = make('github')
