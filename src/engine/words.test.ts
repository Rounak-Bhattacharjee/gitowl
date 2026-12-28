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

  it('offers add and commit once there is something to save, and code for a file in conflict', () => {
    const level = levels.find((one) => one.id === 12)!
    let session = createSession(level.start('gitbash'))
    const next = (line: string) => nextWords(session.shell, line, level.chips('gitbash')).map((word) => word.text)
    const run = (line: string) => (session = enter(setInput(session, line), gitCommands))
    expect(next('git ')).not.toContain('commit')
    run('echo "<p>Hours: 8 to 4</p>" >> index.html')
    expect(next('git ').slice(0, 2)).toEqual(['add', 'commit'])
    expect(next('git commit ')).toEqual(['-m', '-am'])
    expect(next('')).not.toContain('code')
    run('git commit -am "Add hours"')
    expect(next('git ')).not.toContain('commit')
    run('git pull --no-rebase')
    expect(next('')[0]).toBe('code')
    expect(next('code ')).toEqual(['index.html'])
    expect(next('git ').slice(0, 2)).toEqual(['add', 'commit'])
    run('git add index.html')
    expect(next('')).not.toContain('code')
    expect(next('git ')).toContain('commit')
    run('git commit -m "Merge"')
    expect(next('git ')).not.toContain('commit')
  })

  it('does not lead with add and commit where the stray change is to be undone', () => {
    const level = levels.find((one) => one.id === 11)!
    const words = nextWords(createSession(level.start('gitbash')).shell, 'git ', level.chips('gitbash')).map((word) => word.text)
    expect(words).toEqual(['status', 'fetch', 'log', 'diff', 'restore', 'pull', 'add', 'commit'])
  })

  it('keeps the order of a level that plans add and commit itself', () => {
    const level = levels.find((one) => one.id === 4)!
    const words = nextWords(createSession(level.start('gitbash')).shell, 'git ', level.chips('gitbash')).map((word) => word.text)
    expect(words).toEqual(['status', 'diff', 'add', 'restore', 'commit'])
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
