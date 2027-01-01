import { describe, expect, it } from 'vitest'
import { resolveTheme } from './progress'
import css from './tokens.css?raw'

const block = (start: string) => css.slice(css.indexOf(start), css.indexOf('color-scheme', css.indexOf(start)))
const read = (text: string) => Object.fromEntries([...text.matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{6})\b/g)].map((m) => [m[1], m[2]]))
const light = read(block(':root {'))
const dark = { ...light, ...read(block(':root[data-theme="dark"]')) }

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)

describe('dark theme tokens', () => {
  // Two sizes once shared the name --fs-band: the later one won, and a small line in every note grew to 72 px.
  it('gives every name one value per theme', () => {
    for (const start of [':root {', ':root[data-theme="dark"]']) {
      const names = [...block(start).replace(/\/\*[^]*?\*\//g, '').matchAll(/(--[\w-]+):/g)].map((m) => m[1])
      expect(names.filter((name, at) => names.indexOf(name) !== at)).toEqual([])
    }
  })

  it.each([
    ['--text', '--bg', 4.5], ['--text-soft', '--surface', 4.5], ['--text-faint', '--surface-2', 4.5],
    ['--act-text', '--act-tint', 4.5], ['--ok-text', '--ok-tint', 4.5], ['--tip-text', '--tip-tint', 4.5], ['--no-text', '--no-tint', 4.5], ['--info-text', '--info-tint', 4.5],
    ['--on-act', '--act', 4.5], ['--bar-text', '--bar-bg', 4.5], ['--term-soft', '--term', 4.5],
    ['--file-css', '--surface', 4.5], ['--file-html', '--surface', 4.5], ['--file-md', '--surface', 4.5],
    ['--sticker-line', '--bg', 3], ['--sticker-line', '--surface-2', 3], ['--focus-ring', '--bg', 3],
    ['--art-1-ink', '--art-1', 3], ['--art-2-ink', '--art-2', 3], ['--art-3-ink', '--art-3', 3], ['--art-4-ink', '--art-4', 3],
    ['--art-5-ink', '--art-5', 3], ['--art-6-ink', '--art-6', 3], ['--art-7-ink', '--art-7', 3], ['--art-8-ink', '--art-8', 3],
  ] as const)('%s on %s is at least %s:1', (fg, bg, min) => {
    expect(ratio(dark[fg], dark[bg])).toBeGreaterThanOrEqual(min)
  })

  it('keeps the offset shadow visible against the page but quieter than the outline', () => {
    expect(ratio(dark['--sticker-shadow'], dark['--bg'])).toBeGreaterThanOrEqual(1.3)
    expect(lum(dark['--sticker-shadow'])).toBeGreaterThan(lum(dark['--bg']))
    expect(lum(dark['--sticker-shadow'])).toBeLessThan(lum(dark['--sticker-line']))
  })

  it('lifts the header bar off the page and keeps light pixel outlines unchanged', () => {
    expect(ratio(dark['--bar-bg'], dark['--bg'])).toBeGreaterThanOrEqual(1.5)
    expect(light['--px-line-mix']).toBeUndefined()
    expect(css).toContain('--px-line-mix: 0%')
  })

  it('is far darker than the light page and does not use pure black or white for the page', () => {
    expect(lum(dark['--bg'])).toBeLessThan(0.03)
    expect(dark['--bg']).not.toBe('#000000')
    expect(ratio(dark['--text'], dark['--bg'])).toBeLessThan(17)
  })
})

describe('the six hues', () => {
  const hex = (from: Record<string, string>, name: string, soft: string) => from[name] ?? from[soft]
  const ART = { gold: 1, blue: 2, green: 3, pink: 4, teal: 5, violet: 8 }
  it.each(Object.entries(ART).flatMap(([hue, art]) => [['light', light, hue, art], ['dark', dark, hue, art]] as const))('%s: text and edges stay readable', (theme, from, hue, art) => {
    const soft = hex(from, `--${hue}-soft`, `--art-${art}`)
    expect(ratio(from['--text'], soft)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(from[`--${hue}-edge`], from['--surface'])).toBeGreaterThanOrEqual(3)
    // the filled row: deep in light, bright in dark
    expect(ratio(from['--on-lit'], from[`--${hue}-${theme === 'light' ? 'edge' : 'fill'}`])).toBeGreaterThanOrEqual(4.5)
  })
})

describe('resolveTheme', () => {
  it('uses the saved pick first, then the system preference', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme(null, true)).toBe('dark')
    expect(resolveTheme(null, false)).toBe('light')
  })
})
