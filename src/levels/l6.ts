// Level 6: the AI assistant committed the newsletter work to main. Move both commits to a new branch.
import { short, workingTree } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, fileAt, headTree, isClean, repoAt, subjects } from './setup'
import { done, inProject, lost } from './step'
import { FIRST, history, MENU, NEWSLETTER, SITE, siteFiles } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l6
const ROOT = SITE
const MAIN = [MENU, FIRST].join('\n')

function moveCommits(state: ShellState): Step {
  const t = text.step
  const [saved, moved] = l6.goals.map((goal) => goal.check(state))
  if (saved && moved) return done(t.done)
  const repo = repoAt(state, ROOT)
  const main = repo?.branches.get('main')
  if (!repo || !main) return lost(t.repoGone)
  const onMain = subjects(state, main)
  const mainBack = onMain.join('\n') === MAIN
  const current = 'branch' in repo.head ? repo.head.branch : undefined
  const step = (say: string, how: string, commands: string[], focus: string[]): Step => ({ say, how, then: t.then, commands, focus })
  // How far main has to move to end at the commit before the newsletter work.
  const back = onMain.indexOf(MENU)
  const reset = back > 0 ? `git reset --hard HEAD~${back}` : 'git reset --hard'
  const toMain = current === 'main' ? [] : ['git switch main']

  if (!saved) {
    if (!NEWSLETTER.every((work) => onMain.includes(work))) return lost(t.lost)
    const name = repo.branches.has('newsletter') ? 'newsletter-work' : 'newsletter'
    return step(t.start, t.startHow, [...toMain, `git branch ${name}`, reset], ['branch:main'])
  }

  const keeper = [...repo.branches.keys()].find((name) => name !== 'main' && NEWSLETTER.every((work) => subjects(state, repo.branches.get(name)).includes(work)))!
  if (!mainBack) {
    // Too far back, or with something else on top: name the commit it should end on.
    let commit = repo.branches.get(keeper)
    while (commit && subjects(state, commit)[0] !== MENU) commit = state.git.commits.get(commit)?.parents[0]
    if (back < 0 && !commit) return lost(t.lost)
    const target = back > 0 ? reset : `git reset --hard ${short(commit!)}`
    if (current !== 'main') return step(t.elsewhere(keeper, current ?? 'HEAD'), t.switchHow, [...toMain, target], ['branch:main', `branch:${keeper}`])
    return step(back < 0 ? t.tooFar : t.safe(keeper), t.safeHow, [target], ['branch:main', `branch:${keeper}`])
  }

  // main is where it belongs, but the folder or the staging area still differs from the last commit.
  const tree = headTree(state, ROOT)
  const extra = [...workingTree(state.fs, ROOT).keys()].filter((path) => !tree.has(path) && !repo.index.has(path))
  const tracked = [...tree.keys()].some((path) => fileAt(state, `${ROOT}/${path}`) !== tree.get(path) || repo.index.get(path) !== tree.get(path))
  const added = [...repo.index.keys()].some((path) => !tree.has(path))
  const commands = [...(tracked || added ? ['git reset --hard'] : []), ...extra.map((path) => `rm ${path}`)]
  return step(extra.length && !tracked && !added ? t.extraFiles(extra.join(', ')) : t.leftovers, t.leftoversHow, commands, ['zone:working', 'zone:staging'])
}

export const l6: Level = {
  id: 6,
  set: 'rookie',
  chapter: 2,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  words: text.words,
  learn: text.learn,
  pills: onePerGoal(text.pills),
  debrief: text.debrief,
  start: (shell) =>
    build(shell, siteFiles(), ROOT, [
      ...history.first,
      ...history.menu,
      ...history.pricing,
      'echo "form.signup {}" >> style.css',
      `git commit -am "${NEWSLETTER[0]}"`,
      'echo "<form class=signup></form>" >> index.html',
      `git commit -am "${NEWSLETTER[1]}"`,
    ]),
  goals: [
    {
      text: text.goals[0],
      check: (state) => {
        const repo = repoAt(state, ROOT)
        if (!repo) return false
        return [...repo.branches].some(([name, id]) => name !== 'main' && NEWSLETTER.every((work) => subjects(state, id).includes(work)))
      },
    },
    {
      text: text.goals[1],
      check: (state) => {
        const main = repoAt(state, ROOT)?.branches.get('main')
        return !!main && subjects(state, main).join('\n') === MAIN && isClean(state, ROOT)
      },
    },
  ],
  step: (state) => inProject(state, moveCommits(state)),
  chips: () => ['git log --oneline', 'git status', 'git branch ', 'git reset --hard ', 'git switch ', 'git log --oneline --all'],
  realWorld: () => text.realWorld,
}
