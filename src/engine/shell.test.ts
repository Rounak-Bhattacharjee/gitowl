import { describe, expect, it } from 'vitest'
import { createFs, HOME } from './fs'
import { gitCommands } from './git'
import { parse } from './parse'
import { detectShell, profiles } from './profiles'
import { createShell, execute, lineText, type ShellState } from './shell'
import type { ShellId } from './types'

const tree = { 'project/docs/brief.txt': 'Ship it.\n', 'project/junk.tmp': 'x\n', 'project/draft.md': 'draft\n', 'project/.env': 'A=1\n' }
const start = (shell: ShellId = 'gitbash') => createShell(shell, createFs(tree), `${HOME}/project`)

/** Runs lines in order; returns the final state and the last output as text. */
function run(state: ShellState, ...lines: string[]) {
  let text: string[] = []
  for (const line of lines) {
    const result = execute(state, line)
    state = result.state
    text = result.output.map(lineText)
  }
  return { state, text, fs: state.fs }
}
const file = (state: ShellState, path: string) => {
  const entry = state.fs.get(`${HOME}/project/${path}`)
  return entry?.kind === 'file' ? entry.content : undefined
}
const exists = (state: ShellState, path: string) => state.fs.has(`${HOME}/project/${path}`)

describe('prompts', () => {
  const prompt = (shell: ShellId, cwd: string, branch?: string) => profiles[shell].prompt(cwd, branch).map(lineText)

  it('shows the folder and branch like each real shell', () => {
    expect(prompt('gitbash', `${HOME}/signup`, 'main')).toEqual(['you@PC MINGW64 ~/signup (main)', '$ '])
    expect(prompt('gitbash', HOME)).toEqual(['you@PC MINGW64 ~', '$ '])
    expect(prompt('powershell', `${HOME}/signup`, 'main')).toEqual(['PS C:\\Users\\you\\signup> '])
    expect(prompt('zsh', `${HOME}/signup`, 'main')).toEqual(['you@mac signup % '])
    expect(prompt('zsh', HOME)).toEqual(['you@mac ~ % '])
  })

  it('guesses the shell from the browser', () => {
    expect(detectShell('Mozilla/5.0 (Macintosh)')).toBe('zsh')
    expect(detectShell('Mozilla/5.0 (Windows NT 10.0)')).toBe('gitbash')
  })
})

describe('command not found', () => {
  it.each([
    ['gitbash', 'bash: foo: command not found'],
    ['zsh', 'zsh: command not found: foo'],
    ['powershell', "foo : The term 'foo' is not recognized as the name of a cmdlet, function, script file, or operable program."],
  ] as const)('%s', (shell, message) => {
    expect(run(start(shell), 'foo').text).toEqual([message, 'gitowl simulates git and basic file commands.'])
  })

  it('cls only exists in PowerShell', () => {
    expect(execute(start('powershell'), 'cls').clear).toBe(true)
    expect(execute(start(), 'clear').clear).toBe(true)
    expect(run(start(), 'cls').text[0]).toBe('bash: cls: command not found')
  })

  it('does not treat built-in object names as commands', () => {
    expect(run(start(), 'constructor').text[0]).toBe('bash: constructor: command not found')
    expect(run(start(), '__proto__').text[0]).toBe('bash: __proto__: command not found')
  })
})

