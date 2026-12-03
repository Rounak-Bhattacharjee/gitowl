import { describe, expect, it } from 'vitest'
import { gitCommands } from '../engine/git'
import { execute, lineText, type ShellState } from '../engine/shell'
import type { ShellId } from '../engine/types'
import { goalStatus, isSolved, levels, type Level } from '.'

const SHELLS: ShellId[] = ['gitbash', 'powershell', 'zsh']
const ERROR = /fatal|error|not recognized|no such|cannot|not found|not a git|usage:|is a placeholder/i

/** Types each line in order. Returns the end state and every line of output that looks like an error. */
function play(state: ShellState, lines: readonly string[]) {
  const errors: string[] = []
  for (const line of lines) {
    const result = execute(state, line, gitCommands)
    state = result.state
    const text = result.output.map(lineText).join('\n')
    if (ERROR.test(text)) errors.push(`${line} -> ${text}`)
  }
  return { state, errors }
}

const level = (id: number) => levels.find((each) => each.id === id)!
const after = (level: Level, shell: ShellId, lines: readonly string[]) => play(level.start(shell), lines)

/** Solving routes per level. More than one per level, so the checks judge the result, not the commands. */
const routes: Record<number, (shell: ShellId) => string[][]> = {
  1: () => [
    ['cd projects/juniper-bakery/docs'],
    ['ls', 'cd projects', 'ls', 'cd juniper-bakery', 'ls', 'cd docs'],
    ['cd projects/studio-site/docs', 'ls', 'cd ../../juniper-bakery/docs'],
  ],
  2: (shell) => {
    const blank = shell === 'powershell' ? 'ni notes/todo.md' : 'touch notes/todo.md'
    return [
      ['cat brief.md', 'mkdir notes', 'echo "Team notes" > notes/README.md', blank, 'mv ideas.txt notes/', 'rm brief.md'],
      ['mkdir notes', 'cd notes', blank.replace('notes/', ''), 'echo "Notes for launch" >> README.md', 'mv ../ideas.txt .', 'cd ..', 'rm brief.md'],
      ['rm brief.md', 'mkdir notes', 'mv ideas.txt notes/ideas.txt', 'echo "Read me" > notes/README.md', 'echo "" > notes/todo.md'],
    ]
  },
  3: () => [
    ['cd projects/juniper-bakery', 'git init', 'git add index.html style.css menu.js brief-v2.md notes', 'git commit -m "Start"'],
    ['cd projects', 'cd juniper-bakery', 'git init', 'git add index.html', 'git commit -m "Home page"', 'git add .', 'git commit -m "The rest"'],
  ],
  4: () => [
    ['git status', 'git diff', 'git add index.html style.css', 'git commit -m "Add menu link"'],
    ['git add .', 'git restore --staged menu.js', 'git diff --staged', 'git commit -m "Add menu link"'],
    ['git add index.html', 'git commit -m "Add menu link"', 'git add style.css', 'git commit -m "Style the menu link"'],
  ],
  5: () => [
    ['git branch pricing', 'git switch pricing', 'git add .', 'git commit -m "Add pricing"'],
    ['git checkout -b pricing', 'git add pricing.html', 'git commit -m "Add pricing"', 'git switch main'],
  ],
  6: () => [
    ['git log --oneline', 'git branch signup', 'git reset --hard HEAD~2'],
    ['git switch -c signup', 'git switch main', 'git reset --hard HEAD~2'],
    ['git checkout -b signup', 'git branch -f main HEAD~2'],
  ],
}

/** Goals already met at the start. Only guard goals ("main is untouched") may be. */
const startStatus: Record<number, boolean[]> = { 5: [false, true] }

