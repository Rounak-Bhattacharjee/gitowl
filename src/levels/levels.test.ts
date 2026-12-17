import { describe, expect, it } from 'vitest'
import { gitCommands } from '../engine/git'
import { execute, lineText, type ShellState } from '../engine/shell'
import type { ShellId } from '../engine/types'
import { goalStatus, hintsOf, isSolved, levels, type Level } from '.'
import { l9 } from './l9'
import { l10 } from './l10'
import { l11 } from './l11'
import { TEAM_URLS } from './story'

const GH = TEAM_URLS.github
const GL = TEAM_URLS.gitlab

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

// The Pro levels join `levels` with the set chooser.
const all: readonly Level[] = [...levels, l9, l10, l11]

const level = (id: number) => all.find((each) => each.id === id)!
const after = (level: Level, shell: ShellId, lines: readonly string[]) => play(level.start(shell), lines)
const hints = (level: Level, state: ShellState) => hintsOf(level.step(state))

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
  7: () => [
    ['git switch main', 'git merge pricing'],
    ['git status', 'git checkout main', 'git merge -m "Ship pricing" pricing'],
    // Main into pricing first, then main fast-forwards to it.
    ['git merge --no-edit main', 'git switch main', 'git merge pricing'],
  ],
  8: () => [
    ['gh auth status', 'gh auth login', `git remote add origin ${GH}`, 'git push -u origin newsletter'],
    ['glab auth login', `git remote add origin ${GL}`, 'git remote -v', 'git push --set-upstream origin newsletter'],
    ['gh auth login', 'git remote add team git@github.com:juniper-studio/juniper-bakery.git', 'git push -u team HEAD'],
    // Pushed without -u first, then set the upstream on a second push.
    ['gh auth login', `git remote add origin ${GH}`, 'git push origin newsletter', 'git push -u origin newsletter'],
  ],
  9: (shell) => {
    const ignore = shell === 'powershell' ? 'Add-Content .gitignore ".env"' : 'echo ".env" >> .gitignore'
    return [
      ['git status', ignore, 'git add .', 'git commit -m "Add orders"'],
      ['git add orders.js', 'git commit -m "Add orders"', ignore, 'git add .gitignore', 'git commit -m "Ignore .env"'],
      ['git add .', 'git restore --staged .env', ignore, 'git add .', 'git commit -m "Add orders"'],
      ['git add .', 'git commit -m "Oops"', 'git reset --soft HEAD~1', 'git restore --staged .env', ignore, 'git add .', 'git commit -m "Add orders"'],
    ]
  },
  10: () => [
    [`git clone ${GH}`, 'cd juniper-bakery', 'git switch newsletter'],
    [`git clone ${GL} site`, 'cd site', 'git branch -a', 'git switch -c newsletter origin/newsletter'],
    ['mkdir bakery', 'cd bakery', 'git init', `git remote add origin ${GH}`, 'git fetch', 'git switch newsletter'],
  ],
  11: () => [
    ['git fetch', 'git log --oneline origin/main', 'git diff main origin/main', 'git restore style.css', 'git pull'],
    ['git restore .', 'git pull'],
    ['git diff', 'git restore style.css', 'git fetch', 'git merge origin/main'],
  ],
}

