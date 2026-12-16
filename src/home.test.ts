import { describe, expect, it } from 'vitest'
import { lineText } from './engine/shell'
import { levelCards, sampleRun, splitCommands } from './home'
import { ART, PICTURES, pixelPaths } from './components/PixelIcon'
import { l4 } from './levels/l4'
import { fresh, nextLevel, passLevel, startLevel } from './progress'

describe('level cards', () => {
  it('shows eight playable cards', () => {
    const cards = levelCards(fresh(), 1, 'rookie')
    expect(cards.map((card) => card.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(cards.every((card) => card.playable)).toBe(true)
    expect(cards[0].status).toBe('next')
    expect(cards[1].status).toBe('fresh')
  })

  it('marks done, next and in progress from saved progress', () => {
    let progress = passLevel(startLevel(fresh(), 1, 1), 1, 1)
    progress = startLevel(progress, 3, 2)
    const cards = levelCards(progress, nextLevel(progress, [1, 2, 3, 4, 5, 6]), 'rookie')
    expect(cards[0]).toMatchObject({ status: 'done', stars: 2 })
    expect(cards[1].status).toBe('next')
    expect(cards[2].status).toBe('progress')
  })
})

describe('sample terminals', () => {
  it('runs the real engine in each shell', () => {
    const commands = ['git add index.html style.css', 'git commit -m "Add menu link and styles"']
    for (const shell of ['gitbash', 'powershell', 'zsh'] as const) {
      const text = sampleRun(l4, shell, commands).map(lineText).join('\n')
      expect(text).toContain('Add menu link and styles')
      expect(text).toContain('2 files changed')
    }
  })
})

describe('pixel pictures', () => {
  const all: [string, readonly string[]][] = [...Object.entries(PICTURES), ...Object.entries(ART).map(([id, rows]) => [`level ${id}`, rows] as [string, readonly string[]])]
  it.each(all)('%s is 12 by 12 and uses only . # o w f', (_name, rows) => {
    expect(rows).toHaveLength(12)
    for (const row of rows) expect(row).toMatch(/^[.#owf]{12}$/)
  })

  it('draws each colour as one path of whole cells', () => {
    expect(pixelPaths(['#oo#........', ...Array(11).fill('............')])).toEqual([
      ['#', 'M0 0h1v1h-1zM3 0h1v1h-1z'],
      ['o', 'M1 0h2v1h-2z'],
    ])
  })
})

describe('commands inside a sentence', () => {
  it('marks git commands as code, with their flag and HEAD~n', () => {
    expect(splitCommands('Run git reset --hard HEAD~2 on main.')).toEqual([
      { part: 'Run ', code: false },
      { part: 'git reset --hard HEAD~2', code: true },
      { part: ' on main.', code: false },
    ])
  })

  it('finds more than one command', () => {
    const code = splitCommands('First git branch keep, then git switch keep.').filter((piece) => piece.code)
    expect(code.map((piece) => piece.part)).toEqual(['git branch', 'git switch'])
  })

  it('leaves plain sentences whole', () => {
    expect(splitCommands('Make a branch first.')).toEqual([{ part: 'Make a branch first.', code: false }])
  })
})
