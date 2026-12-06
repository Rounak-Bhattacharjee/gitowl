// Level 6: the AI assistant committed the newsletter work to main. Move both commits to a new branch.
import { strings } from '../strings'
import { build, isClean, repoAt, subjects } from './setup'
import { FIRST, history, MENU, NEWSLETTER, SITE, siteFiles } from './story'
import { onePerGoal, type Level } from './types'

const text = strings.levels.l6
const ROOT = SITE
const MAIN = [MENU, FIRST].join('\n')

export const l6: Level = {
  id: 6,
  chapter: 2,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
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
  hints: () => [
    { text: text.hints[0], commands: ['git log --oneline', 'git status'] },
    { text: text.hints[1], commands: ['git branch'] },
    { text: text.hints[2], commands: ['git branch newsletter', 'git reset --hard HEAD~2'] },
  ],
  nudge: (state) => {
    const [saved, moved] = l6.goals.map((goal) => goal.check(state))
    if (saved && moved) return text.nudges.done
    const main = repoAt(state, ROOT)?.branches.get('main')
    const mainMoved = !!main && subjects(state, main).join('\n') === MAIN
    if (!saved) return mainMoved ? text.nudges.lost : text.nudges.start
    return mainMoved ? text.nudges.leftovers : text.nudges.safe
  },
  focus: () => 'branch:main',
  chips: () => ['git log --oneline', 'git status', 'git branch ', 'git reset --hard ', 'git switch ', 'git log --oneline --all'],
  realWorld: () => text.realWorld,
}