/** Goals already met at the start. Only guard goals ("main is untouched") may be. */
const startStatus: Record<number, boolean[]> = { 5: [false, true], 7: [false, true], 9: [false, false, true] }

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
  7: () => [
    // Merged while still on pricing: "Already up to date", main unchanged.
    { lines: ['git merge pricing'], goals: [false, true] },
    // Merged the wrong way round: pricing gets main, main gets nothing.
    { lines: ['git merge --no-edit main'], goals: [false, true] },
    // Moved main onto pricing instead of merging: the opening hours are gone.
    { lines: ['git switch main', 'git reset --hard pricing'], goals: [false, true] },
    // Shipped the unreviewed newsletter.
    { lines: ['git switch main', 'git reset --hard newsletter'], goals: [false, false] },
  ],
  8: () => [
    // Connected, but the push fails: nobody signed in.
    { lines: [`git remote add origin ${GH}`, 'git push -u origin newsletter'], goals: [true, false] },
    // Signed in to GitHub, but the remote is on GitLab.
    { lines: ['gh auth login', `git remote add origin ${GL}`, 'git push -u origin newsletter'], goals: [true, false] },
    // Pushed without -u: the branch is there, but not linked.
    { lines: ['gh auth login', `git remote add origin ${GH}`, 'git push origin newsletter'], goals: [true, false] },
    // A typo in the address: the repository is not found.
    { lines: ['gh auth login', 'git remote add origin https://github.com/juniper-studio/juniper-bakry.git', 'git push -u origin newsletter'], goals: [false, false] },
    // Pushed main, not the branch Mia asked for.
    { lines: ['gh auth login', `git remote add origin ${GH}`, 'git push -u origin main'], goals: [true, false] },
  ],
  9: (shell) => {
    const ignore = shell === 'powershell' ? 'Add-Content .gitignore ".env"' : 'echo ".env" >> .gitignore'
    return [
      { lines: [ignore], goals: [true, false, true] },
      { lines: ['git add .', 'git commit -m "Add orders"'], goals: [false, false, false] },
      { lines: ['git add .', ignore], goals: [false, false, false] },
      { lines: ['git add .', 'git commit -m "Oops"', ignore, 'git add .', 'git commit -m "Ignore"'], goals: [false, true, false] },
      { lines: ['rm .env', 'git add .', 'git commit -m "Add orders"'], goals: [false, false, true] },
    ]
  },
  10: () => [
    { lines: [`git clone ${GH}`], goals: [true, false] },
    { lines: [`git clone ${GH}`, 'cd juniper-bakery', 'git switch -c newsletter'], goals: [true, false] },
    { lines: ['cd ~', `git clone ${GH}`, 'cd juniper-bakery', 'git switch newsletter'], goals: [false, false] },
    { lines: ['git init'], goals: [false, false] },
  ],
  11: () => [
    { lines: ['git fetch'], goals: [false, false] },
    { lines: ['git restore style.css'], goals: [false, true] },
    { lines: ['git commit -am "test"', 'git pull'], goals: [false, false] },
    { lines: ['git restore style.css', 'git pull', 'echo "body { background: red; }" >> style.css'], goals: [true, false] },
  ],
}

