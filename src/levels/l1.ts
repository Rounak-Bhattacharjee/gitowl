// Level 1: day one. Find the client brief with pwd, ls and cd.
import { strings } from '../strings'
import { build, HOME, stepToward, where } from './setup'
import { CURRENT_BRIEF, IN_SITE, SITE } from './story'
import { onePerGoal, type Level } from './types'

const text = strings.levels.l1
const DOCS = `${SITE}/docs`

export const l1: Level = {
  id: 1,
  chapter: 0,
  title: text.title,
  report: text.report,
  takeaway: text.takeaway,
  welcome: text.welcome,
  note: text.note,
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
  hints: () => [
    { text: text.hints[0], commands: ['pwd', 'ls'] },
    { text: text.hints[1], commands: ['cd projects', 'ls'] },
    { text: text.hints[2], commands: ['cd ~/projects/juniper-bakery/docs'] },
  ],
  nudge: (state) => {
    if (state.cwd === DOCS) return text.nudges.there
    const onTheWay = DOCS.startsWith(`${state.cwd}/`)
    return onTheWay ? text.nudges.deeper(where(state)) : text.nudges.wrongWay(where(state))
  },
  focus: (state) => stepToward(state, DOCS),
  chips: () => ['pwd', 'ls', 'cd ', 'cd ..'],
  realWorld: () => text.realWorld,
}
