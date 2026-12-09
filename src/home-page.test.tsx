import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Home } from './components/Home'
import { fresh, passLevel, setGoals, startLevel, type Progress } from './progress'

const render = (progress: Progress) =>
  renderToStaticMarkup(<Home progress={progress} theme="light" shell="gitbash" onTheme={() => {}} onShell={() => {}} onOpen={() => {}} />)

describe('homepage hero', () => {
  it('shows the sample incident on a first visit', () => {
    const html = render(fresh())
    expect(html).toContain('Sample incident · Level 4')
    expect(html).toContain('class="term-tabs"')
    expect(html).not.toContain('Where you left off')
    expect(html).toContain('Start level 1')
  })

  it('shows where you left off once a level is started', () => {
    let progress = passLevel(startLevel(fresh(), 1, 1), 1, 0)
    progress = setGoals(startLevel(progress, 2, 3), 2, [1], 3)
    const html = render(progress)
    expect(html).toContain('Where you left off · Level 2')
    expect(html).not.toContain('Sample incident')
    expect(html).toContain('Continue level 2')
    expect(html).toContain('1 of 3 goals')
    expect(html.match(/class="is-met"/g)).toHaveLength(1)
    // The second goal was met, not the first.
    expect(html).toMatch(/<li>[^]*?<\/li><li class="is-met">/)
  })

  it('ticks the first N goals for older saves that kept only a count', () => {
    let progress = startLevel(passLevel(startLevel(fresh(), 1, 1), 1, 0), 2, 3)
    progress = { ...progress, levels: { ...progress.levels, 2: { ...progress.levels[2], goalsMet: 2, metGoals: [] } } }
    expect(render(progress).match(/class="is-met"/g)).toHaveLength(2)
  })

  it('goes back to the sample when every level is passed', () => {
    let progress = fresh()
    for (const id of [1, 2, 3, 4, 5, 6, 7, 8]) progress = passLevel(startLevel(progress, id, 1), id, 0)
    const html = render(progress)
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
  it('ends on the dark band with the start button and the footer columns', () => {
    const html = render(fresh())
    expect(html).toContain('class="home-end"')
    expect(html).toContain('class="real-go"')
    expect(html).toContain('More links')
    expect(html).toContain('Stuck? Open an issue')
  })
})
