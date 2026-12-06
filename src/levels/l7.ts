// Level 7: Mia approved the pricing page. Merge it into main, and leave the unreviewed newsletter out.
import { ancestors, findRepo } from '../engine/git/model'
import { strings } from '../strings'
import { build, repoAt, subjects } from './setup'
import { history, HOURS, NEWSLETTER, PRICING_COMMIT, SITE, siteFiles } from './story'
import { onePerGoal, type Level } from './types'

const text = strings.levels.l7
const ROOT = SITE

const onBranch = (state: Parameters<NonNullable<Level['nudge']>>[0]) => {
  const head = findRepo(state.fs, ROOT)?.repo.head
  return head && 'branch' in head ? head.branch : undefined
}

export const l7: Level = {
  id: 7,
  chapter: 2,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  learn: text.learn,
  pills: onePerGoal(text.pills),
  debrief: text.debrief,
  // You finished the pricing page on its branch; since then the opening hours went onto main.
  start: (shell) => build(shell, siteFiles(), ROOT, [...history.first, ...history.menu, ...history.pricing, ...history.newsletter, ...history.hours, 'git switch pricing']),
  goals: [
    {
      text: text.goals[0],
      check: (state) => {
        const repo = repoAt(state, ROOT)
        const main = repo?.branches.get('main')
        const pricing = repo?.branches.get('pricing')
        if (!main || !pricing) return false
        const onMain = subjects(state, main)
        // The commit Mia approved is part of main, and nothing main had before was dropped.
        return ancestors(state.git, main).has(pricing) && onMain.includes(PRICING_COMMIT) && onMain.includes(HOURS)
      },
    },
    {
      text: text.goals[1],
      keep: true,
      check: (state) => {
        const main = repoAt(state, ROOT)?.branches.get('main')
        return !!main && !NEWSLETTER.some((work) => subjects(state, main).includes(work))
      },
    },
  ],
  hints: () => [
    { text: text.hints[0], commands: ['git status', 'git log --oneline --all'] },
    { text: text.hints[1], commands: ['git switch main'] },
    { text: text.hints[2], commands: ['git switch main', 'git merge pricing'] },
  ],
  nudge: (state) => {
    const [merged, waits] = l7.goals.map((goal) => goal.check(state))
    const main = repoAt(state, ROOT)?.branches.get('main')
    const lostHours = !!main && !subjects(state, main).includes(HOURS)
    if (!waits || lostHours) return text.nudges.broken
    if (merged) return text.nudges.done
    const branch = onBranch(state)
    if (branch === 'main') return text.nudges.onMain
    if (branch === 'pricing') {
      const pricing = repoAt(state, ROOT)?.branches.get('pricing')
      return pricing && subjects(state, pricing).includes(HOURS) ? text.nudges.mainIntoPricing : text.nudges.onPricing
    }
    return text.nudges.elsewhere(branch ?? 'HEAD')
  },
  focus: (state) => `branch:${onBranch(state) ?? 'main'}`,
  chips: () => ['git status', 'git branch', 'git switch ', 'git merge ', 'git log --oneline --all'],
  realWorld: () => text.realWorld,
}
