// Level 7: Mia approved the pricing page. Merge it into main, and leave the unreviewed newsletter out.
import { ancestors, findRepo } from '../engine/git/model'
import type { ShellState } from '../engine/shell'
import { strings } from '../strings'
import { build, repoAt, subjects } from './setup'
import { done, inProject, lost } from './step'
import { history, HOURS, NEWSLETTER, PRICING_COMMIT, SITE, siteFiles } from './story'
import { onePerGoal, type Level, type Step } from './types'

const text = strings.levels.l7
const ROOT = SITE

const onBranch = (state: ShellState) => {
  const head = findRepo(state.fs, ROOT)?.repo.head
  return head && 'branch' in head ? head.branch : undefined
}

function mergePricing(state: ShellState): Step {
  const t = text.step
  const [merged, waits] = l7.goals.map((goal) => goal.check(state))
  const repo = repoAt(state, ROOT)
  const main = repo?.branches.get('main')
  const pricing = repo?.branches.get('pricing')
  if (!main || !waits || !subjects(state, main).includes(HOURS)) return lost(t.broken)
  if (merged) return done(t.done)
  if (!pricing) return lost(t.pricingGone)
  const onPricing = subjects(state, pricing)
  if (NEWSLETTER.some((work) => onPricing.includes(work))) return lost(t.broken)

  const branch = onBranch(state)
  const commands = [...(branch === 'main' ? [] : ['git switch main']), 'git merge pricing']
  const both = ['branch:pricing', 'branch:main']
  const step = (say: string, how: string, focus: string[]): Step => ({ say, how, then: t.then, commands, focus })
  if (branch === 'main') return step(t.onMain, t.mergeHow, both)
  if (branch === 'pricing') return step(onPricing.includes(HOURS) ? t.mainIntoPricing : t.onPricing, t.switchHow, both)
  return step(t.elsewhere(branch ?? 'HEAD'), t.switchHow, ['branch:main'])
}

export const l7: Level = {
  id: 7,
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
  step: (state) => inProject(state, mergePricing(state)),
  chips: () => ['git status', 'git branch', 'git switch ', 'git merge ', 'git log --oneline --all'],
  realWorld: () => text.realWorld,
}
