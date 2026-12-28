// Level 1: day one. Find the client brief with pwd, ls and cd.
import { strings } from '../strings'
import { build, HOME, stepToward, where } from './setup'
import { cdTo, done, lost } from './step'
import { CURRENT_BRIEF, IN_SITE } from './story'
import { onePerGoal, type Level } from './types'

const text = strings.levels.l1

export const l1: Level = {
  id: 1,
  set: 'rookie',
  chapter: 0,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
  words: text.words,
  pills: onePerGoal(text.pills),
  debrief: text.debrief,
  concept: 'terminal',
  start: (shell) =>
    build(
      shell,
      {
        [`${IN_SITE}/index.html`]: '<h1>Juniper Bakery</h1>\n',
        [`${IN_SITE}/docs/brief.md`]: CURRENT_BRIEF,
        'projects/studio-site/index.html': '<h1>The studio</h1>\n',
        'projects/studio-site/docs/setup.md': 'How to run the studio site.\n',
        'projects/old-portfolio/index.html': '<h1>2025</h1>\n',
        Desktop: null,
        Downloads: null,
      },
      HOME,
    ),
  goals: [{ text: text.goals[0], check: (state) => state.fs.get(`${state.cwd}/brief.md`)?.kind === 'file' }],
  step: (state) => {
    if (l1.goals[0].check(state)) return done(text.step.there)
    // The brief can be moved; the way there follows it.
    const found = [...state.fs].find(([path, entry]) => path.endsWith('/brief.md') && entry.kind === 'file' && entry.content === CURRENT_BRIEF)
    if (!found) return lost(text.step.gone)
    const target = found[0].slice(0, -'/brief.md'.length)
    const onTheWay = target.startsWith(`${state.cwd}/`)
    const toward = stepToward(state, target)
    return {
      say: onTheWay ? text.step.deeper(where(state)) : text.step.wrongWay(where(state)),
      how: onTheWay ? text.step.deeperHow : text.step.wrongWayHow,
      then: text.step.then,
      commands: [cdTo(target)],
      focus: toward ? [toward] : [],
    }
  },
  chips: () => ['pwd', 'ls', 'cd ', 'cd ..'],
  realWorld: () => text.realWorld,
}