/** More ways testers go off course, on top of the wrong routes above. */
const mistakes: Record<number, (shell: ShellId) => string[][]> = {
  1: () => [['ls', 'cd projects', 'cd old-portfolio'], ['cd Downloads'], ['rm projects/juniper-bakery/docs/brief.md'], ['mv projects/juniper-bakery/docs/brief.md Desktop']],
  2: (shell) => {
    const blank = shell === 'powershell' ? 'ni' : 'touch'
    return [
      ['mv ideas.txt notes', 'cat notes'],
      ['mv ideas.txt note', 'mkdir notes'],
      ['mv brief.md notes'],
      [`${blank} notes`],
      ['mv brief-v2.md brief-final.md', 'mkdir notes'],
      ['mv brief-v2.md notes'],
      ['rm ideas.txt'],
      ['mkdir notes', 'cd notes', `${blank} todo.md`],
      ['mkdir notes', 'cat ideas.txt > notes/ideas.txt'],
      ['mkdir notes', 'mv ideas.txt notes/thoughts.txt'],
      ['mkdir notes', 'echo "buy milk" > notes/todo.md'],
      ['cd ..', 'cd studio-site'],
      ['cd ~'],
    ]
  },
  3: () => [['cd projects', 'git init'], ['cd projects/juniper-bakery/notes', 'git init'], ['cd projects/juniper-bakery', 'git init', 'git add index.html'], ['rm projects/juniper-bakery/menu.js']],
  4: () => [['git add menu.js'], ['git add index.html'], ['cd notes'], ['cd ~'], ['git restore index.html']],
  5: () => [['git branch pricing'], ['git switch -c draft'], ['git add pricing.html'], ['rm pricing.html'], ['cd ~']],
  6: () => [
    ['git reset --hard HEAD~1'],
    ['git branch newsletter', 'git reset --hard HEAD~3'],
    ['git branch newsletter', 'git reset --hard HEAD~1'],
    ['git switch -c signup', 'cd notes'],
    ['git branch signup', 'git reset HEAD~2'],
    ['git branch signup', 'git reset --soft HEAD~2'],
  ],
  7: () => [['git switch main'], ['git switch newsletter'], ['git branch -d pricing'], ['cd ~']],
  8: (shell) => [
    ['git remote add origin https://github.com/juniper-studio/oops.git'],
    ['git remote add origin https://gitlab.com/juniper-studio/oops.git'],
    ['glab auth login'],
    ['gh auth login', `git remote add team ${GL}`],
    shell === 'powershell' ? ['cd ..'] : ['cd ~'],
  ],
  9: (shell) => {
    const ps = shell === 'powershell'
    const ignore = ps ? 'Add-Content .gitignore ".env"' : 'echo ".env" >> .gitignore'
    return [
      ['echo ".env" > .gitignore'],
      ['echo ".env" > .gitignore', 'git add .'],
      ['echo ".env" > .gitignore', 'git add .', 'git commit -m "Oops"'],
      ['echo "env" >> .gitignore'],
      ['echo "*" > .gitignore'],
      ['rm .env'],
      ['git add .', 'git commit -m "Oops"', 'git reset --hard HEAD~1'],
      ['git add .', 'git commit -m "Oops"', 'echo "x" >> orders.js', 'git commit -am "More"'],
      ['git add .', 'git commit -m "Oops"', 'git push'],
      [ignore, 'git add .'],
      ['git switch newsletter'],
      ['git switch -c orders'],
      ['git add -f .env'],
      ['cd ~'],
    ]
  },
  10: (shell) => [
    ['git init'],
    ['cd ~', 'git init'],
    ['cd ~', `git clone ${GH}`],
    [`git clone ${GH}`, `git clone ${GH}`],
    [`git clone ${GH}`, 'cd juniper-bakery', 'git switch -c newsletter', 'git switch main'],
    [`git clone ${GH}`, 'cd juniper-bakery', 'git switch -c newsletter', 'echo "x" >> style.css', 'git commit -am "x"'],
    ['mkdir juniper-bakery', 'cd juniper-bakery', shell === 'powershell' ? 'ni a.txt' : 'touch a.txt', 'cd ..'],
    ['cd ~'],
  ],
  11: () => [
    ['git pull'],
    ['git fetch', 'git pull'],
    ['git add .'],
    ['git commit -am "test"'],
    ['git commit -am "test"', 'git pull --no-rebase'],
    ['git restore style.css', 'git pull', 'echo "body { background: red; }" >> style.css', 'git commit -am "again"'],
    ['git restore style.css', 'echo "note" >> menu.js', 'git commit -am "menu"'],
    ['git switch newsletter'],
    ['git switch -c try'],
    ['git commit -am "test"', 'git push --force'],
    ['cd ~'],
  ],
}