describe('moving around', () => {
  it('pwd, cd and ls', () => {
    expect(run(start(), 'pwd').text).toEqual(['/c/Users/you/project'])
    expect(run(start('zsh'), 'pwd').text).toEqual(['/Users/you/project'])
    expect(run(start(), 'cd docs', 'pwd').text).toEqual(['/c/Users/you/project/docs'])
    expect(run(start(), 'cd docs', 'cd ..', 'ls').text).toEqual(['docs/  draft.md  junk.tmp'])
    expect(run(start(), 'ls -a').text).toEqual(['./  ../  .env  docs/  draft.md  junk.tmp'])
    expect(run(start(), 'cd', 'pwd').text).toEqual(['/c/Users/you'])
    expect(run(start(), 'cd docs', 'cd -').state.cwd).toBe(`${HOME}/project`)
    expect(run(start(), 'cd /c/Users/you/project/docs').state.cwd).toBe(`${HOME}/project/docs`)
  })

  it('accepts Windows paths in PowerShell', () => {
    expect(run(start('powershell'), 'cd .\\docs').state.cwd).toBe(`${HOME}/project/docs`)
    expect(run(start('powershell'), 'cd C:\\Users\\you', 'cd..').state.cwd).toBe('/Users')
    expect(run(start('powershell'), 'ls').text.join('\n')).toContain('.env')
  })

  it('prints each shell’s real errors', () => {
    expect(run(start(), 'cd nope').text).toEqual(['bash: cd: nope: No such file or directory'])
    expect(run(start('zsh'), 'cd draft.md').text).toEqual(['cd: not a directory: draft.md'])
    expect(run(start('powershell'), 'cat nope').text).toEqual(["cat : Cannot find path 'C:\\Users\\you\\project\\nope' because it does not exist."])
    expect(run(start(), 'ls -z').text).toEqual(["ls: invalid option -- 'z'"])
  })
})

describe('making, reading and removing files', () => {
  it('mkdir, touch, echo and cat', () => {
    const done = run(start(), 'mkdir notes', 'touch notes/todo.md', 'echo "Standup at 10" > notes/team.md', 'echo Bring coffee >> notes/team.md', 'cat notes/team.md')
    expect(done.text).toEqual(['Standup at 10', 'Bring coffee'])
    expect(file(done.state, 'notes/todo.md')).toBe('')
  })

  it('explains a missing folder when redirecting', () => {
    expect(run(start(), 'echo hi > nope/a.txt').text).toEqual(['bash: nope/a.txt: No such file or directory'])
  })

  it('mv moves into a folder and renames', () => {
    const done = run(start(), 'mkdir notes', 'mv draft.md notes', 'mv notes/draft.md notes/plan.md')
    expect(file(done.state, 'notes/plan.md')).toBe('draft\n')
    expect(exists(done.state, 'draft.md')).toBe(false)
    expect(run(start(), 'mv nope here').text).toEqual(["mv: cannot stat 'nope': No such file or directory"])
    expect(run(start(), 'mv draft.md notes/').text[0]).toContain('cannot move')
    expect(run(start(), 'mv docs docs/inner').text[0]).toContain('subdirectory of itself')
  })

  it('PowerShell mv refuses to overwrite', () => {
    const done = run(start('powershell'), 'mv junk.tmp draft.md')
    expect(done.text).toEqual(['mv : Cannot create a file when that file already exists.'])
    expect(file(done.state, 'draft.md')).toBe('draft\n')
  })

  it('rm removes files, and folders only when asked', () => {
    expect(exists(run(start(), 'rm junk.tmp').state, 'junk.tmp')).toBe(false)
    expect(run(start(), 'rm docs').text).toEqual(["rm: cannot remove 'docs': Is a directory"])
    expect(exists(run(start(), 'rm -rf docs').state, 'docs/brief.txt')).toBe(false)
    expect(run(start(), 'rm -f nope').text).toEqual([])
    expect(run(start('powershell'), 'rm -rf docs').text).toEqual(["rm : A parameter cannot be found that matches parameter name 'rf'."])
    expect(exists(run(start('powershell'), 'rm -r -fo docs').state, 'docs')).toBe(false)
  })

  it('never removes the folder you stand in, or anything above it', () => {
    for (const line of ['rm -rf .', 'rm -rf ..', 'rm -rf ~', 'rm -rf /']) {
      expect(run(start(), line).fs.size).toBe(start().fs.size)
    }
  })

  it('expands * like the shell', () => {
    const done = run(start(), 'rm *.tmp')
    expect(exists(done.state, 'junk.tmp')).toBe(false)
    expect(exists(done.state, 'draft.md')).toBe(true)
    expect(run(start('zsh'), 'rm *.zip').text).toEqual(['zsh: no matches found: *.zip'])
    expect(exists(run(start(), 'rm *').state, '.env')).toBe(true)
  })

  it('PowerShell has no touch, and New-Item works instead', () => {
    expect(run(start('powershell'), 'touch todo.md').text).toEqual([
      "touch : The term 'touch' is not recognized as the name of a cmdlet, function, script file, or operable program.",
      'PowerShell has no touch command. To make an empty file, use: New-Item todo.md',
    ])
    for (const line of ['New-Item todo.md', 'ni todo.md', 'new-item -ItemType File -Path todo.md']) {
      expect(file(run(start('powershell'), line).state, 'todo.md')).toBe('')
    }
    expect(exists(run(start('powershell'), 'ni notes -ItemType Directory').state, 'notes')).toBe(true)
    expect(run(start('powershell'), 'ni draft.md').text[0]).toContain('already exists')
  })
})

