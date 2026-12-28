import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Home } from './components/Home'
import { fresh, passLevel, setGoals, startLevel, type Progress } from './progress'

const render = (progress: Progress) =>
  renderToStaticMarkup(<Home progress={progress} theme="light" shell="gitbash" set="rookie" onSet={() => {}} onTheme={() => {}} onShell={() => {}} onOpen={() => {}} />)

describe('homepage hero', () => {
  it('shows the sample incident on a first visit', () => {
    const html = render(fresh())
    expect(html).toContain('Sample incident · Level 4')
    expect(html).toContain('class="term-tabs"')
    expect(html).not.toContain('Where you left off')
    expect(html).toContain('Start level 1')
  })

  it('shows where you left off, with the goal count and the next open goal', () => {
    let progress = passLevel(startLevel(fresh(), 1, 1), 1, 0)
    progress = setGoals(startLevel(progress, 2, 5), 2, [1], 5)
    const html = render(progress)
    expect(html).toContain('Where you left off · Level 2')
    expect(html).not.toContain('Sample incident')
    expect(html).toContain('Continue level 2')
    expect(html).toContain('1 of 5 goals')
    // One goal at a time: the first one still open, not a list.
    expect(html).toContain('Notes set up')
    expect(html).not.toContain('Ideas moved')
  })

  it('names the group of the third goal for older saves that kept only a count of two', () => {
    let progress = startLevel(passLevel(startLevel(fresh(), 1, 1), 1, 0), 2, 5)
    progress = { ...progress, levels: { ...progress.levels, 2: { ...progress.levels[2], goalsMet: 2, metGoals: [] } } }
    const html = render(progress)
    expect(html).toContain('2 of 5 goals')
    expect(html).toContain('Notes set up')
  })

  it('leads on to Pro when Rookie is finished, and goes back to the start when everything is', () => {
    let progress = fresh()
    for (const id of [1, 2, 3, 4, 5, 6, 7, 8]) progress = passLevel(startLevel(progress, id, 1), id, 0)
    let html = render(progress)
    expect(html).toContain('Sample incident')
    expect(html).toContain('Start Pro level 1')
    expect(html).toContain('Play Pro level 1')
    // The level cards still show Rookie, so its count does too.
    expect(html).toContain('8 of 8')
    for (const id of [9, 10, 11, 12, 13, 14, 15, 16, 17]) progress = passLevel(startLevel(progress, id, 1), id, 0)
    html = render(progress)
    expect(html).toContain('Sample incident')
    expect(html).toContain('Replay level 1')
  })
})

describe('phone navigation', () => {
  it('has a second row of section links for phones', () => {
    const html = render(fresh())
    expect(html).toContain('<nav class="home-subnav"')
    expect(html.match(/href="#how"/g)!.length).toBeGreaterThanOrEqual(2)
  })
})

describe('homepage blocks that keep one height', () => {
  it('lays out all three shell runs and shows one, so picking a shell never moves the page', () => {
    const html = render(fresh())
    expect(html.match(/<pre class="mini-term"/g)?.length).toBeGreaterThanOrEqual(3)
    expect(html.match(/<pre class="mini-term" data-hidden="true" aria-hidden="true"/g)).toHaveLength(2)
  })

  it('renders every How it works panel and hides all but the picked one', () => {
    const html = render(fresh())
    expect(html.match(/role="tabpanel"/g)).toHaveLength(4)
    expect(html.match(/data-hidden="true" class="how-panel tone-\d"/g)).toHaveLength(3)
  })
})

describe('homepage ending', () => {
  it('ends on the dark band with the start button and the footer groups', () => {
    const html = render(fresh())
    expect(html).toContain('class="home-end"')
    expect(html).toContain('class="real-go"')
    expect(html).toContain('class="foot-group"')
    expect(html).toContain('href="#how"')
    expect(html).toContain('href="#/learn/faq"')
  })
})
