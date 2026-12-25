import { describe, expect, it } from 'vitest'
import { NAME_MAX, cleanName, earnedSets, pin, setComplete } from './badges'
import { inSet, levels, type SetId } from './levels'
import { exportProgress, fresh, parse, passLevel, type Progress } from './progress'
import { strings } from './strings'
import tokens from './tokens.css?raw'

const passSet = (progress: Progress, set: SetId) => inSet(levels, set).reduce((now, level) => passLevel(now, level.id, 0), progress)

describe('set badges', () => {
  it('are earned only when every level of the set is passed', () => {
    expect(earnedSets(fresh())).toEqual([])
    const [first, ...rest] = inSet(levels, 'rookie')
    const almost = rest.reduce((now, level) => passLevel(now, level.id, 0), fresh())
    expect(setComplete(almost, 'rookie')).toBe(false)
    expect(earnedSets(passLevel(almost, first.id, 2))).toEqual(['rookie'])
    expect(earnedSets(passSet(passSet(fresh(), 'rookie'), 'pro'))).toEqual(['rookie', 'pro'])
  })

  it('come from the passes alone, so earlier finishers and imported files have them', () => {
    expect(earnedSets(parse(exportProgress(passSet(fresh(), 'pro'))))).toEqual(['pro'])
  })

  it('survive broken saved data', () => {
    for (const raw of [null, '', '{', '[]', '{"version":1,"levels":"x"}', '{"version":1,"levels":{"1":null,"2":5}}']) expect(earnedSets(parse(raw))).toEqual([])
  })
})

describe('the name on the post', () => {
  it('keeps letters of any language, numbers and a little punctuation', () => {
    for (const name of ['Asha', 'रौनक', 'Zoë', 'O’Brien', 'محمد', '王小明', 'J. R-2']) expect(cleanName(name)).toBe(name.normalize('NFC'))
  })

  it('drops emoji, symbols, markup and line breaks', () => {
    expect(cleanName('Sam 🎉<b>&"\n')).toBe('Sam b')
  })

  it(`stops at ${NAME_MAX} characters, counting a whole character once`, () => {
    expect(Array.from(cleanName('x'.repeat(40)))).toHaveLength(NAME_MAX)
    expect(Array.from(cleanName('𠀋'.repeat(20)))).toHaveLength(NAME_MAX)
  })

  it('never cuts a letter from its marks', () => {
    const letter = 'कि'
    expect(cleanName(letter.repeat(20))).toBe(letter.repeat(NAME_MAX))
  })

  it('leaves nothing invisible behind a removed emoji', () => {
    expect(cleanName('🥐👩🏽‍🍳 Jo')).toBe('Jo')
    expect(cleanName('❤️ Jo')).toBe('Jo')
  })

  it('has no leading or doubled spaces', () => {
    expect(cleanName('   Mo   Li')).toBe('Mo Li')
  })
})

describe('the pin and its words', () => {
  it('is built once per set and label, then reused, so a shelf redrawn under a sheet does no work', () => {
    expect(pin('pro', 'Pro')).toBe(pin('pro', 'Pro'))
    expect(pin('pro')).toBe(pin('pro'))
    expect(pin('pro')).not.toBe(pin('pro', 'Pro'))
    expect(pin('rookie', 'Rookie')).not.toBe(pin('pro', 'Pro'))
  })
  it('uses only tokens that exist', () => {
    for (const set of ['rookie', 'pro'] as const) {
      const art = pin(set, 'x')
      for (const token of art.shapes.map((shape) => shape.fill)) {
        if (token) expect(tokens).toContain(`${token}:`)
      }
    }
  })

  it('carries the name only when asked', () => {
    expect(pin('pro', 'Pro').name).toBe('Pro')
    expect(pin('pro', 'Pro').shapes.length).toBe(pin('pro').shapes.length + 1)
    expect(pin('pro').name).toBeUndefined()
  })

  it('never names a set in the message, and never says certified', () => {
    for (const words of Object.values(strings.badge.post)) {
      const message = [words.named('Asha'), words.unnamed, words.sub, words.caption].join(' ')
      expect(message).not.toMatch(/rookie|pro\b|certif/i)
    }
  })
})
