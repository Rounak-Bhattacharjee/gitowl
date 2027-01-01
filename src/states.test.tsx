import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import page404 from '../404.html?raw'
import index from '../index.html?raw'
import boot from './boot.css?raw'
import { CrashScreen, ErrorBoundary } from './components/ErrorBoundary'
import { TONES } from './components/LevelCard'
import { Piece } from './components/Piece'
import { levelNumber, levels, PUSH_LEVEL } from './levels'
import { LEVEL_ART, NAMED_ART, type Rows } from './pixelArt'
import { canSave } from './progress'
import { isKnownAddress } from './routes'
import { strings } from './strings'

describe('addresses', () => {
  it('knows every screen, every level and the homepage sections', () => {
    const hashes = ['', '#', '#/', '#path', '#how', '#/logbook', '#/learn', '#/learn/faq', '#/privacy', '#/setup/terminal', '#/setup/github/logbook', `#/setup/github/${PUSH_LEVEL.id}`, ...levels.flatMap((level) => [`#/level/${level.id}`, `#/logbook/${level.id}`])]
    for (const hash of hashes) expect(isKnownAddress('/', hash), hash).toBe(true)
  })

  it('turns away anything else, including a level that does not exist', () => {
    const past = Math.max(...levels.map((level) => level.id)) + 1
    for (const hash of [`#/level/${past}`, `#/logbook/${past}`, '#/level/', '#/nope', '#/setup/nope']) expect(isKnownAddress('/', hash), hash).toBe(false)
    for (const path of ['/abc', '/404.html', '/level/1']) expect(isKnownAddress(path, ''), path).toBe(false)
  })
})

describe('dead ends', () => {
  it('shows a way out after a crash', () => {
    expect(ErrorBoundary.getDerivedStateFromError()).toEqual({ failed: true })
    const html = renderToStaticMarkup(<CrashScreen />)
    expect(html).toContain(strings.states.crash.reload)
    expect(html).toContain('href="/"')
  })

  it('gives index.html and 404.html the same first screen', () => {
    const root = (html: string) => html.slice(html.indexOf('<div id="root">'), html.indexOf('</body>'))
    expect(root(page404)).toBe(root(index))
  })

  it('draws the loading screens from the same pictures as the rest of the site', () => {
    const drawn = (rows: Rows) => renderToStaticMarkup(<Piece rows={rows} className="boot-piece" deep={4} />)
    const faces = [...index.matchAll(/<span class="boot-face" data-level="(\d+)">(.*?)<\/span>/g)]
    expect(faces.map(([, level]) => Number(level))).toEqual([1, 3, 7, 8])
    for (const [, level, svg] of faces) {
      expect(svg, `level ${level}`).toBe(drawn(LEVEL_ART[Number(level)]))
      const id = Number(level)
      expect(boot, `level ${level} wears its card's colour`).toMatch(new RegExp(`data-level="${level}"\\] \\{[^}]*var\\(--${TONES[(levelNumber(levels.find((one) => one.id === id)!) - 1) % TONES.length]}-edge\\)`))
    }
    expect(index).toContain(`<span class="state-art" aria-hidden="true">${drawn(NAMED_ART.hourglass)}</span>`)
  })

  it('says when the browser will not keep anything, and leaves nothing behind when it will', () => {
    const kept = new Map<string, string>()
    expect(canSave({ setItem: (key, value) => void kept.set(key, value), removeItem: (key) => void kept.delete(key) })).toBe(true)
    expect(kept.size).toBe(0)
    expect(canSave({ setItem: () => { throw new Error('full') }, removeItem: () => {} })).toBe(false)
  })
})

// Adding a level must not leave a blank or a wrong number somewhere else.
describe('a new level is complete', () => {
  it('has its card tags and its Logbook tip', () => {
    expect(strings.home.path.tags).toHaveLength(levels.length)
    expect(strings.logbook.tips).toHaveLength(levels.length)
  })

  it('has a title that carries the number the player sees', () => {
    for (const level of levels) expect(level.title.startsWith(`Level ${levelNumber(level)}: `), level.title).toBe(true)
  })
})
