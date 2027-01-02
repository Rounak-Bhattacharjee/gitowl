import { HintPanel } from './components/HintPanel'
import { LevelNote } from './components/LevelNote'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ClearCard } from './components/ClearCard'
import { Header } from './components/Header'
import { LevelList, LevelSteps } from './components/LevelList'
import { GoalStrip } from './components/GoalStrip'
import { Mission } from './components/Mission'
import { levels } from './levels'
import { createStage } from './stage'
import { emptyRecord } from './progress'

const noop = () => {}
const clear = (hints: number, earned = 75, next = true) =>
  renderToStaticMarkup(
    <ClearCard
      id={3}
      title="Save point"
      takeaway="Check pwd first."
      debrief="Why."
      steps={['Step one', 'Step two']}
      hints={hints}
      earned={earned}
      onClose={noop}
      onReplay={noop}
      onNext={next ? noop : undefined}
    />,
  )

describe('level clear', () => {
  it('shows the stars this run earned, the hints and the XP it paid', () => {
    expect(clear(0, 100)).toContain('No hints')
    expect(clear(0, 100).match(/star is-on/g)).toHaveLength(3)
    expect(clear(0, 100)).toContain('+100 XP')
    expect(clear(2, 50)).toContain('2 hints used')
    expect(clear(2, 50).match(/star is-on/g)).toHaveLength(1)
  })

  it('shows +0 XP on a replay that adds nothing', () => {
    expect(clear(0, 0)).toContain('+0 XP')
  })

  it('offers a retry for 3 stars only when stars are missing', () => {
    expect(clear(1)).toContain('Retry for 3 stars')
    expect(clear(0)).toContain('Play again')
    expect(clear(0)).not.toContain('Retry')
  })

  it('keeps Do it for real on every clear: the takeaway shows, the steps and why sit inside', () => {
    const html = clear(1)
    expect(html).toContain('Do it for real')
    expect(html).toContain('Check pwd first.')
    expect(html).toContain('2 steps on your laptop')
    expect(html).toContain('<li>Step one</li>')
    expect(html).toContain('Why.')
  })

  it('says more are on the way after the last level', () => {
    expect(clear(0, 100, false)).toContain('More are on the way')
    expect(clear(0, 100, false)).not.toContain('Next level')
  })
})

describe('level note', () => {
  const note = (passedStars?: number) => renderToStaticMarkup(<LevelNote number={1} level={levels[0]} title="Where am I?" attempt={2} passedStars={passedStars} onClose={noop} />)

  it('says a passed level is passed and offers to play it again', () => {
    expect(note(3)).toContain('Passed')
    expect(note(3)).toContain('3 of 3 stars')
    expect(note(3)).toContain('Play again')
    expect(note(3)).not.toContain('Attempt')
  })

  it('counts the attempt on a level not passed yet', () => {
    expect(note()).toContain('Attempt 2')
    expect(note()).toContain('Start again')
  })
})

describe('mission band', () => {
  const band = renderToStaticMarkup(<Mission title="Save point" brief="The client sees the site tomorrow." onNote={noop} />)
  it('puts Mia’s note in the title row and the story under it', () => {
    expect(band).toMatch(/<div class="mission-head"><h1[^>]*>Save point<\/h1><button[^>]*class="note-button hit"/)
    expect(band).toContain('<p class="brief">The client sees the site tomorrow.</p>')
  })
})

describe('goal strip', () => {
  const strip = (at: number, met?: boolean) => {
    const stage = createStage(levels[at], 'gitbash')
    return renderToStaticMarkup(<GoalStrip stage={met ? { ...stage, goals: stage.goals.map(() => true) } : stage} />)
  }
  it('names the goals for screen readers, counts them in squares and shows only the next one', () => {
    const html = strip(2)
    expect(html).toContain('<span class="sr-only">Goals</span>')
    expect(html).toContain('<span class="pips" aria-hidden="true"><i class="is-now"></i><i></i></span>')
    expect(html).toContain('>Next goal</span>')
    expect(html).toContain('Goals, 0 of 2 done')
    expect(html).toContain(levels[2].goals[0].text)
    expect(html).not.toContain(levels[2].goals[1].text)
  })
  it('does not count a single goal, and keeps its rule in view', () => {
    const html = strip(4)
    expect(html).not.toContain('class="pips"')
    expect(html).toContain('>Goal</span>')
    expect(html).toContain(levels[4].goals.find((goal) => goal.keep)!.text)
  })
  it('says so when every goal is met', () => {
    expect(strip(2, true)).toContain('All goals met. Check it.')
    expect(strip(2, true)).toContain('goal-strip is-met')
  })
})

