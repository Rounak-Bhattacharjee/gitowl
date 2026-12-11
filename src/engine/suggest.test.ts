import { describe, expect, it } from 'vitest'
import { suggest } from './suggest'

describe('suggest', () => {
  it('turns guesses into the real command', () => {
    expect(suggest('make notes')?.command).toBe('mkdir')
    expect(suggest('mkdr notes')?.command).toBe('mkdir')
    expect(suggest('delete brief.md')?.command).toBe('rm')
    expect(suggest('git comit -m x')?.command).toBe('git commit')
    expect(suggest('git save')?.command).toBe('git commit')
  })
  it('stays quiet for real commands and for nonsense', () => {
    expect(suggest('ls')).toBeUndefined()
    expect(suggest('git status')).toBeUndefined()
    expect(suggest('zzzzzz')).toBeUndefined()
    expect(suggest('')).toBeUndefined()
  })
})
