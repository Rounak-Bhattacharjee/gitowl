import { describe, expect, it } from 'vitest'
import { createFs, HOME } from './fs'
import { gitCommands } from './git'
import { createWorld } from './git/model'
import { createShell, execute, lineText, type ShellState } from './shell'
import { GH_CODE, GH_USER } from './gh'

const start = (signedIn: boolean) => createShell('gitbash', createFs({}), HOME, createWorld([], signedIn))

function run(state: ShellState, ...typed: string[]) {
  let text: string[] = []
  for (const line of typed) {
    const result = execute(state, line, gitCommands)
    state = result.state
    text = result.output.map(lineText)
  }
  return { state, text }
}

describe('gh auth', () => {
  it('says when you are logged out, and how to log in', () => {
    expect(run(start(false), 'gh auth status').text).toEqual(['You are not logged into any GitHub hosts. To log in, run: gh auth login'])
  })

  it('logs in a made-up account with a fake code, never a password or token', () => {
    const done = run(start(false), 'gh auth login')
    expect([...done.state.git.signedIn]).toEqual(['github.com'])
    expect(done.text).toContain(`! First copy your one-time code: ${GH_CODE}`)
    expect(done.text).toContain(`✓ Logged in as ${GH_USER}`)
    expect(done.text.join('\n')).not.toMatch(/password|paste your token/i)
    expect(run(done.state, 'gh auth status').text[1]).toBe(`  ✓ Logged in to github.com account ${GH_USER} (keyring)`)
  })

  it('logs out', () => {
    const out = run(start(true), 'gh auth logout')
    expect(out.state.git.signedIn.has('github.com')).toBe(false)
    expect(out.state.git.signedIn.has('gitlab.com')).toBe(true)
    expect(run(out.state, 'gh auth logout').text).toEqual(['not logged in to any hosts'])
  })

  it('refuses tokens and commands it does not simulate', () => {
    expect(run(start(false), 'gh auth login --with-token').state.git.signedIn.size).toBe(0)
    expect(run(start(false), 'glab auth login --token abc').text[0]).toContain('never asks for a real token')
    expect(run(start(false), 'gh repo create').text[0]).toBe('unknown command "repo" for "gh"')
    expect(run(start(false), 'gh auth nope').text[0]).toBe('unknown command "nope" for "gh auth"')
  })

  it('unblocks a push that failed for lack of sign-in', () => {
    const url = 'https://github.com/juniper/site.git'
    let state = createShell('gitbash', createFs({ 'site/a.txt': 'a\n' }), `${HOME}/site`, createWorld([url], false))
    state = run(state, 'git init', 'git add .', 'git commit -m "A"', `git remote add origin ${url}`).state
    const failed = run(state, 'git push -u origin main')
    expect(failed.text.at(-1)).toBe(`fatal: Authentication failed for '${url}/'`)
    expect(run(failed.state, 'gh auth login', 'git push -u origin main').text.at(-1)).toBe("branch 'main' set up to track 'origin/main'.")
  })

  it('signs in to one host at a time: gh for GitHub, glab for GitLab', () => {
    const url = 'https://gitlab.com/juniper/site.git'
    let state = createShell('gitbash', createFs({ 'site/a.txt': 'a\n' }), `${HOME}/site`, createWorld([url], false))
    state = run(state, 'git init', 'git add .', 'git commit -m "A"', `git remote add origin ${url}`, 'gh auth login').state
    expect(run(state, 'git push -u origin main').text[0]).toBe('remote: HTTP Basic: Access denied.')
    expect(run(state, 'glab auth status').text[1]).toContain('not logged in')
    const done = run(state, 'glab auth login', 'git push -u origin main')
    expect(done.text.at(-1)).toBe("branch 'main' set up to track 'origin/main'.")
    expect(run(done.state, 'glab auth status').text[1]).toBe(`  ✓ Logged in to gitlab.com as ${GH_USER}`)
  })

  it('works in PowerShell too', () => {
    const state = { ...start(false), shell: 'powershell' as const }
    expect(run(state, 'gh auth login').state.git.signedIn.has('github.com')).toBe(true)
  })
})
