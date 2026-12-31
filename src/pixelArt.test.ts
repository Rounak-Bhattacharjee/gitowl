import { describe, expect, it } from 'vitest'
import { cutEdge, Piece } from './components/Piece'
import { levels } from './levels'
import { LEVEL_ART, NAMED_ART, STAR_ART } from './pixelArt'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'

describe('the new pictures', () => {
  it('has one for every level', () => {
    expect(Object.keys(LEVEL_ART).map(Number)).toEqual(levels.map((level) => level.id))
  })

  it.each([...Object.entries(LEVEL_ART), ...Object.entries(NAMED_ART)])('%s is 24 by 24 and uses only known colours', (_, rows) => {
    expect(rows).toHaveLength(24)
    for (const row of rows) expect(row).toMatch(/^[#wsodfe.]{24}$/)
  })

  it('draws the star on 11 by 11', () => {
    expect(STAR_ART).toHaveLength(11)
    for (const row of STAR_ART) expect(row).toMatch(/^[#o.]{11}$/)
  })
})

describe('the cut edge around a picture', () => {
  it('grows the shape by one dot on every side', () => {
    expect(cutEdge(['#'])).toEqual(['eee', 'eee', 'eee'])
  })

  it('closes holes, so the page never shows through', () => {
    const ring = ['#####', '#...#', '#...#', '#...#', '#####']
    expect(cutEdge(ring).join('')).not.toContain('.')
  })

  it('is hidden from screen readers', () => {
    expect(renderToStaticMarkup(createElement(Piece, { rows: LEVEL_ART[1], className: 'x' }))).toContain('aria-hidden="true"')
  })
})
