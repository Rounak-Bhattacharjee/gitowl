import { describe, expect, it } from 'vitest'
import { createFs, HOME } from './fs'
import { runFor } from './ci'
import { gitCommands } from './git'
import { createWorld, pullsOf, serverKey, setCheck, teammatePush } from './git/model'
import { setColumns } from './table'
import { createShell, execute, lineText, type ShellState } from './shell'

const HUB = 'https://github.com/juniper-studio/juniper-bakery.git'
const LAB = 'https://gitlab.com/juniper-studio/juniper-bakery.git'
const RIGHT = '<p>Total  $12.00</p>'
const FILES = { 'index.html': '<h1>Juniper</h1>\n' }

function run(state: ShellState, ...typed: string[]) {
  let text: string[] = []
  for (const line of typed) {
    const result = execute(state, line, gitCommands)
    state = result.state
    text = result.output.map(lineText)
  }
  return { state, text }
}

/** Your branch `prices`, pushed, with a request open and a check on the team repository. */
function start(url: string, make: string) {
  let world = createWorld([url])
  world = teammatePush(world, url, 'main', 'First version', FILES)
  world = setCheck(world, url, { name: 'test', file: 'prices.html', line: 3, expected: RIGHT, title: 'the total adds up' })
  let state = createShell('gitbash', createFs({}), HOME, world)
  state = run(state, 'mkdir projects', 'cd projects', `git clone ${url}`, 'cd juniper-bakery').state
  state = run(state, 'git switch -c prices', "echo '<h1>Prices</h1>' > prices.html", "echo '<p>Latte  $4.50</p>' >> prices.html", "echo '<p>Total  $11.50</p>' >> prices.html", 'git add prices.html', 'git commit -m "Add prices"', 'git push -u origin prices').state
  return run(state, make).state
}
const fix = (state: ShellState) =>
  run(state, "echo '<h1>Prices</h1>' > prices.html", "echo '<p>Latte  $4.50</p>' >> prices.html", `echo '${RIGHT}' >> prices.html`, 'git commit -am "Fix the total"', 'git push')

