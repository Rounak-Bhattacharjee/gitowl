import { describe, expect, it } from 'vitest'
import { lineText } from './engine/shell'
import { levelCards, levelToPlay, sampleRun, splitCommands } from './home'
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

describe('the level Play opens', () => {
  const pass = (...ids: number[]) => ids.reduce((old, id) => passLevel(startLevel(old, id, 1), id, 0), fresh())
  const rookie = [1, 2, 3, 4, 5, 6, 7, 8]
  const pro = [9, 10, 11, 12, 13, 14, 15, 16, 17]
  const plays = (progress: ReturnType<typeof fresh>, set: 'rookie' | 'pro') => {
    const { level, crosses, replay } = levelToPlay(progress, set)
    return [level.id, crosses, replay]
  }

  it('is the next one of the set, until the set is finished', () => {
    expect(plays(fresh(), 'rookie')).toEqual([1, false, false])
    expect(plays(pass(1, 2), 'rookie')).toEqual([3, false, false])
    expect(plays(pass(1, 2), 'pro')).toEqual([9, false, false])
  })

  it('leads on to the other set, to the level that is next there', () => {
    expect(plays(pass(...rookie), 'rookie')).toEqual([9, true, false])
    expect(plays(pass(...rookie, 9, 10), 'rookie')).toEqual([11, true, false])
    expect(plays(pass(1, ...pro), 'pro')).toEqual([2, true, false])
  })

  it('goes back to the first level of the set when both are finished', () => {
    expect(plays(pass(...rookie, ...pro), 'rookie')).toEqual([1, false, true])
    expect(plays(pass(...rookie, ...pro), 'pro')).toEqual([9, false, true])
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
