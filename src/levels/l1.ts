// Level 1: find the brief with pwd, ls and cd.
import { strings } from '../strings'
import { build, HOME, stepToward } from './setup'
import type { Level } from './types'

const text = strings.levels.l1

export const l1: Level = {
  id: 1,
  chapter: 0,
  title: text.title,
  report: text.report,
  welcome: text.welcome,
  debrief: text.debrief,
  start: (shell) =>
    build(
      shell,
      {
        'projects/website/index.html': '<h1>Spring sale</h1>\n',
        'projects/website/images': null,
        'projects/website/docs/brief.md': 'Brief: spring sale page.\nLive on Friday. Questions to Sam.\n',
        'projects/app/README.md': 'Mobile app. Not part of the sale.\n',
        'projects/app/docs/setup.md': 'How to run the app.\n',
        'projects/old-site/index.html': '<h1>2025</h1>\n',
        Desktop: null,
        Downloads: null,
      },
      HOME,
    ),
  goals: [{ text: text.goals[0], check: (state) => state.fs.get(`${state.cwd}/brief.md`)?.kind === 'file' }],
  hints: () => [
    { text: text.hints[0], commands: ['pwd', 'ls'] },
    { text: text.hints[1], commands: ['ls projects', 'cd projects', 'ls'] },
    { text: text.hints[2], commands: ['cd projects/website/docs'] },
  ],
  chips: () => ['pwd', 'ls', 'cd ', 'cd ..'],
  focus: (state) => stepToward(state, `${HOME}/projects/website/docs`),
  realWorld: () => text.realWorld,
}