describe.each(all.map((each) => [each.id, each] as const))('level %i', (id, lvl) => {
  it('has the text the screen needs', () => {
    expect(lvl.report.split(/[.!?](\s|$)/).filter((part) => part?.trim()).length).toBeLessThanOrEqual(2)
    expect(lvl.report.split(/\s+/).length).toBeLessThanOrEqual(25)
    expect(lvl.debrief).not.toBe('')
    expect(lvl.goals.length).toBeGreaterThan(0)
    for (const shell of SHELLS) {
      for (const hint of hints(lvl, lvl.start(shell))) expect(hint.text.length).toBeGreaterThan(20)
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

    /** From any state, hint 3 finishes the level; where it lists nothing, the level is over or only Reset level helps. */
    function check(state: ShellState, from: string) {
      const step = lvl.step(state)
      if (!step.commands) {
        expect(step.say, from).toMatch(isSolved(lvl, state) ? /Check it/ : /Reset level/)
        return
      }
      const end = play(state, step.commands)
      expect(end.errors, `${from} => ${step.commands.join(' ; ')}`).toEqual([])
      expect(goalStatus(lvl, end.state), `${from} => ${step.commands.join(' ; ')}`).toEqual(lvl.goals.map(() => true))
    }

    const paths = [...routes[id](shell), ...wrong[id](shell).map(({ lines }) => lines), ...mistakes[id](shell)]

    it('hint 3 finishes the level after every command of every route, right or wrong', () => {
      for (const lines of paths) {
        let state = lvl.start(shell)
        check(state, 'start')
        lines.forEach((line, at) => {
          state = play(state, [line]).state
          check(state, lines.slice(0, at + 1).join(' ; '))
        })
      }
    })

    it('hint 1 notices what has changed', () => {
      const states = [lvl.start(shell), ...paths.map((lines) => after(lvl, shell, lines).state)]
      expect(new Set(states.map((state) => lvl.step(state).say)).size).toBeGreaterThan(1)
    })
  })
})

describe('L2 hints follow what the player is trying', () => {
  const start = () => level(2).start('gitbash')

  it('talks about ideas.txt after an mv, even with earlier goals open', () => {
    const { state } = play(start(), ['mkdir notes'])
    expect(level(2).step(state).say).toContain('README.md')
    expect(level(2).step(state, 'mv ideas.txt note').say).toContain('ideas.txt')
  })

  it('says how to undo an mv that renamed ideas.txt to notes', () => {
    const { state } = play(start(), ['mv ideas.txt notes'])
    const step = level(2).step(state, 'mv ideas.txt notes')
    expect(step.say).toContain('really ideas.txt')
    expect(step.commands?.slice(0, 2)).toEqual(['mv notes ideas.txt', 'mkdir notes'])
  })

  it('lists only what is left', () => {
    const { state } = play(start(), ['mkdir notes', 'echo "Notes" > notes/README.md', 'rm brief.md'])
    expect(level(2).step(state).commands).toEqual(['touch notes/todo.md', 'mv ideas.txt notes/ideas.txt'])
  })
})

describe('levels that start in the home folder', () => {
  it.each([1, 3])('L%i: hint 3 still solves it after the player has wandered into another folder', (id) => {
    for (const shell of ['gitbash', 'powershell', 'zsh'] as const) {
      const lvl = level(id)
      const { state, errors } = after(lvl, shell, ['cd projects', ...(lvl.step(lvl.start(shell)).commands ?? [])])
      expect(errors).toEqual([])
      expect(lvl.goals.every((goal) => goal.check(state))).toBe(true)
    }
  })
})

describe('L8 sign-in', () => {
  it('starts signed out when setup was skipped: the push fails with the real auth error and the hint points back', () => {
    const { state, errors } = after(level(8), 'gitbash', [`git remote add origin ${GH}`, 'git push -u origin newsletter'])
    expect(errors.join(' ')).toContain(`fatal: Authentication failed for '${GH}/'`)
    expect(level(8).step(level(8).start('gitbash')).say).toContain('Get ready for GitHub')
    expect(level(8).step(state).say).toContain('gh auth login')
  })

  it('starts signed in to GitHub when setup was done', () => {
    const { state, errors } = play(level(8).start('gitbash', true), [`git remote add origin ${GH}`, 'git push -u origin newsletter'])
    expect(errors).toEqual([])
    expect(isSolved(level(8), state)).toBe(true)
  })

  it('points GitLab players to glab', () => {
    const { state } = after(level(8), 'gitbash', ['gh auth login', `git remote add origin ${GL}`, 'git push -u origin newsletter'])
    expect(level(8).step(state).say).toContain('glab auth login')
  })

  it('rejects a placeholder address copied from a guide', () => {
    const { state, errors } = after(level(8), 'gitbash', ['git remote add origin <repository-url>'])
    expect(errors.join(' ')).toContain('is a placeholder')
    expect(goalStatus(level(8), state)).toEqual([false, false])
  })

  it('shows the pull request link, since main is already on the team repository', () => {
    const { state } = after(level(8), 'gitbash', ['gh auth login', `git remote add origin ${GH}`])
    const pushed = execute(state, 'git push -u origin newsletter', gitCommands).output.map(lineText)
    expect(pushed).toContain('remote:      https://github.com/juniper-studio/juniper-bakery/pull/new/newsletter')
  })
})

describe('shell differences', () => {
  it('raises a learning point the moment PowerShell bites, and only then', () => {
    const bites = (command: string) => l9.shellNotes!.powershell!.lesson!.after(after(l9, 'powershell', [command]).state, command)
    expect(bites('echo ".env" > .gitignore')).toBe(true)
    expect(bites('Add-Content .gitignore ".env"')).toBe(false)
    expect(bites('git status')).toBe(false)
    const clone = l10.shellNotes!.powershell!.lesson!
    expect(clone.after(after(l10, 'powershell', []).state, 'rm -rf bakery')).toBe(true)
    expect(clone.after(after(l10, 'powershell', []).state, 'rm -Recurse -Force bakery')).toBe(false)
    // -fr fails in PowerShell just the same, so it raises the card and gets the same fix.
    expect(clone.after(after(l10, 'powershell', []).state, 'rm -fr bakery')).toBe(true)
    expect(clone.right('rm -fr bakery')).toEqual(['rm -Recurse -Force bakery'])
  })

  // The structure every learning point must have, for the Pro and Master levels still to come and the Rookie ones later.
  // The facts themselves (what each shell really does) are checked by hand against the real shell before a lesson ships.
  describe.each(levels.flatMap((each) => Object.entries(each.shellNotes ?? {}).map(([shell, note]) => ({ each, shell, lesson: note.lesson! })).filter((row) => row.lesson)))(
    'learning point in level $each.id, $shell',
    ({ lesson }) => {
      it('has every part, names the terminal as the cause, and leaves no placeholder', () => {
        for (const text of [lesson.why, lesson.worked, lesson.other, lesson.otherClean, lesson.example]) {
          expect(text.trim().length).toBeGreaterThan(0)
          expect(text).not.toMatch(/<[a-z-]+>/i)
        }
        expect(lesson.why).toContain('This happens because of your terminal.')
      })
      it('only fires on the mistake, and its fix counts as the right way', () => {
        const fix = lesson.right(lesson.example)
        expect(fix.length).toBeGreaterThan(0)
        expect(fix.every((line) => line.trim().length > 0)).toBe(true)
        expect(lesson.used(lesson.example)).toBe(false)
        expect(fix.some((line) => lesson.used(line))).toBe(true)
      })
    },
  )

  it('a learning point gives back what to type instead, and knows the right way when it sees it', () => {
    const ignore = l9.shellNotes!.powershell!.lesson!
    const clone = l10.shellNotes!.powershell!.lesson!
    expect(ignore.right(ignore.example)).toEqual(['rm .gitignore', 'Add-Content .gitignore ".env"'])
    expect(clone.right('rm -rf juniper-bakery')).toEqual(['rm -Recurse -Force juniper-bakery'])
    expect([ignore.used('Add-Content .gitignore ".env"'), ignore.used('git status')]).toEqual([true, false])
    expect([clone.used('rm -Recurse -Force old'), clone.used('rm -rf old')]).toEqual([true, false])
  })

  it('Pro 1: PowerShell ">" leaves .env listed, the hint says why, and the fix works', () => {
    const { state } = after(l9, 'powershell', ['echo ".env" > .gitignore'])
    expect(execute(state, 'git status', gitCommands).output.map(lineText).join('\n')).toMatch(/\.env$/m)
    const step = l9.step(state)
    expect(step.say).toContain('UTF-16')
    expect(step.commands?.slice(0, 2)).toEqual(['rm .gitignore', 'Add-Content .gitignore ".env"'])
    expect(l9.shellNotes?.gitbash).toBeUndefined()
  })

  it('Pro 2: "rm -rf" in PowerShell is answered with the PowerShell form', () => {
    const { state } = play(l10.start('powershell'), ['git init'])
    expect(l10.step(state, 'rm -rf .git').say).toContain('-Recurse -Force')
  })

  it('L2: touch fails in PowerShell with the real error, and the hint and chip teach New-Item', () => {
    const { state, errors } = after(level(2), 'powershell', ['mkdir notes', 'touch notes/todo.md'])
    expect(errors.join('\n')).toContain('New-Item notes/todo.md')
    expect(goalStatus(level(2), state)[2]).toBe(false)
    expect(level(2).step(play(state, ['echo "Notes" > notes/README.md']).state).how).toContain('New-Item')
    expect(level(2).chips('powershell')).toContain('New-Item ')
    expect(level(2).chips('gitbash')).toContain('touch ')
  })
})
