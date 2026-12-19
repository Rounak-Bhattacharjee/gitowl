import { describe, expect, it } from 'vitest'
import { strings } from '../strings'
import { levels, levelTag } from './index'

const listed = levels.flatMap((level) => (level.forHost ? [level.forHost('github'), level.forHost('gitlab')] : [level]).filter((each) => each.words))

describe('New words in Mia’s note', () => {
  it('are on the levels that bring new words', () => {
    expect([...new Set(listed.map(levelTag))]).toEqual(['1', '3', '6', '7', '8', 'Pro 1', 'Pro 2', 'Pro 3', 'Pro 4', 'Pro 5', 'Pro 6', 'Pro 7', 'Pro 8', 'Pro 9'])
  })

  it('give every word a meaning, once per list', () => {
    for (const words of [...listed.map((level) => level.words!), strings.starter.intro.words(8)]) {
      expect(words.length).toBeGreaterThan(0)
      expect(new Set(words.map(([term]) => term)).size).toBe(words.length)
      for (const [term, meaning] of words) {
        expect(term.trim()).not.toBe('')
        expect(meaning).toMatch(/\.$/)
      }
    }
  })

  it('use the host’s own words', () => {
    for (const level of levels.filter((each) => each.forHost)) {
      expect(JSON.stringify(level.forHost!('gitlab').words ?? [])).not.toMatch(/pull request|GitHub|\bgh\b/)
      expect(JSON.stringify(level.forHost!('github').words ?? [])).not.toMatch(/merge request|GitLab|\bglab\b/)
    }
  })
})
