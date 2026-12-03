import { describe, expect, it } from 'vitest'
import { setInput } from './engine/session'
import type { ShellId } from './engine/types'
import { levels } from './levels'
import { check, createStage, repoSummary, repoView, reset, run, setSession, showHint, splitGoals, type Stage } from './stage'

const SHELLS: ShellId[] = ['gitbash', 'powershell', 'zsh']
const level = (id: number) => levels.find((each) => each.id === id)!
const type = (stage: Stage, ...lines: string[]) => lines.reduce((next, line) => run(setSession(next, setInput(next.session, line))), stage)

describe('stage, played the way the screen plays it', () => {
  for (const shell of SHELLS)
    for (const lvl of levels)
      it(`L${lvl.id} (${shell}): hint 3 solves it, Check it clears it, reset brings back the start`, () => {
        const start = createStage(lvl, shell)
        expect(check(start).checked).toBe('open')
        const solved = type(start, ...(lvl.hints(shell)[2].commands ?? []))
        expect(solved.goals.every(Boolean)).toBe(true)
        expect(check(solved).checked).toBe('clear')
        const again = reset(showHint(solved))
        expect(again.goals).toEqual(start.goals)
        expect(again.session.scrollback).toEqual([])
        expect(again.session.history.length).toBeGreaterThan(0)
        expect(again.hintsShown).toBe(1)
      })

  it('shows at most three hints', () => {
    let stage = createStage(level(1), 'gitbash')
    for (let press = 0; press < 5; press++) stage = showHint(stage)
    expect(stage.hintsShown).toBe(3)
  })

  it('keeps what the last command printed, without the prompt, for the live region', () => {
    expect(type(createStage(level(1), 'gitbash'), 'pwd').said).toBe('/c/Users/you')
    expect(type(createStage(level(1), 'gitbash'), 'cd projects').said).toBe('')
  })

  it('a new command clears the last Check it result', () => {
    const stage = check(createStage(level(1), 'gitbash'))
    expect(type(stage, 'pwd').checked).toBeUndefined()
  })
})

describe('L5 keep rule', () => {
  it('is shown as a rule, not as a task, and never counts as progress', () => {
    const { tasks, keeps } = splitGoals(createStage(level(5), 'gitbash'))
    expect(tasks).toHaveLength(1)
    expect(tasks[0].met).toBe(false)
    expect(keeps).toHaveLength(1)
    expect(keeps[0].met).toBe(true)
  })

  it('breaks when the page is committed on main', () => {
    const stage = type(createStage(level(5), 'gitbash'), 'git add pricing.html', 'git commit -m "Pricing"')
    expect(splitGoals(stage).keeps[0].met).toBe(false)
    expect(check(stage).checked).toBe('open')
  })
})

describe('what changed', () => {
  it('names moves, new files and folders', () => {
    const stage = type(createStage(level(2), 'gitbash'), 'mkdir notes')
    expect(stage.changed).toEqual(['New folder: ~/launch/notes'])
    expect(type(stage, 'cd notes').changed).toEqual(['You moved to ~/launch/notes.'])
  })

  it('names staging, commits and new branches', () => {
    let stage = createStage(level(5), 'gitbash')
    stage = type(stage, 'git switch -c pricing-page')
    expect(stage.changed).toEqual(['New branch: pricing-page', 'You are now on pricing-page.'])
    expect(type(stage, 'git add pricing.html').changed).toEqual(['The staging area changed.'])
    stage = type(stage, 'git add pricing.html', 'git commit -m "Add pricing page"')
    expect(stage.changed).toEqual(['New commit on pricing-page: “Add pricing page”'])
  })

  it('names the first commit as a commit, not as a new branch', () => {
    const stage = type(createStage(level(3), 'gitbash'), 'cd portfolio', 'git init', 'git add .', 'git commit -m "First"')
    expect(stage.changed).toEqual(['New commit on main: “First”'])
  })

  it('is empty after a command that only reads', () => {
    expect(type(createStage(level(4), 'gitbash'), 'git status').changed).toEqual([])
  })
})

describe('repo panel', () => {
  it('lists the folder when there is no repository', () => {
    const view = repoView(createStage(level(1), 'gitbash').session.shell)
    expect(view.kind).toBe('folder')
    expect(repoSummary(view)).toContain('not a git repository')
  })

  it('draws L6 before and after the fix', () => {
    const start = createStage(level(6), 'gitbash')
    const before = repoView(start.session.shell)
    expect(before.kind === 'repo' && before.rows).toEqual([{ branch: 'main', head: true, columns: [0, 1, 2] }])
    const fixed = repoView(type(start, ...(level(6).hints('gitbash')[2].commands ?? [])).session.shell)
    if (fixed.kind !== 'repo') throw new Error('expected a repo')
    expect(fixed.rows.find((row) => row.branch === 'main')!.columns).toEqual([0])
    expect(fixed.rows.find((row) => row.branch !== 'main')!.columns).toEqual([0, 1, 2])
    expect(repoSummary(fixed)).toBe('2 branches, 3 commits, HEAD on main, clean')
  })

  it('shows staged and unstaged files in L4', () => {
    const stage = type(createStage(level(4), 'gitbash'), 'git add index.html')
    const view = repoView(stage.session.shell)
    if (view.kind !== 'repo') throw new Error('expected a repo')
    expect(view.staged).toEqual(['modified: index.html'])
    expect(view.working).toEqual(expect.arrayContaining(['modified: style.css', 'modified: cart.js']))
  })
})