describe('command toolbox', () => {
  it('never hands out a solving command', () => {
    for (const level of levels) {
      for (const shell of ['gitbash', 'powershell', 'zsh'] as const) {
        const chips = level.chips(shell)
        expect(chips).not.toContain('git add .')
        expect(chips.some((chip) => /HEAD~|push -u|remote add origin https/.test(chip))).toBe(false)
      }
    }
  })
  it('gives every level a short takeaway', () => {
    for (const level of levels) {
      expect(level.takeaway.endsWith('.')).toBe(true)
      expect(level.takeaway.length).toBeLessThanOrEqual(100)
    }
  })
})

describe('level header and level list', () => {
  const header = (theme: 'light' | 'dark') => renderToStaticMarkup(<Header id={3} xp={175} streak={2} theme={theme} onTheme={noop} />)

  it('uses the dark logo in both themes, because the bar is dark in both', () => {
    expect(header('light')).toContain('src="/logo-dark.webp"')
    expect(header('dark')).toContain('src="/logo-dark.webp"')
  })

  it('shows each level’s status in the level list', () => {
    const records = { 1: { ...emptyRecord(), started: true, passed: true, stars: 2 }, 2: { ...emptyRecord(), started: true } }
    const html = renderToStaticMarkup(<LevelList levels={levels} current={2} records={records} onPick={noop} onClose={noop} />)
    expect(html).toContain('2 of 3 stars')
    expect(html).toContain('In progress')
    expect(html).toContain('1 of 8 done')
  })

  it('offers the FAQ from its "?" and no issue link', () => {
    expect(header('light')).toContain('href="#/learn/faq"')
    expect(header('light')).not.toContain('issues/new')
  })
})

describe('the hint sheet and the goal sheet', () => {
  const hints = [{ text: 'Saved. Press Check it.' }, { text: 'Then act.' }, { text: 'Do this.', commands: ['pwd'] }]
  const sheet = (done: boolean) => renderToStaticMarkup(<HintPanel sheet done={done} hints={hints} shown={3} onNext={noop} onClose={noop} />)

  it('shows only the nudge once every goal is met, with one way out', () => {
    const html = sheet(true)
    expect(html).toContain('Press Check it.')
    expect(html).not.toContain('Previous')
    expect(html).not.toContain('Next hint')
    expect(html).toContain('Back to the level')
  })

  it('walks through the hints while goals are open', () => {
    const html = sheet(false)
    expect(html).toContain('Previous')
    expect(html).toContain('Back to the level')
    expect(html).toContain('<pre>pwd</pre>')
  })

  it('ticks the goals that are met in the note', () => {
    const level = levels[1]
    const html = renderToStaticMarkup(<LevelNote number={1} level={level} title="Tidy up" met={level.goals.map((_, at) => at === 0)} onClose={noop} />)
    expect(html.match(/class="is-met"/g)).toHaveLength(1)
  })
})

describe('the level steps in the bottom bar', () => {
  it('are one stop on the Tab key, not eight', () => {
    const html = renderToStaticMarkup(<LevelSteps levels={levels} current={2} records={{}} onPick={() => {}} onOpen={() => {}} />)
    const steps = html.match(/<button[^>]*class="step [^>]*>/g) ?? []
    expect(steps).toHaveLength(8)
    expect(steps.filter((tag) => tag.includes('tabindex="-1"'))).toHaveLength(7)
    expect(steps.filter((tag) => tag.includes('aria-current="step"') && !tag.includes('tabindex="-1"'))).toHaveLength(1)
  })
})