describe('parsing is text only', () => {
  it('rejects placeholders copied from a guide', () => {
    expect(run(start(), 'cd <folder-name>').text[0]).toContain('is a placeholder')
    expect(run(start(), 'echo "<repository-url>"').text[0]).toContain('is a placeholder')
    expect(parse('echo "<h1>"', '\\').ok).toBe(true)
  })

  it('handles quotes, operators and unfinished lines', () => {
    expect(file(run(start(), "echo 'a > b' > q.txt").state, 'q.txt')).toBe('a > b\n')
    expect(run(start(), 'ls | cat').text[0]).toContain('one command at a time')
    expect(run(start(), 'mkdir a && cd a').text[0]).toContain('“&&”')
    expect(run(start(), 'echo "oops').text).toEqual(['bash: unexpected EOF while looking for matching `"\''])
    expect(run(start(), 'echo hi >').text[0]).toContain('syntax error')
  })

  it('keeps odd file names as plain names', () => {
    const done = run(start(), 'echo x > __proto__', 'cat __proto__')
    expect(done.text).toEqual(['x'])
  })
})

describe('near misses get one line of advice after the real error', () => {
  const run = (shell: ShellId, line: string) => {
    const result = execute(createShell(shell, createFs({ 'projects/juniper-bakery/brief.md': 'Brief\n' })), line, gitCommands)
    return { ...result, lines: result.output.map(lineText) }
  }

  it('a git command without git', () => {
    expect(run('gitbash', 'status').lines).toEqual(['bash: status: command not found', 'gitowl tip: git commands start with git. Try: git status'])
    expect(run('zsh', 'commit -m "First version"').lines[1]).toBe('gitowl tip: git commands start with git. Try: git commit -m "First version"')
  })

  it('a dash before the git command', () => {
    expect(run('gitbash', 'git -status').lines).toEqual([
      'unknown option: -status',
      'usage: git [-v | --version] [-h | --help] <command> [<args>]',
      'gitowl tip: git commands take no dash. Try: git status',
    ])
    expect(run('gitbash', 'git -x').lines).toHaveLength(2)
  })

  it('cd.. without a space, which PowerShell really does accept', () => {
    expect(run('gitbash', 'cd..').lines).toEqual(['bash: cd..: command not found', 'gitowl tip: put a space after cd. Try: cd ..'])
    const real = run('powershell', 'cd..')
    expect(real.lines).toEqual([])
    expect(real.state.cwd).toBe('/Users')
  })

  it('wrong capitals', () => {
    expect(run('gitbash', 'cd Projects/Juniper-Bakery').lines).toEqual([
      'bash: cd: Projects/Juniper-Bakery: No such file or directory',
      'gitowl tip: gitowl matches capital letters exactly. Try: cd projects/juniper-bakery',
    ])
    expect(run('zsh', 'cat projects/juniper-bakery/Brief.md').lines[1]).toBe('gitowl tip: gitowl matches capital letters exactly. Try: cat projects/juniper-bakery/brief.md')
    expect(run('powershell', 'ls PROJECTS').lines[1]).toBe('gitowl tip: gitowl matches capital letters exactly. Try: ls projects')
  })

  it('says nothing extra when the name is simply wrong, and never writes advice into a file', () => {
    expect(run('gitbash', 'cd nowhere').lines).toHaveLength(1)
    const redirected = run('gitbash', 'cat Projects > out.txt')
    expect(redirected.state.fs.get('/Users/you/out.txt')).toEqual({ kind: 'file', content: '' })
    expect(redirected.lines[1]).toMatch(/^gitowl tip/)
  })
})
