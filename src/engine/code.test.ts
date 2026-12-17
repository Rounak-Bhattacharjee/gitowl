import { describe, expect, it } from 'vitest'
import { createFs, HOME } from './fs'
import { gitCommands } from './git'
import { createSession, enter, setInput } from './session'
import { createShell, execute, lineText } from './shell'

const ROOT = `${HOME}/site`
const state = (shell: 'gitbash' | 'powershell' | 'zsh' = 'gitbash') => createShell(shell, createFs({ 'site/index.html': '<p>Hi</p>\n', 'site/notes/a.txt': 'a\n' }), ROOT)
const code = (line: string, shell: 'gitbash' | 'powershell' | 'zsh' = 'gitbash') => {
  const result = execute(state(shell), line, gitCommands)
  return { open: result.open, text: result.output.map(lineText), failed: result.failed }
}

describe('code <file>', () => {
  it('asks for a file to be opened and prints nothing, as VS Code does', () => {
    for (const shell of ['gitbash', 'powershell', 'zsh'] as const) {
      expect(code('code index.html', shell)).toEqual({ open: `${ROOT}/index.html`, text: [], failed: false })
    }
    expect(code('code notes/a.txt').open).toBe(`${ROOT}/notes/a.txt`)
    expect(code('code ./index.html').open).toBe(`${ROOT}/index.html`)
    expect(code('code -r index.html').open).toBe(`${ROOT}/index.html`)
    expect(code('CODE index.html', 'powershell').open).toBe(`${ROOT}/index.html`)
  })

  it('says in a short gitowl line when it cannot open the thing', () => {
    expect(code('code notes')).toMatchObject({ open: undefined, text: ['gitowl: notes is a folder. code opens one file at a time here.'] })
    expect(code('code missing.html').text).toEqual(['gitowl: there is no file called missing.html here. Check the name with ls.'])
    expect(code('code').text[0]).toContain('Give it a file name')
    expect(code('code index.html notes/a.txt').text).toEqual(['gitowl: code opens one file at a time here.'])
  })

  it('reaches the session, and the next command clears it', () => {
    const typed = enter(setInput(createSession(state()), 'code index.html'), gitCommands)
    expect(typed.opening).toBe(`${ROOT}/index.html`)
    expect(enter(setInput(typed, 'ls'), gitCommands).opening).toBeUndefined()
  })
})
