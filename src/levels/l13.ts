// Pro level 5: Mia and you changed the same line. Pull, settle the conflict in index.html, add, commit.
import { hasMarkers } from '../engine/git/merge3'
import { ancestors, serverKey, teammatePush, treeOf, workingTree } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, fileAt, headTree, repoAt } from './setup'
import { done, inProject, lost } from './step'
import { rookieDone, SITE, siteFiles, TEAM_URLS } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l13
const ROOT = SITE
const FILE = `${ROOT}/index.html`
const MINE = 'Add banner and shorter hours'
const HOURS = 'Update opening hours'
const BANNER = '<h1>Fresh bread every morning</h1>'
const KEY = serverKey(TEAM_URLS.github)!

const find = (state: ShellState, message: string) => [...state.git.commits.values()].find((commit) => commit.message === message)?.id
const main = (state: ShellState) => repoAt(state, ROOT)?.branches.get('main')
const team = (state: ShellState) => state.git.servers.get(KEY)?.get('main')
const has = (state: ShellState, tip: string | undefined, message: string) => {
  const id = find(state, message)
  return !!id && ancestors(state.git, tip).has(id)
}

/** No file at the tip of main holds a marker line. */
const tipClean = (state: ShellState) => ![...treeOf(state.git, main(state)).values()].some(hasMarkers)

const settled = (state: ShellState) => {
  const content = fileAt(state, FILE) ?? ''
  return content.includes('9 to 6') && !hasMarkers(content)
}

/** A merge commit in main's history that has Mia's commit as one parent, and the tip is clean with both changes in it. */
function merged(state: ShellState) {
  const mia = find(state, HOURS)
  const tip = treeOf(state.git, main(state)).get('index.html') ?? ''
  const joined = [...ancestors(state.git, main(state))].some((id) => {
    const commit = state.git.commits.get(id)!
    return commit.parents.length === 2 && !!mia && commit.parents.includes(mia)
  })
  return joined && !repoAt(state, ROOT)?.merging && tipClean(state) && tip.includes('9 to 6') && tip.includes(BANNER)
}

/** What types the file the way it should read: the stand-in for editing it in the sheet. */
const WRITE = [`echo "${BANNER}" > index.html`, 'echo "<p>Open daily</p>" >> index.html', 'echo "<p>Hours: 9 to 6</p>" >> index.html']

function look(state: ShellState, last = ''): Step {
  const t = text.step
  if (l13.goals.every((goal) => goal.check(state))) return done(t.done)
  const repo = repoAt(state, ROOT)
  if (!repo || !main(state)) return lost(t.repoGone)
  if (!has(state, team(state), HOURS)) return lost(t.forced)
  if (!has(state, main(state), MINE)) return lost(t.lostCommit)

  const current = 'branch' in repo.head ? repo.head.branch : 'HEAD'
  const behind = !has(state, main(state), HOURS)
  const file = fileAt(state, FILE) ?? ''
  const step = (say: string, how: string, commands: string[], focus: string[]): Step => ({ say, how, then: t.then, commands, focus })

  if (repo.merging) {
    const right = settled(state) && file.includes(BANNER)
    const fix = right ? [] : WRITE
    if (repo.merging.conflicts.length) {
      if (right) return step(t.fixed, t.fixedHow, ['git add index.html', 'git commit'], ['zone:staging'])
      return step(t.stopped, t.stoppedHow, [...fix, 'git add index.html', 'git commit'], [FILE])
    }
    // Added already. A file that still holds markers would be committed as it is.
    if (hasMarkers(file) || !right) return step(t.markers, t.markersHow, [...fix, 'git add index.html', 'git commit'], [FILE])
    return step(t.fixed, t.fixedHow, ['git commit'], ['zone:staging'])
  }
  if (!behind) {
    // Committed with the markers still in.
    return step(t.committed, t.committedHow, [...WRITE, 'git commit -am "Remove the marker lines"'], [FILE])
  }

  // Not pulled yet: anything uncommitted would be in the way.
  const head = headTree(state, ROOT)
  const work = workingTree(state.fs, ROOT)
  const staged = [...new Set([...head.keys(), ...repo.index.keys()])].some((path) => head.get(path) !== repo.index.get(path))
  const edited = [...head.keys()].filter((path) => work.get(path) !== head.get(path))
  const extra = [...work.keys()].filter((path) => !head.has(path))
  const clean = [
    ...(staged ? ['git restore --staged .'] : []),
    ...(edited.length ? [edited.length === 1 ? `git restore ${edited[0]}` : 'git restore .'] : []),
    ...extra.map((path) => `rm ${path}`),
  ]
  const commands = [...clean, ...(current === 'main' ? [] : ['git switch main']), 'git pull --no-rebase', ...WRITE, 'git add index.html', 'git commit']
  const go = (say: string, how: string, focus: string[]): Step => ({ say, how, then: t.then, commands, focus })
  if (current !== 'main') return go(t.elsewhere(current), t.elsewhereHow, ['branch:main'])
  if (clean.length) return go(t.leftovers, t.leftoversHow, ['zone:working', 'zone:staging'])
  if (/^\s*git\s+pull\b/.test(last) && !/--no-rebase/.test(last)) {
    return go(t.divergent, t.divergentHow, ['branch:main'])
  }
  return go(t.start, t.startHow, ['zone:commits'])
}

export const l13: Level = {
  id: 13,
  set: 'pro',
  chapter: 4,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  words: text.words,
  learn: text.learn,
  pills: onePerGoal(text.pills),
  debrief: text.debrief,
  start: (shell) => {
    const base = ["echo '<p>Open daily</p>' > index.html", "echo '<p>Hours: 9 to 5</p>' >> index.html", 'git commit -am "Add opening hours text"', 'git push']
    const mine = [`echo '${BANNER}' > index.html`, "echo '<p>Open daily</p>' >> index.html", "echo '<p>Hours: 8 to 4</p>' >> index.html", `git commit -am "${MINE}"`]
    const state = build(shell, siteFiles(), ROOT, [...rookieDone, ...base, ...mine], Object.values(TEAM_URLS))
    // Mia changed the hours line on the team repository from her own computer.
    const git = teammatePush(state.git, TEAM_URLS.github, 'main', HOURS, { 'index.html': '<p>Open daily</p>\n<p>Hours: 9 to 6</p>\n' })
    return { ...state, git, previousCwd: undefined }
  },
  goals: [
    { text: text.goals[0], check: settled },
    { text: text.goals[1], check: merged },
  ],
  step: (state, last) => inProject(state, look(state, last)),
  chips: () => ['git pull --no-rebase', 'git status', 'code index.html', 'git add index.html', 'git commit', 'git merge --abort'],
  realWorld: () => text.realWorld,
}