/** Half-done or wrong routes, with the goals each one should leave unmet (false). */
const wrong: Record<number, (shell: ShellId) => { lines: string[]; goals: boolean[] }[]> = {
  1: () => [
    { lines: ['cd projects/juniper-bakery'], goals: [false] },
    { lines: ['cd projects/studio-site/docs'], goals: [false] },
  ],
  2: (shell) => {
    const blank = shell === 'powershell' ? 'New-Item notes/todo.md' : 'touch notes/todo.md'
    const rest = ['mkdir notes', 'echo "Notes" > notes/README.md', blank, 'mv ideas.txt notes']
    return [
      // Deleted the current brief instead of the old one.
      { lines: [...rest, 'rm brief-v2.md'], goals: [true, true, true, true, false] },
      // Deleted both.
      { lines: [...rest, 'rm brief.md brief-v2.md'], goals: [true, true, true, true, false] },
      // Wrote tasks into the file that should stay blank, and left ideas.txt where it was.
      { lines: ['mkdir notes', 'echo "x" > notes/README.md', 'echo "buy milk" > notes/todo.md', 'rm brief.md'], goals: [true, true, false, false, true] },
      // An empty README is not a note.
      { lines: ['mkdir notes', blank, blank.replace('todo', 'README')], goals: [true, false, true, false, false] },
    ]
  },
  3: () => [
    // git init in the home folder tracks everything, and the project never gets its own repository.
    { lines: ['git init', 'git add .', 'git commit -m "Everything"'], goals: [false, false] },
    // Right folder, but a repository was also started in home.
    { lines: ['git init', 'cd projects/juniper-bakery', 'git init', 'git add .', 'git commit -m "Start"'], goals: [false, true] },
    // A repository in projects, one level too high.
    { lines: ['cd projects', 'git init', 'git add .', 'git commit -m "Start"'], goals: [false, false] },
    // Repository but no commit.
    { lines: ['cd projects/juniper-bakery', 'git init', 'git add .'], goals: [true, false] },
    // Only one file committed.
    { lines: ['cd projects/juniper-bakery', 'git init', 'git add index.html', 'git commit -m "Home"'], goals: [true, false] },
  ],
  4: () => [
    // Everything committed, unfinished line included.
    { lines: ['git add .', 'git commit -m "Cart"'], goals: [true, false] },
    { lines: ['git commit -am "Cart"'], goals: [true, false] },
    // Only one of the two finished files.
    { lines: ['git add index.html', 'git commit -m "Link"'], goals: [false, true] },
    // Right commit, but the unfinished work was thrown away.
    { lines: ['git add index.html style.css', 'git commit -m "Cart"', 'git restore menu.js'], goals: [true, false] },
  ],
  5: () => [
    // Committed straight onto main.
    { lines: ['git add pricing.html', 'git commit -m "Pricing"'], goals: [false, false] },
    // Committed on main, then made the branch: the branch has it, but so does main.
    { lines: ['git add .', 'git commit -m "Pricing"', 'git switch -c pricing'], goals: [true, false] },
    // Branch made, nothing committed.
    { lines: ['git switch -c pricing'], goals: [false, true] },
  ],
  6: () => [
    // Reset without a branch first: the signup commits are lost.
    { lines: ['git reset --hard HEAD~2'], goals: [false, true] },
    // Soft and mixed resets move main but leave the signup changes sitting on it.
    { lines: ['git branch signup', 'git reset --soft HEAD~2'], goals: [true, false] },
    { lines: ['git branch signup', 'git reset HEAD~2'], goals: [true, false] },
    // Branch made, main never moved.
    { lines: ['git switch -c signup'], goals: [true, false] },
  ],
}

describe.each(levels.map((each) => [each.id, each] as const))('level %i', (id, lvl) => {
  it('has the text the screen needs', () => {
    expect(lvl.report.split(/[.!?](\s|$)/).filter((part) => part?.trim()).length).toBeLessThanOrEqual(2)
    expect(lvl.report.split(/\s+/).length).toBeLessThanOrEqual(25)
    expect(lvl.debrief).not.toBe('')
    expect(lvl.goals.length).toBeGreaterThan(0)
    for (const shell of SHELLS) {
      expect(lvl.hints(shell)).toHaveLength(3)
      expect(lvl.chips(shell).length).toBeGreaterThan(0)
      expect(lvl.realWorld(shell).length).toBeGreaterThan(0)
    }
  })

  describe.each(SHELLS)('in %s', (shell) => {
    it('starts with no goal met, except guard goals', () => {
      expect(goalStatus(lvl, lvl.start(shell))).toEqual(startStatus[id] ?? lvl.goals.map(() => false))
    })

    it('starts fresh every time', () => {
      const first = after(lvl, shell, routes[id](shell)[0]).state
      expect(isSolved(lvl, first)).toBe(true)
      expect(isSolved(lvl, lvl.start(shell))).toBe(false)
    })

    it.each(routes[id](shell).map((lines, index) => [index + 1, lines] as const))('route %i passes', (_, lines) => {
      const { state, errors } = after(lvl, shell, lines)
      expect(errors).toEqual([])
      expect(goalStatus(lvl, state)).toEqual(lvl.goals.map(() => true))
    })

    it.each(wrong[id](shell).map((each) => [each.lines.join(' ; '), each] as const))('fails after: %s', (_, { lines, goals }) => {
      expect(goalStatus(lvl, after(lvl, shell, lines).state)).toEqual(goals)
    })

    it('hints 1 and 2 run cleanly in order without giving the level away', () => {
      const [first, second] = lvl.hints(shell)
      const { state, errors } = after(lvl, shell, [...(first.commands ?? []), ...(second.commands ?? [])])
      expect(errors).toEqual([])
      expect(isSolved(lvl, state)).toBe(false)
    })

    it('hint 1 fits where the player stands: at the start, after each wrong route, and once solved', () => {
      const nudge = lvl.nudge
      if (!nudge) throw new Error('every level has a state-aware hint 1')
      const states = [lvl.start(shell), ...wrong[id](shell).map(({ lines }) => after(lvl, shell, lines).state), after(lvl, shell, routes[id](shell)[0]).state]
      const said = states.map((state) => nudge(state))
      for (const text of said) expect(text.length).toBeGreaterThan(20)
      // A wrong route never gets the same words as a fresh start: the hint has noticed something.
      expect(new Set(said).size).toBeGreaterThan(1)
    })

    it('hint 3 solves the level from the start', () => {
      const { state, errors } = after(lvl, shell, lvl.hints(shell)[2].commands ?? [])
      expect(errors).toEqual([])
      expect(isSolved(lvl, state)).toBe(true)
    })
  })
})

describe('shell differences', () => {
  it('L2: touch fails in PowerShell with the real error, and the hint and chip teach New-Item', () => {
    const { state, errors } = after(level(2), 'powershell', ['mkdir notes', 'touch notes/todo.md'])
    expect(errors.join('\n')).toContain('New-Item notes/todo.md')
    expect(goalStatus(level(2), state)[2]).toBe(false)
    expect(level(2).hints('powershell')[1].text).toContain('New-Item')
    expect(level(2).chips('powershell')).toContain('New-Item ')
    expect(level(2).chips('gitbash')).toContain('touch ')
  })
})
