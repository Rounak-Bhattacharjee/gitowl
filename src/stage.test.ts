import { describe, expect, it } from 'vitest'
import { createFs, HOME } from './engine/fs'
import { gitCommands } from './engine/git'
import { createWorld, teammatePush } from './engine/git/model'
import { setInput } from './engine/session'
import { createShell, execute, type ShellState } from './engine/shell'
import type { ShellId } from './engine/types'
import { levels } from './levels'
import { check, createStage, describeChanges, hintsSpent, dismiss, hintFocus, pillRows, repoSummary, repoView, reset, run, setSession, showHint, splitGoals, justFinished, typedThisRun, viewFor, type Stage, type TreeNode } from './stage'

const SHELLS: ShellId[] = ['gitbash', 'powershell', 'zsh']
const level = (id: number) => levels.find((each) => each.id === id)!
const type = (stage: Stage, ...lines: string[]) => lines.reduce((next, line) => run(setSession(next, setInput(next.session, line))), stage)

describe('stage, played the way the screen plays it', () => {
  for (const shell of SHELLS)
    for (const lvl of levels)
      it(`L${lvl.id} (${shell}): hint 3 solves it, Check it clears it, reset brings back the start`, () => {
        const start = createStage(lvl, shell)
        expect(check(start).checked).toBe('open')
        const solved = type(start, ...(lvl.step(start.session.shell).commands ?? []))
        expect(solved.goals.every(Boolean)).toBe(true)
        expect(check(solved).checked).toBe('clear')
        const again = reset(showHint(solved))
        expect(again.goals).toEqual(start.goals)
        expect(again.session.scrollback).toEqual(start.session.scrollback)
        expect(again.session.history.length).toBeGreaterThan(0)
        expect(again.hintsShown).toBe(1)
      })

  it('shows at most three hints', () => {
    let stage = createStage(level(1), 'gitbash')
    for (let press = 0; press < 5; press++) stage = showHint(stage)
    expect(stage.hintsShown).toBe(3)
  })

  it('hints opened after the level is cleared cost nothing', () => {
    const solved = check(type(createStage(level(1), 'gitbash'), 'cd projects/juniper-bakery/docs'))
    expect(solved.checked).toBe('clear')
    expect(hintsSpent(solved)).toBe(0)
    // Back to the terminal, then a hint, then Check it again.
    const later = check(showHint(dismiss(solved)))
    expect(later.hintsShown).toBe(1)
    expect(hintsSpent(later)).toBe(0)
    // Free as soon as every goal is met, before Check it.
    const met = type(createStage(level(1), 'gitbash'), 'cd projects/juniper-bakery/docs')
    expect(hintsSpent(showHint(showHint(met)))).toBe(0)
    // Undoing a goal makes hints count again.
    expect(hintsSpent(showHint(type(met, 'cd ..')))).toBe(1)
    // A hint taken before the clear still counts.
    const hinted = check(type(showHint(createStage(level(1), 'gitbash')), 'cd projects/juniper-bakery/docs'))
    expect(hintsSpent(showHint(hinted))).toBe(1)
    // Not cleared yet: the hint counts.
    expect(hintsSpent(showHint(createStage(level(1), 'gitbash')))).toBe(1)
  })

  it('keeps what the last command printed, without the prompt, for the live region', () => {
    expect(type(createStage(level(1), 'gitbash'), 'pwd').said).toBe('/c/Users/you')
    expect(type(createStage(level(1), 'gitbash'), 'cd projects').said).toBe('')
  })

  it('a new command clears the last Check it result', () => {
    const stage = check(createStage(level(1), 'gitbash'))
    expect(type(stage, 'pwd').checked).toBeUndefined()
  })

  it('asks before Reset only when this run has something typed', () => {
    const start = createStage(level(1), 'gitbash')
    expect(typedThisRun(start)).toBe(false)
    const typed = type(start, 'ls')
    expect(typedThisRun(typed)).toBe(true)
    const again = reset(typed)
    expect(again.session.history).toEqual(['ls'])
    expect(typedThisRun(again)).toBe(false)
    expect(typedThisRun(type(again, 'pwd'))).toBe(true)
  })

  it('starts and resets level 8 with the saved practice sign-in', () => {
    const signedIn = createStage(level(8), 'powershell', true)
    expect(type(signedIn, 'gh auth status').said).toContain('Logged in to github.com')
    expect(type(reset(type(signedIn, 'gh auth logout')), 'gh auth status').said).toContain('Logged in to github.com')

    const skipped = createStage(level(8), 'gitbash')
    expect(type(skipped, 'gh auth status').said).toContain('not logged into')
    expect(type(reset(type(skipped, 'gh auth login')), 'gh auth status').said).toContain('not logged into')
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
    expect(stage.changed).toEqual(['New folder: ~/projects/juniper-bakery/notes'])
    expect(type(stage, 'cd notes').changed).toEqual(['You moved to ~/projects/juniper-bakery/notes.'])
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

describe('visual panel', () => {
  const repo = (stage: Stage) => {
    const view = repoView(stage.session.shell)
    if (view.kind !== 'repo') throw new Error('expected a repo')
    return view
  }
  const folder = (stage: Stage) => {
    const view = repoView(stage.session.shell)
    if (view.kind !== 'folder') throw new Error('expected a folder map')
    return view.tree
  }
  const find = (node: TreeNode, name: string): TreeNode | undefined =>
    node.name === name ? node : node.children.map((child) => find(child, name)).find(Boolean)

  it('maps folders, closed until the player opens them', () => {
    const tree = folder(createStage(level(1), 'gitbash'))
    expect(tree.name).toBe('~')
    expect(tree.here).toBe(true)
    expect(tree.children.map((child) => child.name)).toEqual(['Desktop', 'Downloads', 'projects'])
    expect(find(tree, 'projects')!.open).toBe(false)
    expect(find(tree, 'juniper-bakery')!.open).toBe(false)
    expect(find(tree, 'juniper-bakery')!.children.length).toBeGreaterThan(0)
  })

  it('moves "you are here" on cd and opens only the folders on the way', () => {
    const tree = folder(type(createStage(level(1), 'gitbash'), 'cd projects/juniper-bakery'))
    expect(tree.here).toBe(false)
    expect(find(tree, 'juniper-bakery')!.here).toBe(true)
    expect(find(tree, 'juniper-bakery')!.open).toBe(true)
    expect(find(tree, 'studio-site')!.open).toBe(false)
    expect(find(tree, 'docs')!.dir).toBe(true)
  })

  it('marks what the last command made or changed', () => {
    const stage = type(createStage(level(2), 'gitbash'), 'mkdir notes', 'mv ideas.txt notes')
    expect(stage.fresh).toEqual(['/Users/you/projects/juniper-bakery/notes/ideas.txt'])
  })

  it('moves files between the three git zones', () => {
    let stage = createStage(level(4), 'gitbash')
    expect(repo(stage).working.filter((file) => file.kind !== 'clean')).toEqual([
      { path: 'index.html', kind: 'modified' },
      { path: 'menu.js', kind: 'modified' },
      { path: 'style.css', kind: 'modified' },
    ])
    expect(repo(stage).working).toContainEqual({ path: 'notes/README.md', kind: 'clean' })
    stage = type(stage, 'git add index.html')
    expect(repo(stage).staged).toEqual([{ path: 'index.html', kind: 'modified' }])
    expect(repo(stage).working.find((file) => file.path === 'index.html')!.kind).toBe('clean')
    expect(repo(type(stage, 'git restore --staged index.html')).staged).toEqual([])
    stage = type(stage, 'git commit -m "Home"')
    expect(repo(stage).staged).toEqual([])
    expect(repo(stage).commits.at(-1)!.subject).toBe('Home')
  })

  it('shows untracked files as untracked', () => {
    expect(repo(createStage(level(5), 'gitbash')).working).toContainEqual({ path: 'pricing.html', kind: 'untracked' })
  })

  it('draws L6 history once, with a fork row after the fix', () => {
    const start = createStage(level(6), 'gitbash')
    const before = repo(start)
    // First version, menu, pricing (its own branch), then the two newsletter commits on main.
    expect(before.commits.map((commit) => [commit.col, commit.row])).toEqual([[0, 0], [1, 0], [2, 1], [3, 0], [4, 0]])
    expect(before.lanes.map((lane) => [lane.branch, lane.head, lane.tip])).toEqual([
      ['main', true, { col: 4, row: 0 }],
      ['pricing', false, { col: 2, row: 1 }],
    ])
    const fixed = repo(type(start, ...(level(6).step(level(6).start('gitbash')).commands ?? [])))
    expect(fixed.commits.map((commit) => [commit.col, commit.row])).toEqual([[0, 0], [1, 0], [2, 2], [3, 1], [4, 1]])
    expect(fixed.edges).toContainEqual({ from: { col: 1, row: 0 }, to: { col: 3, row: 1 } })
    expect(fixed.lanes.map((lane) => [lane.branch, lane.tip])).toEqual([
      ['main', { col: 1, row: 0 }],
      ['newsletter', { col: 4, row: 1 }],
      ['pricing', { col: 2, row: 2 }],
    ])
    expect(repoSummary(fixed)).toBe('3 branches, 5 commits, HEAD on main, clean')
  })

  it('lights a spot in the picture once a hint is shown', () => {
    const l1 = createStage(level(1), 'gitbash')
    expect(hintFocus(l1)).toEqual([])
    expect(hintFocus(showHint(l1))).toEqual(['/Users/you/projects'])
    expect(hintFocus(showHint(type(l1, 'cd projects/studio-site')))).toEqual(['/Users/you/projects/juniper-bakery'])
    expect(hintFocus(showHint(createStage(level(4), 'gitbash')))).toContain('zone:working')
    expect(hintFocus(showHint(type(createStage(level(4), 'gitbash'), 'git add .')))).toContain('zone:staging')
    for (const lvl of levels) expect(hintFocus(showHint(createStage(lvl, 'gitbash'))).length).toBeGreaterThan(0)
  })
})

describe('goal pills', () => {
  for (const lvl of levels)
    it(`L${lvl.id} shows one to three pills that cover every goal once`, () => {
      expect(lvl.pills.length).toBeGreaterThanOrEqual(1)
      expect(lvl.pills.length).toBeLessThanOrEqual(3)
      expect(lvl.pills.flatMap((pill) => pill.goals)).toEqual(lvl.goals.map((_, index) => index))
    })

  it('ticks a grouped pill only when all its goals are met', () => {
    const start = createStage(level(2), 'gitbash')
    const half = type(start, 'mkdir notes', 'echo "x" > notes/README.md')
    expect(pillRows(half).map((pill) => pill.met)).toEqual([false, false, false])
    expect(pillRows(type(half, 'touch notes/todo.md')).map((pill) => pill.met)).toEqual([true, false, false])
  })

  it('marks the L5 keep rule', () => {
    expect(pillRows(createStage(level(5), 'gitbash')).map((pill) => [pill.keep, pill.met])).toEqual([[false, false], [true, true]])
  })

  it('Keep going puts the result away', () => {
    expect(dismiss(check(createStage(level(1), 'gitbash'))).checked).toBeUndefined()
  })
})

describe('picture inside a repository', () => {
  const repo = (stage: Stage) => {
    const view = repoView(stage.session.shell)
    if (view.kind !== 'repo') throw new Error('expected a repo')
    return view
  }

  it('maps the folder with each file’s state', () => {
    const view = repo(type(createStage(level(4), 'gitbash'), 'git add index.html'))
    const find = (node: TreeNode, name: string): TreeNode | undefined =>
      node.name === name ? node : node.children.map((child) => find(child, name)).find(Boolean)
    expect(find(view.tree, 'juniper-bakery')!.here).toBe(true)
    expect(['index.html', 'menu.js', 'brief-v2.md'].map((name) => find(view.tree, name)!.state)).toEqual(['staged', 'changed', 'saved'])
    expect(find(view.tree, 'notes')!.state).toBeUndefined()
  })

  it('lists the commits of the branch you are on, newest first', () => {
    const start = createStage(level(6), 'gitbash')
    expect(repo(start).log.map((commit) => commit.subject)).toEqual(['Add newsletter form', 'Add newsletter styles', 'Add menu link and styles', 'First version'])
    expect(repo(type(start, 'git switch pricing')).log[0].subject).toBe('Add pricing page')
  })

  it('opens the view a hint points at', () => {
    expect(viewFor('zone:staging', true)).toBe('repo')
    expect(viewFor('branch:main', true)).toBe('graph')
    expect(viewFor('/Users/you/projects', false)).toBe('folder')
  })
})

describe('the yellow lines', () => {
  const typed = (stage: Stage, line: string, nudges: boolean) => run(setSession(stage, setInput(stage.session, line)), nudges)
  const said = (stage: Stage) => JSON.stringify(stage.session.scrollback)

  it('suggests the command that was probably meant, right away, and only when asked for', () => {
    const start = createStage(level(2), 'gitbash')
    expect(said(typed(start, 'make notes', true))).toContain('Try mkdir')
    expect(said(typed(start, 'mkdr notes', true))).toContain('Try mkdir')
    expect(said(typed(start, 'make notes', false))).not.toContain('Try mkdir')
  })

  it('says what to do next after two other errors in a row', () => {
    let stage = createStage(level(2), 'gitbash')
    stage = typed(typed(stage, 'cat nothing.txt', true), 'cat other.txt', true)
    expect(said(stage)).toContain('Stuck?')
    expect(stage.session.misses).toBe(2)
  })

  it('counts again from zero after a command that works', () => {
    let stage = createStage(level(2), 'gitbash')
    stage = typed(typed(stage, 'cat nothing.txt', true), 'ls', true)
    expect(stage.session.misses).toBe(0)
    stage = typed(stage, 'cat nothing.txt', true)
    expect(said(stage)).not.toContain('Stuck?')
  })
})

describe('the move that meets the last goal', () => {
  it('is only the command that takes the level from open to every goal met', () => {
    const start = createStage(level(1), 'gitbash')
    expect(justFinished(start, start)).toBe(false)
    const walking = type(start, 'cd projects')
    expect(justFinished(start, walking)).toBe(false)
    const done = type(walking, 'cd juniper-bakery', 'cd docs')
    expect(justFinished(walking, done)).toBe(true)
    // Another command after it is not "just finished" again.
    expect(justFinished(done, type(done, 'pwd'))).toBe(false)
  })
})

describe('the picture with a teammate and ignored files', () => {
  const URL = 'https://github.com/you/signup.git'
  const run = (state: ShellState, ...lines: string[]) => lines.reduce((next, line) => execute(next, line, gitCommands).state, state)
  const view = (state: ShellState) => {
    const seen = repoView(state)
    if (seen.kind !== 'repo') throw new Error('not a repository')
    return seen
  }
  const pushed = () => {
    const start = createShell('gitbash', createFs({ 'signup/index.html': '<h1>Hi</h1>\n' }), `${HOME}/signup`, createWorld([URL]))
    const state = run(start, 'git init', 'git add .', 'git commit -m "Initial page"', `git remote add origin ${URL}`, 'git push -u origin main')
    return { ...state, git: teammatePush(state.git, URL, 'main', 'Add opening hours', { 'hours.md': '9 to 5\n' }) }
  }

  it('labels your branch and origin, then shows a fetched commit as not yours yet until pulled', () => {
    const before = pushed()
    expect(view(before).log[0].refs).toEqual([{ name: 'main', kind: 'head' }, { name: 'origin/main', kind: 'remote' }])
    const fetched = run(before, 'git fetch')
    expect(view(fetched).incoming).toMatchObject([{ subject: 'Add opening hours', who: 'Mia', refs: [{ name: 'origin/main', kind: 'remote' }] }])
    expect(view(fetched).commits.map((commit) => !!commit.incoming)).toEqual([false, true])
    expect(describeChanges(before, fetched)).toEqual(['origin/main is now at “Add opening hours”'])
    const pulled = view(run(fetched, 'git pull'))
    expect(pulled.incoming).toEqual([])
    expect(pulled.log[0]).toMatchObject({ who: 'Mia', refs: [{ name: 'main' }, { name: 'origin/main' }] })
  })

  it('lists an ignored file apart from changes and tags it in the folder', () => {
    const state = run(pushed(), 'echo "KEY=1" > .env', 'echo ".env" > .gitignore')
    expect(view(state).ignored).toEqual(['.env'])
    expect(view(state).working.map((file) => file.path)).not.toContain('.env')
    const project = view(state).tree.children.find((node) => node.name === 'signup')!
    expect(project.children.map((node) => [node.name, node.state])).toContainEqual(['.env', 'ignored'])
    expect(project.children.map((node) => node.name)).not.toContain('.git')
  })
})

describe('the pictures say what happened', () => {
  const said = (id: number, ...lines: string[]) => type(createStage(level(id), 'gitbash'), ...lines)
  const GH = 'https://github.com/juniper-studio/juniper-bakery.git'

  it('shows a conflicted file as a conflict, never as saved', () => {
    const view = repoView(said(13, 'git pull --no-rebase').session.shell)
    if (view.kind !== 'repo') throw new Error('expected a repo')
    expect(view.working.find((file) => file.path === 'index.html')?.kind).toBe('conflict')
    const flat = (node: TreeNode): TreeNode[] => [node, ...node.children.flatMap(flat)]
    expect(flat(view.tree).find((node) => node.name === 'index.html')?.state).toBe('conflict')
    expect(repoSummary(view)).toContain('uncommitted changes')
  })

  it('mentions the staging area only when its box changes', () => {
    const line = 'The staging area changed.'
    expect(said(7, 'git switch main').changed).not.toContain(line)
    expect(said(7, 'git switch main', 'git merge pricing').changed).not.toContain(line)
    expect(said(6, 'git branch signup', 'git reset --hard HEAD~2').changed).not.toContain(line)
    expect(said(5, 'git add pricing.html').changed).toContain(line)
    expect(said(5, 'git add pricing.html', 'git restore --staged pricing.html').changed).toContain(line)
  })

  it('names what changed outside your files', () => {
    expect(said(5, 'git tag v1').changed).toEqual(['New tag: v1'])
    expect(said(5, 'git config user.name Ada').changed).toEqual(['Setting saved: user.name = Ada'])
    expect(said(5, `git remote add extra ${GH}`).changed).toEqual(['New remote: extra'])
    expect(said(8, 'gh auth login').changed).toEqual(['You are signed in to github.com.'])
    const pushed = ['gh auth login', `git remote add origin ${GH}`, 'git push origin newsletter']
    expect(said(8, ...pushed, 'git push -u origin newsletter').changed).toEqual(['newsletter now tracks origin/newsletter'])
  })

  it('names what changed on the team repository', () => {
    const open = ['git push -u origin gift-cards', 'gh pr create --fill']
    const created = said(14, ...open)
    expect(created.ran).toBe('gh pr')
    expect(created.changed[0]).toMatch(/^New pull request #\d+: /)
    const merged = said(14, ...open, 'gh pr merge --merge').changed.join(' ')
    expect(merged).toContain('main on github.com is now at')
    expect(merged).toMatch(/Pull request #\d+ is now merged/)
    expect(said(14, ...open, 'git push origin --delete gift-cards').changed).toContain('Branch deleted on github.com: gift-cards')
    const release = said(17, 'git tag -a v1.0.0 -m "Launch" HEAD~1', 'git push origin v1.0.0')
    expect(release.changed).toEqual(['New tag on github.com: v1.0.0'])
    expect(type(release, 'gh release create v1.0.0 --notes "Launch"').changed).toEqual(['New release on github.com: v1.0.0'])
  })
})

describe('pictures audit, second round', () => {
  const at = (id: number, ...lines: string[]) => type(createStage(level(id), 'gitbash'), ...lines)
  const repo = (stage: Stage) => {
    const view = repoView(stage.session.shell)
    if (view.kind !== 'repo') throw new Error('expected a repo')
    return view
  }

  it('counts the commits the Repo list leaves out', () => {
    const view = repo(at(13))
    expect(view.log).toHaveLength(6)
    expect(view.log.length + view.older).toBeGreaterThan(6)
    expect(repo(at(4)).older).toBe(0)
  })

  it('lights no branch that is not there', () => {
    expect(hintFocus(showHint(at(17)))).toEqual(['branch:main'])
    expect(hintFocus(showHint(at(17, 'git branch -m trunk')))).toEqual([])
  })

  it('gives every fresh start its own number', () => {
    const first = at(1)
    expect(reset(first).start).not.toBe(first.start)
    expect(type(first, 'pwd').start).toBe(first.start)
  })

  it('says when a conflict mark is cleared', () => {
    const stuck = at(13, 'git pull --no-rebase')
    expect(type(stuck, 'git restore --staged index.html').changed).toEqual(['index.html is no longer marked as a conflict'])
  })

  it('brings tags along on fetch', () => {
    const trap = at(17, 'gh release create v1.0.0 --notes "Launch"')
    expect(repo(trap).tags).toEqual([])
    const fetched = type(trap, 'git fetch')
    expect(repo(fetched).tags.map((tag) => tag.name)).toEqual(['tag: v1.0.0'])
    expect(fetched.said).toContain('[new tag]')
    expect(fetched.changed).toContain('New tag: v1.0.0')
    // The hints still lead out of the trap with the wrong tag now on your copy too.
    const solved = type(fetched, ...(fetched.level.step(fetched.session.shell).commands ?? []))
    expect(solved.goals.every(Boolean)).toBe(true)
  })
})
