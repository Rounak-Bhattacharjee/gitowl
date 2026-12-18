import { describe, expect, it } from 'vitest'
import { levels } from '../levels'
import { enter, createSession, setInput } from './session'
import { GIT_SUBCOMMANDS, gitCommands } from './git'
import { addWord, dropWord, nextWords } from './words'

const SHELLS = ['gitbash', 'powershell', 'zsh'] as const

describe('next words', () => {
  it('replaces a half-typed word and drops whole words', () => {
    expect(addWord('git sta', { text: 'status' }).line).toBe('git status ')
    expect(addWord('git commit -m ', { text: '""', type: true })).toEqual({ line: 'git commit -m ""', caret: 15 })
    expect(dropWord('git commit -m "First save"')).toBe('git commit -m ')
    expect(dropWord('ls ')).toBe('')
    expect(GIT_SUBCOMMANDS.length).toBeGreaterThan(0)
  })

  it('offers the pull request and merge request commands one word at a time', () => {
    const state = createSession(levels.find((level) => level.id === 14)!.start('gitbash')).shell
    const next = (line: string) => nextWords(state, line, ['gh pr list', 'glab mr list']).map((word) => word.text)
    expect(next('')).toContain('gh')
    expect(next('gh ')).toEqual(['pr'])
    expect(next('gh pr ').sort()).toEqual(['checks', 'create', 'list', 'merge', 'view'])
    expect(next('gh pr create ')).toEqual(['--fill'])
    expect(next('gh pr merge ')).toEqual(['--merge', '--squash', '--delete-branch'])
    expect(next('gh pr merge --merge ')).toEqual(['--squash', '--delete-branch'])
    expect(next('glab mr create ')).toEqual(['--fill', '--yes'])
    expect(next('glab mr merge --yes ')).toEqual(['--remove-source-branch'])
    expect(next('git push origin ')).toContain('--delete')
    expect(next('git branch ')).toEqual(expect.arrayContaining(['-d', '-D']))
  })

  // Every full answer must be buildable by tapping, apart from free text the player types.
  for (const level of levels) {
    for (const shell of SHELLS) {
      it(`level ${level.id} can be solved by tapping in ${shell}`, () => {
        let session = createSession(level.start(shell, true))
        const typed: string[] = []
        for (const command of level.step(session.shell).commands ?? []) {
          let line = ''
          for (const token of command.match(/"[^"]*"|'[^']*'|\S+/g)!) {
            const words = nextWords(session.shell, line, level.chips(shell))
            const word = words.find((w) => w.text === token || (w.type && token.startsWith('"')))
            if (word && !word.type) line = addWord(line, word).line
            else {
              typed.push(token)
              line = addWord(line, { text: token }).line
            }
          }
          session = enter(setInput(session, line), gitCommands)
        }
        // Only messages, file text, new names and a one-step full path need the keyboard (folders can also be tapped one at a time).
        for (const token of typed) expect(token).toMatch(/^("|'|~\/|[\w][\w./-]*$)/)
      })
    }
  }
})