describe('gh pr checks and gh run view', () => {
  const hub = () => start(HUB, 'gh pr create --fill')

  it('shows a failing check, then the log with the line that is wrong', () => {
    const checks = run(hub(), 'gh pr checks')
    expect(checks.text[0]).toBe('Some checks were not successful')
    expect(checks.text.at(-2)).toBe('   NAME  DESCRIPTION  ELAPSED  URL')
    expect(checks.text.at(-1)).toMatch(/^X {2}test {15}12s {6}https:\/\/github\.com\/juniper-studio\/juniper-bakery\/actions\/runs\/\d+\/job\/\d+$/)
    const id = /runs\/(\d+)\//.exec(checks.text.at(-1)!)![1]
    const log = run(checks.state, `gh run view ${id} --log-failed`).text.join('\n')
    expect(log).toContain('prices.html:3')
    expect(log).toContain('expected: <p>Total  $12.00</p>')
    expect(log).toContain('received: <p>Total  $11.50</p>')
  })

  it('turns green after the fix is pushed, with a new run number', () => {
    const before = run(hub(), 'gh pr checks')
    const after = run(fix(before.state).state, 'gh pr checks')
    expect(after.text[0]).toBe('All checks were successful')
    expect(after.text.at(-1)).toMatch(/^✓ {2}test {15}9s {7}https:/)
    expect(after.text.at(-1)).not.toBe(before.text.at(-1))
  })

  it('keeps the short form on a phone', () => {
    const state = hub()
    try {
      setColumns(42)
      const { text } = run(state, 'gh pr checks')
      expect(text.join('\n')).not.toContain('DESCRIPTION')
      expect(text.at(-1)).toMatch(/^X {2}test {2}12s {2}https:/)
      setColumns(50)
      expect(run(state, 'gh pr checks').text.at(-2)).toBe('   NAME  DESCRIPTION  ELAPSED  URL')
    } finally {
      setColumns(undefined)
    }
  })

  it('does not re-run on a commit you have not pushed', () => {
    let state = hub()
    state = run(state, "echo '<h1>Prices</h1>' > prices.html", "echo '<p>Latte  $4.50</p>' >> prices.html", `echo '${RIGHT}' >> prices.html`, 'git commit -am "Fix the total"').state
    expect(run(state, 'gh pr checks').text[0]).toBe('Some checks were not successful')
  })

  it('the failed log of a run that passed is empty, with a note', () => {
    const green = fix(hub()).state
    const id = /runs\/(\d+)\//.exec(run(green, 'gh pr checks').text.at(-1)!)![1]
    const log = run(green, `gh run view ${id} --log-failed`).text.join('\n')
    expect(log).not.toContain('FAIL')
    expect(log).toContain('passed')
  })

  it('needs a run number, and says so when it is wrong', () => {
    expect(run(hub(), 'gh run view --log-failed').text.join('\n')).toContain('run number')
    expect(run(hub(), 'gh run view 123 --log-failed').text.join('\n')).toContain('HTTP 404')
  })

  it('shows the summary of a run without --log-failed, pointing at the log', () => {
    const checks = run(hub(), 'gh pr checks')
    const id = /runs\/(\d+)\//.exec(checks.text.at(-1)!)![1]
    const text = run(checks.state, `gh run view ${id}`).text.join('\n')
    expect(text).toContain(`To see what failed, try: gh run view ${id} --log-failed`)
  })

  it('has nothing to report on a repository without a check', () => {
    let world = createWorld([HUB])
    world = teammatePush(world, HUB, 'main', 'First version', FILES)
    let state = createShell('gitbash', createFs({}), HOME, world)
    state = run(state, 'mkdir projects', 'cd projects', `git clone ${HUB}`, 'cd juniper-bakery', 'git switch -c x', 'echo hi > a.txt', 'git add a.txt', 'git commit -m "A"', 'git push -u origin x', 'gh pr create --fill').state
    expect(run(state, 'gh pr checks').text.join('\n')).toContain("no checks reported on the 'x' branch")
  })

  it('asks you to sign in first, like the rest of gh', () => {
    const state = { ...hub(), git: { ...hub().git, signedIn: new Set<string>() } }
    expect(run(state, 'gh pr checks').text.join('\n')).toContain('gh auth login')
  })

  it('stays on the request: a merged request keeps its last run', () => {
    const merged = run(hub(), 'gh pr merge --merge').state
    expect(pullsOf(merged.git, serverKey(HUB)!)[0].state).toBe('merged')
    expect(run(merged, 'gh pr checks').text[0]).toBe('Some checks were not successful')
  })
})

describe('glab ci status and glab ci trace', () => {
  const lab = () => start(LAB, 'glab mr create --fill --yes')

  it('shows a failed pipeline and the job log with the wrong line', () => {
    const status = run(lab(), 'glab ci status')
    expect(status.text.at(-1)).toBe('Pipeline state: failed')
    const log = run(status.state, 'glab ci trace test').text.join('\n')
    expect(log).toContain('prices.html:3')
    expect(log).toContain('received: <p>Total  $11.50</p>')
    expect(log).toContain('ERROR: Job failed: exit code 1')
  })

  it('accepts the job number as well as its name', () => {
    const status = run(lab(), 'glab ci status')
    const job = runFor(status.state.git, serverKey(LAB)!, 1)!.job
    expect(run(status.state, `glab ci trace ${job}`).text.join('\n')).toContain('FAIL  prices.html')
  })

  it('turns green after the fix is pushed', () => {
    expect(run(fix(lab()).state, 'glab ci status').text.at(-1)).toBe('Pipeline state: success')
  })

  it('asks for the job name, because gitowl cannot ask', () => {
    expect(run(lab(), 'glab ci trace').text.join('\n')).toContain('glab ci trace test')
    expect(run(lab(), 'glab ci trace nope').text.join('\n')).toContain('not found')
  })

  it('says plainly when the branch has no pipeline', () => {
    const state = run(lab(), 'git switch -c other').state
    expect(run(state, 'glab ci status').text).toEqual(['no pipelines found for branch "other"'])
  })

  it('gh and glab are not mixed up', () => {
    expect(run(lab(), 'gh pr checks').text.join('\n')).toContain('GitHub')
    expect(run(start(HUB, 'gh pr create --fill'), 'glab ci status').text.join('\n')).toContain('GitLab')
  })
})
