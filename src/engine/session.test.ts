import { describe, expect, it } from 'vitest'
import { complete } from './complete'
import { createFs } from './fs'
import { cancel, clearScreen, createSession, enter, historyDown, historyUp, setInput, type Session } from './session'
import { createShell, lineText } from './shell'

const shell = (id: 'gitbash' | 'powershell' = 'gitbash') =>
  createShell(id, createFs({ 'documents/a.txt': '', 'downloads/b.txt': '', 'My notes.md': '' }))
const typed = (session: Session, ...lines: string[]) => lines.reduce((current, line) => enter(setInput(current, line)), session)
const screen = (session: Session) => session.scrollback.map(lineText)

describe('terminal keys', () => {
  it('Enter echoes the prompt and output into the scrollback', () => {
    expect(screen(typed(createSession(shell()), 'cd documents', 'ls'))).toEqual([
      'you@PC MINGW64 ~',
      '$ cd documents',
      'you@PC MINGW64 ~/documents',
      '$ ls',
      'a.txt',
    ])
  })

  it('Up and Down walk the history and give back the unfinished line', () => {
    let session = setInput(typed(createSession(shell()), 'pwd', 'ls'), 'cd dow')
    session = historyUp(session)
    expect(session.input).toBe('ls')
    session = historyUp(historyUp(session))
    expect(session.input).toBe('pwd')
    session = historyDown(historyDown(session))
    expect(session.input).toBe('cd dow')
  })

  it('Ctrl+C abandons the line', () => {
    const session = cancel(setInput(createSession(shell()), 'rm -rf docu'))
    expect(session.input).toBe('')
    expect(screen(session).at(-1)).toBe('$ rm -rf docu^C')
    expect(session.history).toEqual([])
  })

  it('Ctrl+L and clear empty the screen', () => {
    const session = setInput(typed(createSession(shell()), 'ls'), 'pw')
    expect(screen(clearScreen(session))).toEqual([])
    expect(clearScreen(session).input).toBe('pw')
    expect(screen(typed(session, 'clear'))).toEqual([])
  })
})

describe('Tab completion', () => {
  const tab = (input: string, id: 'gitbash' | 'powershell' = 'gitbash') => complete(shell(id), input, input.length)

  it('completes commands, git subcommands and names', () => {
    expect(tab('mkd').input).toBe('mkdir ')
    expect(tab('git comm').input).toBe('git commit ')
    expect(tab('cd docu').input).toBe('cd documents/')
    expect(tab('cat documents/a').input).toBe('cat documents/a.txt ')
    expect(tab('cat My').input).toBe('cat My\\ notes.md ')
    expect(tab('cd docu', 'powershell').input).toBe('cd documents\\')
  })

  it('completes the shared start, then lists the choices', () => {
    expect(tab('cd d').input).toBe('cd do')
    expect(tab('cd do').choices).toEqual(['documents', 'downloads'])
  })

  it('leaves the line alone when nothing matches, so Tab can move focus', () => {
    expect(tab('')).toEqual({ input: '', cursor: 0, choices: [] })
    expect(tab('cat zzz').input).toBe('cat zzz')
  })

  it('completes in the middle of a line', () => {
    expect(complete(shell(), 'cat doc extra', 7)).toMatchObject({ input: 'cat documents/ extra', cursor: 14 })
  })
})
