import { describe, expect, it } from 'vitest'
import { complete } from '../complete'
import { createFs, HOME } from '../fs'
import { createSession, enter, setInput } from '../session'
import { createShell, execute, lineText, type ShellState } from '../shell'
import type { ShellId } from '../types'
import { didYouMean, gitCommands } from '.'
import { createWorld, findRepo, headId, promptBranch, teammatePush } from './model'

const ROOT = `${HOME}/signup`
const URL = 'https://github.com/you/signup.git'
const tree = { 'signup/index.html': '<h1>Hi</h1>\n', 'signup/style.css': 'body {}\n', 'signup/notes.md': 'todo\n' }
const start = (shell: ShellId = 'gitbash', signedIn = true) => createShell(shell, createFs(tree), ROOT, createWorld([URL], signedIn))

/** Runs lines in order; returns the final state and the last output as text. */
function run(state: ShellState, ...lines: string[]) {
  let text: string[] = []
  for (const line of lines) {
    const result = execute(state, line, gitCommands)
    state = result.state
    text = result.output.map(lineText)
  }
  return { state, text }
}
const repoOf = (state: ShellState) => findRepo(state.fs, state.cwd)!.repo
const file = (state: ShellState, path: string) => {
  const entry = state.fs.get(`${ROOT}/${path}`)
  return entry?.kind === 'file' ? entry.content : undefined
}
const message = (state: ShellState, rev = 'HEAD') => {
  const repo = repoOf(state)
  const id = rev === 'HEAD' ? headId(repo) : repo.branches.get(rev)
  return id && state.git.commits.get(id)!.message
}

const committed = () => run(start(), 'git init', 'git add .', 'git commit -m "Initial page"').state
/** Level 6: two commits on main by mistake. */
const wrongBranch = () =>
  run(
    committed(),
    'echo "form {}" >> style.css',
    'git commit -am "Add signup styles"',
    'echo "<form></form>" >> index.html',
    'git commit -am "Add signup form"',
  ).state

describe('outside a repository', () => {
  it('git commands need a repository, except init', () => {
    for (const line of ['git status', 'git log', 'git add .', 'git push']) {
      expect(run(start(), line).text).toEqual(['fatal: not a git repository (or any of the parent directories): .git'])
    }
  })

  it('git and git --version work anywhere', () => {
    expect(run(start(), 'git --version').text).toEqual(['git version 2.47.1.windows.1'])
    expect(run(start('zsh'), 'git --version').text).toEqual(['git version 2.47.1'])
    expect(run(start(), 'git').text[0]).toContain('usage: git')
  })
})

describe('did-you-mean', () => {
  it.each([
    ['stauts', 'status'],
    ['comit', 'commit'],
    ['swich', 'switch'],
  ])('git %s suggests %s', (typo, fix) => {
    expect(run(committed(), `git ${typo}`).text).toEqual([`git: '${typo}' is not a git command. See 'git --help'.`, '', 'The most similar command is', `\t${fix}`])
  })

  it('lists ties, and stays quiet when nothing is close', () => {
    expect(didYouMean('psuh')).toEqual(['push'])
    expect(run(committed(), 'git banana').text).toEqual(["git: 'banana' is not a git command. See 'git --help'."])
  })

  it('names real git commands that gitowl leaves out', () => {
    expect(run(committed(), 'git rebase main').text[0]).toContain('doesn’t simulate it yet')
  })
})

describe('git init', () => {
  it('makes a repository, and says so again on a second run', () => {
    const first = run(start(), 'git init')
    expect(first.text).toEqual(['Initialized empty Git repository in C:/Users/you/signup/.git/'])
    expect(run(first.state, 'git init').text).toEqual(['Reinitialized existing Git repository in C:/Users/you/signup/.git/'])
    expect(run(start('zsh'), 'git init').text).toEqual(['Initialized empty Git repository in /Users/you/signup/.git/'])
  })

  it('can make a new folder and choose the branch name', () => {
    const done = run(start(), 'git init -b trunk shop', 'cd shop', 'git status')
    expect(done.text[0]).toBe('On branch trunk')
  })

  it('shows up in ls -a', () => {
    expect(run(start(), 'git init', 'ls -a').text[0]).toContain('.git/')
  })
})

describe('git status and git add', () => {
  it('starts with everything untracked', () => {
    expect(run(start(), 'git init', 'git status').text).toEqual([
      'On branch main',
      '',
      'No commits yet',
      '',
      'Untracked files:',
      '  (use "git add <file>..." to include in what will be committed)',
      '\tindex.html',
      '\tnotes.md',
      '\tstyle.css',
      '',
      'nothing added to commit but untracked files present (use "git add" to track)',
    ])
  })

  it('shows staged, unstaged and untracked changes, relative to the current folder', () => {
    const state = run(committed(), 'echo x >> index.html', 'echo y >> style.css', 'git add style.css', 'mkdir docs', 'touch docs/a.md', 'cd docs').state
    expect(run(state, 'git status').text).toEqual([
      'On branch main',
      'Changes to be committed:',
      '  (use "git restore --staged <file>..." to unstage)',
      '\tmodified:   ../style.css',
      '',
      'Changes not staged for commit:',
      '  (use "git add <file>..." to update what will be committed)',
      '  (use "git restore <file>..." to discard changes in working directory)',
      '\tmodified:   ../index.html',
      '',
      'Untracked files:',
      '  (use "git add <file>..." to include in what will be committed)',
      '\t./',
      '',
    ])
  })

  it('says the tree is clean after a commit', () => {
    expect(run(committed(), 'git status').text).toEqual(['On branch main', 'nothing to commit, working tree clean'])
  })

  it('colours staged green and unstaged red', () => {
    const output = execute(run(committed(), 'echo x >> index.html').state, 'git status', gitCommands).output
    expect(output.find((line) => lineText(line).includes('modified'))).toContainEqual(['unstaged', 'modified:   index.html'])
  })

  it('stages a deletion and a rename', () => {
    const state = run(committed(), 'rm notes.md', 'mv style.css main.css', 'git add -A').state
    const text = run(state, 'git status').text
    expect(text).toContain('\tdeleted:    notes.md')
    expect(text).toContain('\trenamed:    style.css -> main.css')
  })

  it('explains add errors', () => {
    expect(run(committed(), 'git add').text[0]).toBe('Nothing specified, nothing added.')
    expect(run(committed(), 'git add nope.txt').text).toEqual(["fatal: pathspec 'nope.txt' did not match any files"])
    expect(run(committed(), 'git add ../elsewhere').text[0]).toContain('is outside repository')
    expect(run(committed(), 'git add --everything').text[0]).toBe("error: unknown option `everything'")
  })

  it('accepts Windows paths in PowerShell', () => {
    const state = run(start('powershell'), 'git init', 'mkdir docs', 'echo hi > docs\\a.md', 'git add .\\docs\\a.md').state
    expect(repoOf(state).index.has('docs/a.md')).toBe(true)
  })
})

describe('git commit', () => {
  it('prints the real summary for the first commit', () => {
    expect(run(start(), 'git init', 'git add index.html notes.md', 'git commit -m "Initial page"').text).toMatchObject([
      expect.stringMatching(/^\[main \(root-commit\) [0-9a-f]{7}\] Initial page$/),
      ' 2 files changed, 2 insertions(+)',
      ' create mode 100644 index.html',
      ' create mode 100644 notes.md',
    ])
  })

  it('commits only what is staged', () => {
    const state = run(committed(), 'echo a >> index.html', 'echo b >> style.css', 'echo c >> notes.md', 'git add index.html style.css', 'git commit -m "Two files"').state
    expect(run(state, 'git status').text).toContain('\tmodified:   notes.md')
    expect(run(state, 'git diff --staged').text).toEqual([])
  })

  it('handles the common mistakes', () => {
    expect(run(committed(), 'git commit -m "Nothing"').text).toEqual(['On branch main', 'nothing to commit, working tree clean'])
    expect(run(start(), 'git init', 'git commit -m "Empty"').text).toContain('Initial commit')
    expect(run(committed(), 'echo x >> notes.md', 'git commit -am').text).toEqual(["error: switch `m' requires a value"])
    expect(run(committed(), 'echo x >> notes.md', 'git add .', 'git commit').text[0]).toContain('text editor')
    expect(run(committed(), 'echo x >> notes.md', 'git add .', 'git commit "Fix"').text).toEqual(["error: pathspec 'Fix' did not match any file(s) known to git"])
    expect(run(committed(), 'echo x >> notes.md', 'git add .', 'git commit -m ""').text).toEqual(['Aborting commit due to an empty commit message.'])
  })
})

describe('git diff', () => {
  it('shows unstaged changes, then staged ones with --staged', () => {
    const state = run(committed(), 'echo "<p>Join</p>" >> index.html').state
    const unstaged = [
      'diff --git a/index.html b/index.html',
      expect.stringMatching(/^index [0-9a-f]{7}\.\.[0-9a-f]{7} 100644$/),
      '--- a/index.html',
      '+++ b/index.html',
      '@@ -1 +1,2 @@',
      ' <h1>Hi</h1>',
      '+<p>Join</p>',
    ]
    expect(run(state, 'git diff').text).toMatchObject(unstaged)
    expect(run(state, 'git diff --staged').text).toEqual([])
    const staged = run(state, 'git add index.html')
    expect(run(staged.state, 'git diff').text).toEqual([])
    expect(run(staged.state, 'git diff --cached').text).toMatchObject(unstaged)
  })

  it('limits to a file, and explains a wrong name', () => {
    const state = run(committed(), 'echo x >> index.html', 'echo y >> notes.md').state
    expect(run(state, 'git diff notes.md').text[0]).toBe('diff --git a/notes.md b/notes.md')
    expect(run(state, 'git diff nope').text[0]).toBe("fatal: ambiguous argument 'nope': unknown revision or path not in the working tree.")
  })
})

describe('git log', () => {
  it('lists commits newest first with HEAD and branch labels', () => {
    const text = run(wrongBranch(), 'git log --oneline').text
    expect(text).toHaveLength(3)
    expect(text[0]).toMatch(/^[0-9a-f]{7} \(HEAD -> main\) Add signup form$/)
    expect(text[2]).toMatch(/^[0-9a-f]{7} Initial page$/)
  })

  it('prints the long form and limits with -n', () => {
    const text = run(wrongBranch(), 'git log -1').text
    expect(text[0]).toMatch(/^commit [0-9a-f]{40} \(HEAD -> main\)$/)
    expect(text.slice(1)).toEqual(['Author: you <you@example.com>', 'Date:   Thu Dec 3 18:02:00 2026 +0000', '', '    Add signup form'])
  })

  it('explains an empty repository and a bad name', () => {
    expect(run(start(), 'git init', 'git log').text).toEqual(["fatal: your current branch 'main' does not have any commits yet"])
    expect(run(committed(), 'git log nope').text[0]).toContain("ambiguous argument 'nope'")
  })
})

describe('git restore and git reset', () => {
  it('restore --staged unstages and keeps the edit', () => {
    const state = run(committed(), 'echo x >> notes.md', 'git add notes.md', 'git restore --staged notes.md').state
    expect(repoOf(state).index.get('notes.md')).toBe('todo\n')
    expect(file(state, 'notes.md')).toBe('todo\nx\n')
  })

  it('restore without --staged throws the edit away', () => {
    expect(file(run(committed(), 'echo x >> notes.md', 'git restore notes.md').state, 'notes.md')).toBe('todo\n')
    expect(run(committed(), 'git restore nope.md').text).toEqual(["error: pathspec 'nope.md' did not match any file(s) known to git"])
    expect(run(committed(), 'git restore').text).toEqual(['fatal: you must specify path(s) to restore'])
  })

  it('reset unstages a file, as git status used to suggest', () => {
    const done = run(committed(), 'echo x >> notes.md', 'git add notes.md', 'git reset notes.md')
    expect(done.text).toEqual(['Unstaged changes after reset:', 'M\tnotes.md'])
    expect(repoOf(done.state).index.get('notes.md')).toBe('todo\n')
  })

  it('reset --hard moves the branch back and rewrites the files', () => {
    const done = run(wrongBranch(), 'git reset --hard HEAD~2')
    expect(done.text).toEqual([expect.stringMatching(/^HEAD is now at [0-9a-f]{7} Initial page$/)])
    expect(file(done.state, 'index.html')).toBe('<h1>Hi</h1>\n')
    expect(run(done.state, 'git status').text).toEqual(['On branch main', 'nothing to commit, working tree clean'])
  })

  it('reset --soft keeps the changes staged', () => {
    const state = run(wrongBranch(), 'git reset --soft HEAD~1').state
    expect(message(state)).toBe('Add signup styles')
    expect(run(state, 'git status').text).toContain('\tmodified:   index.html')
  })

  it('explains going back too far', () => {
    expect(run(committed(), 'git reset --hard HEAD~1').text[0]).toBe("fatal: ambiguous argument 'HEAD~1': unknown revision or path not in the working tree.")
    expect(run(committed(), 'git reset --hard notes.md').text).toEqual(['fatal: Cannot do hard reset with paths.'])
  })
})

describe('git branch', () => {
  it('creates, lists and colours the current branch', () => {
    const done = run(committed(), 'git branch signup', 'git branch')
    expect(done.text).toEqual(['  signup', '* main'].sort((a, b) => a.slice(2).localeCompare(b.slice(2))))
    expect(execute(done.state, 'git branch', gitCommands).output).toContainEqual([['staged', '* main']])
  })

  it('handles the common mistakes', () => {
    expect(run(committed(), 'git branch main').text).toEqual(["fatal: a branch named 'main' already exists"])
    expect(run(committed(), 'git branch "my branch"').text[0]).toBe("fatal: 'my branch' is not a valid branch name")
    expect(run(start(), 'git init', 'git branch signup').text).toEqual(["fatal: not a valid object name: 'main'"])
    expect(run(committed(), 'git branch -d main').text).toEqual(["error: cannot delete branch 'main' used by worktree at 'C:/Users/you/signup'"])
    expect(run(committed(), 'git branch -d nope').text).toEqual(["error: branch 'nope' not found"])
  })

  it('refuses to delete unmerged work unless asked twice', () => {
    const state = run(committed(), 'git switch -c draft', 'echo x >> notes.md', 'git commit -am "Draft"', 'git switch main').state
    expect(run(state, 'git branch -d draft').text[0]).toBe("error: the branch 'draft' is not fully merged")
    expect(run(state, 'git branch -D draft').text).toEqual([expect.stringMatching(/^Deleted branch draft \(was [0-9a-f]{7}\)\.$/)])
  })

  it('renames with -M, even before the first commit (GitHub’s setup steps)', () => {
    expect(run(start(), 'git init -b master', 'git branch -M main', 'git status').text[0]).toBe('On branch main')
    expect(run(committed(), 'git branch -m trunk', 'git branch --show-current').text).toEqual(['trunk'])
  })

  it('moves a branch with -f', () => {
    const state = run(wrongBranch(), 'git switch -c signup', 'git branch -f main HEAD~2').state
    expect(message(state, 'main')).toBe('Initial page')
    expect(run(wrongBranch(), 'git branch -f main HEAD~2').text[0]).toBe("fatal: cannot force update branch 'main' used by worktree at 'C:/Users/you/signup'")
  })
})

describe('git switch and git checkout', () => {
  it('switches branches and rewrites the files', () => {
    const state = run(committed(), 'git switch -c feature', 'echo x >> notes.md', 'git commit -am "Note"').state
    const back = run(state, 'git switch main')
    expect(back.text).toEqual(["Switched to branch 'main'"])
    expect(file(back.state, 'notes.md')).toBe('todo\n')
    expect(run(back.state, 'git switch main').text).toEqual(["Already on 'main'"])
  })

  it('checkout -b and checkout NAME do the same as switch', () => {
    expect(run(committed(), 'git checkout -b feature').text).toEqual(["Switched to a new branch 'feature'"])
    expect(run(committed(), 'git branch feature', 'git checkout feature').text).toEqual(["Switched to branch 'feature'"])
  })

  it('carries uncommitted changes along', () => {
    const done = run(committed(), 'echo x >> notes.md', 'git switch -c feature')
    expect(done.text).toEqual(['M\tnotes.md', "Switched to a new branch 'feature'"])
    expect(file(done.state, 'notes.md')).toBe('todo\nx\n')
  })

  it('refuses to overwrite uncommitted changes', () => {
    const state = run(committed(), 'git switch -c feature', 'echo x >> notes.md', 'git commit -am "Note"', 'git switch main', 'echo y >> notes.md').state
    expect(run(state, 'git switch feature').text).toEqual([
      'error: Your local changes to the following files would be overwritten by checkout:',
      '\tnotes.md',
      'Please commit your changes or stash them before you switch branches.',
      'Aborting',
    ])
  })

  it('handles the common mistakes', () => {
    expect(run(committed(), 'git switch nope').text).toEqual(['fatal: invalid reference: nope'])
    expect(run(committed(), 'git switch').text).toEqual(['fatal: missing branch or commit argument'])
    expect(run(committed(), 'git switch -c main').text).toEqual(["fatal: a branch named 'main' already exists"])
    expect(run(committed(), 'git checkout nope').text).toEqual(["error: pathspec 'nope' did not match any file(s) known to git"])
    expect(run(committed(), 'git checkout notes.md').text[0]).toContain('for branches only')
    expect(run(committed(), 'git checkout -- notes.md').text[0]).toContain('for branches only')
  })
})

describe('git merge', () => {
  const feature = () => run(committed(), 'git switch -c feature', 'echo "<form></form>" >> index.html', 'git commit -am "Add form"', 'git switch main').state

  it('fast-forwards when main has not moved', () => {
    const done = run(feature(), 'git merge feature')
    expect(done.text).toMatchObject([
      expect.stringMatching(/^Updating [0-9a-f]{7}\.\.[0-9a-f]{7}$/),
      'Fast-forward',
      ' index.html | 1 +',
      ' 1 file changed, 1 insertion(+)',
    ])
    expect(message(done.state)).toBe('Add form')
    expect(run(done.state, 'git merge feature').text).toEqual(['Already up to date.'])
  })

  it('makes a merge commit when both branches moved', () => {
    const state = run(feature(), 'echo x >> notes.md', 'git commit -am "Note"').state
    const done = run(state, 'git merge feature')
    expect(done.text).toContain("Merge made by the 'ort' strategy.")
    expect(message(done.state)).toBe("Merge branch 'feature'")
    expect(file(done.state, 'index.html')).toBe('<h1>Hi</h1>\n<form></form>\n')
    expect(file(done.state, 'notes.md')).toBe('todo\nx\n')
  })

  it('handles the common mistakes', () => {
    expect(run(feature(), 'git merge nope').text).toEqual(['merge: nope - not something we can merge'])
    expect(run(feature(), 'git merge').text).toEqual(['fatal: No remote for the current branch.'])
    const both = run(feature(), 'echo y >> index.html', 'git commit -am "Other"').state
    expect(run(both, 'git merge feature').text).toEqual(['Auto-merging index.html', 'CONFLICT (content): Merge conflict in index.html', 'Automatic merge failed; fix conflicts and then commit the result.'])
    expect(run(both, 'git merge --ff-only feature').text.at(-1)).toBe('fatal: Not possible to fast-forward, aborting.')
  })
})

describe('git remote and git push', () => {
  const linked = (lines: string[] = []) => run(committed(), `git remote add origin ${URL}`, ...lines).state

  it('adds, lists and removes remotes', () => {
    expect(run(linked(), 'git remote -v').text).toEqual([`origin\t${URL} (fetch)`, `origin\t${URL} (push)`])
    expect(run(linked(), `git remote add origin ${URL}`).text).toEqual(['error: remote origin already exists.'])
    expect(run(linked(), 'git remote remove origin', 'git remote').text).toEqual([])
    expect(run(linked(), 'git remote remove nope').text).toEqual(["error: No such remote: 'nope'"])
    expect(run(committed(), 'git remote add origin <repository-url>').text[0]).toContain('is a placeholder')
  })

  it('pushes a branch and sets its upstream', () => {
    const done = run(linked(), 'git push -u origin main')
    expect(done.text.slice(-3)).toEqual([`To ${URL}`, ' * [new branch]      main -> main', "branch 'main' set up to track 'origin/main'."])
    expect(done.state.git.servers.get('github.com/you/signup')!.get('main')).toBe(headId(repoOf(done.state)))
    expect(repoOf(done.state).upstream.get('main')).toEqual({ remote: 'origin', branch: 'main' })
    expect(run(done.state, 'git status').text[1]).toBe("Your branch is up to date with 'origin/main'.")
    expect(run(done.state, 'git push').text).toEqual(['Everything up-to-date'])
  })

  it('links to a pull request for a new branch', () => {
    const done = run(linked(['git push -u origin main', 'git switch -c signup']), 'git push -u origin signup')
    expect(done.text).toContain("remote: Create a pull request for 'signup' on GitHub by visiting:")
    expect(run(done.state, 'git log --oneline -1').text[0]).toContain('(HEAD -> signup, origin/signup, origin/main, main)')
  })

  it('shows ahead and behind, then pushes the new commit', () => {
    const state = run(linked(['git push -u origin main', 'echo x >> notes.md', 'git commit -am "Note"']), 'git status').state
    expect(run(state, 'git status').text[1]).toBe("Your branch is ahead of 'origin/main' by 1 commit.")
    expect(run(state, 'git push').text.at(-1)).toMatch(/^ {3}[0-9a-f]{7}\.\.[0-9a-f]{7} {2}main -> main$/)
  })

  it('explains the common mistakes', () => {
    expect(run(committed(), 'git push').text[0]).toBe('fatal: No configured push destination.')
    expect(run(linked(), 'git push').text[0]).toBe('fatal: The current branch main has no upstream branch.')
    expect(run(linked(), 'git push').text).toContain('    git push --set-upstream origin main')
    expect(run(linked(), 'git push orign main').text[0]).toBe("fatal: 'orign' does not appear to be a git repository")
    expect(run(linked(), 'git push origin nope').text).toEqual(['error: src refspec nope does not match any', `error: failed to push some refs to '${URL}'`])
    const empty = run(start(), 'git init', `git remote add origin ${URL}`, 'git push -u origin main')
    expect(empty.text[0]).toBe('error: src refspec main does not match any')
    const wrong = run(committed(), 'git remote add origin https://github.com/you/sigunp.git', 'git push -u origin main')
    expect(wrong.text).toEqual(['remote: Repository not found.', "fatal: repository 'https://github.com/you/sigunp.git/' not found"])
  })

  it('fails with an auth error when not signed in', () => {
    const state = run(start('gitbash', false), 'git init', 'git add .', 'git commit -m "Initial page"', `git remote add origin ${URL}`).state
    expect(run(state, 'git push -u origin main').text[1]).toBe(`fatal: Authentication failed for '${URL}/'`)
    expect(repoOf(run(state, 'git push -u origin main').state).upstream.size).toBe(0)
  })

  it('rejects a push when the remote has other work', () => {
    const state = run(linked(['git push -u origin main', 'git reset --hard HEAD', 'echo a >> notes.md', 'git commit -am "Mine"'])).state
    const remoteAhead = { ...state.git, servers: new Map([['github.com/you/signup', new Map([['main', [...state.git.commits.keys()].find((id) => state.git.commits.get(id)!.message === 'Initial page')!]])]]) }
    const other = run({ ...state, git: remoteAhead }, 'git switch -c other HEAD~1', 'echo b >> notes.md', 'git commit -am "Theirs"', 'git push origin other:main', 'git switch main').state
    const done = run(other, 'git push')
    expect(done.text.find((line) => line.includes('[rejected]'))).toBeDefined()
    expect(done.text).toContain(`error: failed to push some refs to '${URL}'`)
  })
})

describe('the level 6 rescue', () => {
  it('passes by branching, then resetting main', () => {
    const state = run(wrongBranch(), 'git branch signup', 'git reset --hard HEAD~2').state
    expect(message(state, 'main')).toBe('Initial page')
    expect(message(state, 'signup')).toBe('Add signup form')
  })

  it('passes by switching, then moving main', () => {
    const state = run(wrongBranch(), 'git switch -c signup', 'git branch -f main HEAD~2').state
    expect(message(state, 'main')).toBe('Initial page')
    expect(message(state, 'signup')).toBe('Add signup form')
  })
})

describe('prompt branch and Tab completion', () => {
  it('Git Bash shows the branch only inside a repository', () => {
    let session = createSession(start())
    session = enter(setInput(session, 'git init'), gitCommands)
    session = enter(setInput(session, 'git switch -c signup'), gitCommands)
    session = enter(setInput(session, 'pwd'), gitCommands)
    const screen = session.scrollback.map(lineText)
    expect(screen[0]).toBe('you@PC MINGW64 ~/signup')
    expect(screen[3]).toBe('you@PC MINGW64 ~/signup (main)')
    expect(screen.at(-3)).toBe('you@PC MINGW64 ~/signup (signup)')
  })

  it('shows a detached HEAD the way git-prompt does', () => {
    const state = committed()
    const repo = repoOf(state)
    const fs = new Map(state.fs).set(`${ROOT}/.git`, { kind: 'dir', repo: { ...repo, head: { detached: headId(repo)! } } })
    expect(promptBranch(fs, ROOT)).toMatch(/^\([0-9a-f]{7}\.\.\.\)$/)
  })

  it('completes branch and remote names', () => {
    const state = run(committed(), 'git branch signup', `git remote add origin ${URL}`).state
    const tab = (input: string) => complete(state, input, input.length).input
    expect(tab('git sw')).toBe('git switch ')
    expect(tab('git switch si')).toBe('git switch signup ')
    expect(tab('git merge si')).toBe('git merge signup ')
    expect(tab('git push -u or')).toBe('git push -u origin ')
    expect(tab('git push origin ma')).toBe('git push origin main ')
    expect(tab('git remote re')).toBe('git remote remove ')
  })
})

describe('.gitignore', () => {
  const secret = (...lines: string[]) => run(start(), 'git init', 'echo "KEY=1" > .env', ...lines)

  it('leaves an ignored file out of status and git add .', () => {
    const { state, text } = secret('echo ".env" > .gitignore', 'git status')
    expect(text.join('\n')).toContain('.gitignore')
    expect(text.join('\n')).not.toMatch(/\.env$/m)
    const added = run(state, 'git add .', 'git commit -m "Start"').state
    expect([...repoOf(added).index.keys()].sort()).toEqual(['.gitignore', 'index.html', 'notes.md', 'style.css'])
  })

  it('refuses a named ignored file, adds the rest, and -f overrides', () => {
    const ignoring = secret('echo ".env" > .gitignore').state
    const refused = run(ignoring, 'git add .env index.html')
    expect(refused.text).toContain('The following paths are ignored by one of your .gitignore files:')
    expect(refused.text).toContain('.env')
    expect([...repoOf(refused.state).index.keys()]).toEqual(['index.html'])
    expect([...repoOf(run(ignoring, 'git add -f .env').state).index.keys()]).toEqual(['.env'])
  })

  it('keeps tracking a file that was committed before it was ignored', () => {
    const { text } = secret('git add .env', 'git commit -m "Oops"', 'echo ".env" > .gitignore', 'echo "KEY=2" > .env', 'git status')
    expect(text.join('\n')).toMatch(/modified:\s+\.env/)
  })

  it('matches folders, stars and comments, and skips "!" lines', () => {
    const { state } = run(start(), 'git init', 'mkdir build logs', 'echo a > build/app.js', 'echo b > logs/today.log', 'echo c > logs/keep.txt',
      'echo "# local files" > .gitignore', 'echo "build/" >> .gitignore', 'echo "*.log" >> .gitignore', "echo '!notes.md' >> .gitignore", 'git add .')
    expect([...repoOf(state).index.keys()].sort()).toEqual(['.gitignore', 'index.html', 'logs/keep.txt', 'notes.md', 'style.css'])
    expect(run(state, 'git add build').text[1]).toBe('build')
  })

  it('does not treat a folder pattern as a file name', () => {
    const { state } = run(start(), 'git init', 'echo "notes.md/" > .gitignore', 'git add .')
    expect([...repoOf(state).index.keys()]).toContain('notes.md')
  })
})

describe('.gitignore and switching branches', () => {
  it('overwrites an ignored file without asking, as git does', () => {
    const { state } = run(start(), 'git init', 'echo ".env" > .gitignore', 'git add .', 'git commit -m "Start"',
      'git switch -c keys', 'echo "KEY=committed" > .env', 'git add -f .env', 'git commit -m "Keys"', 'git switch main',
      'echo "KEY=local" > .env', 'git switch keys')
    expect(file(state, '.env')).toBe('KEY=committed\n')
  })
})

describe('git clone', () => {
  /** A hosted repository holding one pushed commit, and a shell standing in the home folder. */
  const hosted = () => {
    const pushed = run(committed(), `git remote add origin ${URL}`, 'git push -u origin main').state
    return { ...pushed, cwd: HOME }
  }

  it('makes a folder with the files, history, origin and upstream', () => {
    const cloned = run(hosted(), `git clone ${URL} copy`)
    expect(cloned.text[0]).toBe("Cloning into 'copy'...")
    const inside = run(cloned.state, 'cd copy').state
    expect(repoOf(inside).remotes.get('origin')).toBe(URL)
    expect(repoOf(inside).upstream.get('main')).toEqual({ remote: 'origin', branch: 'main' })
    expect(run(inside, 'git status').text).toEqual(['On branch main', "Your branch is up to date with 'origin/main'.", '', 'nothing to commit, working tree clean'])
    expect(run(inside, 'git log --oneline').text[0]).toContain('(HEAD -> main, origin/main) Initial page')
    expect(run(inside, 'cat index.html').text).toEqual(['<h1>Hi</h1>'])
  })

  it('names the folder after the repository, and pushes from it', () => {
    const second = run({ ...hosted(), cwd: `${HOME}/signup` }, 'mkdir work', 'cd work', `git clone ${URL}`, 'cd signup', 'echo x > new.txt', 'git add .', 'git commit -m "More"', 'git push')
    expect(second.text.join('\n')).toContain('main -> main')
  })

  it('refuses a folder that is not empty, a wrong address and a signed-out player', () => {
    expect(run(hosted(), `git clone ${URL}`).text).toEqual(["fatal: destination path 'signup' already exists and is not an empty directory."])
    expect(run(hosted(), 'git clone nonsense').text).toEqual(["fatal: repository 'nonsense' does not exist"])
    const missing = run(hosted(), 'git clone https://github.com/you/nothing.git')
    expect(missing.text).toContain('remote: Repository not found.')
    expect(missing.state.fs.has(`${HOME}/nothing`)).toBe(false)
    const out = run(start('gitbash', false), 'cd ..', `git clone ${URL} copy`)
    expect(out.text.join('\n')).toContain('Authentication failed')
    expect(out.state.fs.has(`${HOME}/copy`)).toBe(false)
  })

  it('warns when the hosted repository is empty', () => {
    expect(run(start(), 'cd ..', `git clone ${URL} fresh`).text).toContain('warning: You appear to have cloned an empty repository.')
  })
})

describe('git fetch and pull', () => {
  /** You pushed main, then Mia pushed a commit of her own. */
  const behind = () => {
    const pushed = run(committed(), `git remote add origin ${URL}`, 'git push -u origin main').state
    return { ...pushed, git: teammatePush(pushed.git, URL, 'main', 'Add opening hours', { 'hours.md': '9 to 5\n' }) }
  }

  it('fetch learns about the commit without changing your files or branch', () => {
    const before = behind()
    const fetched = run(before, 'git fetch')
    expect(fetched.text).toContain(`From https://github.com/you/signup`)
    expect(fetched.text.at(-1)).toMatch(/main\s+-> origin\/main$/)
    expect(file(fetched.state, 'hours.md')).toBeUndefined()
    expect(repoOf(fetched.state).branches.get('main')).toBe(repoOf(before).branches.get('main'))
    expect(run(fetched.state, 'git status').text[1]).toBe("Your branch is behind 'origin/main' by 1 commit, and can be fast-forwarded.")
    expect(run(fetched.state, 'git log origin/main').text[1]).toBe('Author: Mia <mia@example.com>')
    expect(run(fetched.state, 'git fetch').text).toEqual([])
  })

  it('pull brings the file in with a fast-forward', () => {
    const pulled = run(behind(), 'git pull')
    expect(pulled.text).toContain('Fast-forward')
    expect(file(pulled.state, 'hours.md')).toBe('9 to 5\n')
    expect(run(pulled.state, 'git pull').text).toEqual(['Already up to date.'])
  })

  it('pull on diverged branches asks how, and --no-rebase merges', () => {
    const both = run(behind(), 'echo "a {}" >> style.css', 'git commit -am "Style links"').state
    const asked = run(both, 'git pull')
    expect(asked.text.at(-1)).toBe('fatal: Need to specify how to reconcile divergent branches.')
    expect(file(asked.state, 'hours.md')).toBeUndefined()
    expect(run(both, 'git pull --ff-only').text.at(-1)).toBe('fatal: Not possible to fast-forward, aborting.')
    const merged = run(both, 'git pull --no-rebase').state
    expect(file(merged, 'hours.md')).toBe('9 to 5\n')
    expect(message(merged)).toBe("Merge branch 'main' of https://github.com/you/signup")
  })

  it('explains what is missing', () => {
    expect(run(committed(), 'git fetch').text[0]).toContain('No remote repository specified')
    expect(run(behind(), 'git fetch upstream').text[0]).toBe("fatal: 'upstream' does not appear to be a git repository")
    expect(run(behind(), 'git fetch origin nothing').text).toEqual(["fatal: couldn't find remote ref nothing"])
    const branch = run(behind(), 'git switch -c idea', 'git pull')
    expect(branch.text).toContain('There is no tracking information for the current branch.')
    expect(file(run(branch.state, 'git pull origin main').state, 'hours.md')).toBe('9 to 5\n')
  })

  it('fetch --prune forgets a deleted remote branch', () => {
    const state = behind()
    const server = new Map([...state.git.servers.get('github.com/you/signup')!, ['old', headId(repoOf(state))!]])
    const withOld = run({ ...state, git: { ...state.git, servers: new Map([['github.com/you/signup', server]]) } }, 'git fetch').state
    const pruned = run({ ...withOld, git: state.git }, 'git fetch -p')
    expect([...repoOf(pruned.state).tracking.keys()]).toEqual(['origin/main'])
  })
})

describe('.gitignore written by Windows PowerShell', () => {
  const secret = (...lines: string[]) => run(start('powershell'), 'git init', 'echo "KEY=1" > .env', ...lines)
  const listsEnv = (state: ShellState) => /\.env$/m.test(run(state, 'git status').text.join('\n'))

  it('cannot be read by git when written with ">", and prints nothing, as real PowerShell does', () => {
    const { state, text } = secret('echo ".env" > .gitignore')
    expect(text).toEqual([])
    expect(listsEnv(state)).toBe(true)
    expect(run(state, 'cat .gitignore').text).toEqual(['.env'])
  })

  it('stays UTF-16 when Add-Content follows, and works once the file is removed', () => {
    const broken = secret('echo "x" > .gitignore', 'Add-Content .gitignore ".env"').state
    expect(listsEnv(broken)).toBe(true)
    const fixed = run(broken, 'rm .gitignore', 'Add-Content .gitignore ".env"').state
    expect(listsEnv(fixed)).toBe(false)
  })

  it('keeps earlier lines working when ">>" adds to a file git can read', () => {
    const { state } = secret('Add-Content -Path .gitignore -Value ".env"', 'echo "notes.md" >> .gitignore')
    const status = run(state, 'git status').text.join('\n')
    expect(status).not.toMatch(/\.env$/m)
    expect(status).toContain('notes.md')
  })

  it('touches no other file and no other shell', () => {
    expect(file(secret('echo "a" > other.txt').state, 'other.txt')).toBe('a\n')
    expect(file(run(start(), 'echo ".env" > .gitignore').state, '.gitignore')).toBe('.env\n')
    expect(run(start(), 'Add-Content .gitignore x').text[0]).toBe('bash: Add-Content: command not found')
  })
})

describe('git diff between two commits', () => {
  const two = () => run(start(), 'git init', 'git add .', 'git commit -m "One"', 'git switch -c idea', 'echo "more" >> notes.md', 'git commit -am "Two"', 'git switch main').state

  it('shows what the second has that the first does not, by two names or a range', () => {
    for (const line of ['git diff main idea', 'git diff main..idea', 'git diff ..idea', 'git diff main idea -- notes.md']) {
      expect(run(two(), line).text).toContain('+more')
    }
    expect(run(two(), 'git diff idea main').text).toContain('-more')
    expect(run(two(), 'git diff main idea -- style.css').text).toEqual([])
    expect(run(two(), 'git diff main main').text).toEqual([])
  })

  it('still refuses a single commit', () => {
    expect(run(two(), 'git diff idea').text[0]).toContain('takes two names')
  })
})

/** Output below was copied from real git 2.56.0.windows.3 with the same steps (Mia's work arrives by pull, or by git merge). */
describe('a merge that stops on a conflict', () => {
  const pushed = () => run(committed(), `git remote add origin ${URL}`, 'git push -u origin main').state
  /** You added a line under the heading; so did Mia, differently. Her commit is on the team repository, not fetched. */
  const clash = () => {
    const mine = run(pushed(), 'echo "<p>Hours: 8 to 4</p>" >> index.html', 'git commit -am "Add hours"').state
    return { ...mine, git: teammatePush(mine.git, URL, 'main', 'Mia hours', { 'index.html': '<h1>Hi</h1>\n<p>Hours: 9 to 6</p>\n' }) }
  }
  const stopped = () => run(clash(), 'git pull --no-rebase').state
  const MARKED = '<h1>Hi</h1>\n<<<<<<< HEAD\n<p>Hours: 8 to 4</p>\n=======\n<p>Hours: 9 to 6</p>\n>>>>>>> '

  it('prints what git prints, and leaves markers in the file', () => {
    const pull = run(clash(), 'git pull --no-rebase')
    expect(pull.text.slice(-3)).toEqual(['Auto-merging index.html', 'CONFLICT (content): Merge conflict in index.html', 'Automatic merge failed; fix conflicts and then commit the result.'])
    // A pull names Mia's side by commit id; git merge names it by branch.
    expect(file(pull.state, 'index.html')).toMatch(new RegExp(`^${MARKED.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[0-9a-f]{40}\\n$`))
    expect(message(pull.state)).toBe('Add hours')
    expect(repoOf(pull.state).merging?.conflicts).toEqual(['index.html'])
    const named = run(clash(), 'git fetch', 'git merge origin/main')
    expect(file(named.state, 'index.html')).toBe(`${MARKED}origin/main\n`)
  })

  it('status lists the file as both modified, then as fixed once added', () => {
    expect(run(stopped(), 'git status').text).toEqual([
      'On branch main',
      "Your branch and 'origin/main' have diverged,",
      'and have 1 and 1 different commits each, respectively.',
      '  (use "git pull" if you want to integrate the remote branch with yours)',
      '',
      'You have unmerged paths.',
      '  (fix conflicts and run "git commit")',
      '  (use "git merge --abort" to abort the merge)',
      '',
      'Unmerged paths:',
      '  (use "git add <file>..." to mark resolution)',
      '\tboth modified:   index.html',
      '',
      'no changes added to commit (use "git add" and/or "git commit -a")',
    ])
    const fixed = run(stopped(), 'echo "<h1>Hi</h1>" > index.html', 'echo "<p>Hours: 9 to 6</p>" >> index.html', 'git add index.html')
    expect(run(fixed.state, 'git status').text).toEqual([
      'On branch main',
      "Your branch and 'origin/main' have diverged,",
      'and have 1 and 1 different commits each, respectively.',
      '  (use "git pull" if you want to integrate the remote branch with yours)',
      '',
      'All conflicts fixed but you are still merging.',
      '  (use "git commit" to conclude merge)',
      '',
      'Changes to be committed:',
      '\tmodified:   index.html',
      '',
    ])
  })

  it('shows files merged cleanly as staged next to the unmerged one', () => {
    const state = run(pushed(), 'git switch -c feature', 'echo "<p>Hours: 9 to 6</p>" >> index.html', 'echo more >> style.css', 'git commit -am "Mia"', 'git switch main', 'echo "<p>Hours: 8 to 4</p>" >> index.html', 'git commit -am "Banner"', 'git merge feature').state
    expect(file(state, 'index.html')).toBe(`${MARKED}feature\n`)
    expect(file(state, 'style.css')).toBe('body {}\nmore\n')
    expect(run(state, 'git status').text).toEqual([
      'On branch main',
      "Your branch is ahead of 'origin/main' by 1 commit.",
      '  (use "git push" to publish your local commits)',
      '',
      'You have unmerged paths.',
      '  (fix conflicts and run "git commit")',
      '  (use "git merge --abort" to abort the merge)',
      '',
      'Changes to be committed:',
      '\tmodified:   style.css',
      '',
      'Unmerged paths:',
      '  (use "git add <file>..." to mark resolution)',
      '\tboth modified:   index.html',
      '',
    ])
  })

  it('refuses to commit before the file is settled', () => {
    const commit = run(stopped(), 'git commit -m "Merge"')
    expect(commit.text).toEqual([
      'error: Committing is not possible because you have unmerged files.',
      "hint: Fix them up in the work tree, and then use 'git add/rm <file>'",
      'hint: as appropriate to mark resolution and make a commit.',
      'fatal: Exiting because of an unresolved conflict.',
      'U\tindex.html',
    ])
    expect(run(stopped(), 'git commit').text[0]).toBe('error: Committing is not possible because you have unmerged files.')
    expect(run(stopped(), 'git merge --continue').text.at(-2)).toBe('fatal: Exiting because of an unresolved conflict.')
  })

  it('commits the merge once added, with both parents and git\'s own message', () => {
    const fixed = run(stopped(), 'echo "<h1>Hi</h1>" > index.html', 'echo "<p>Hours: 9 to 6</p>" >> index.html', 'git add index.html')
    const done = run(fixed.state, 'git commit')
    expect(done.text).toHaveLength(2)
    expect(done.text[1]).toMatch(/^\[main [0-9a-f]{7}\] Merge branch 'main' of https:\/\/github.com\/you\/signup$/)
    const repo = repoOf(done.state)
    expect(repo.merging).toBeUndefined()
    expect(done.state.git.commits.get(headId(repo)!)!.parents).toHaveLength(2)
    expect(file(done.state, 'index.html')).toBe('<h1>Hi</h1>\n<p>Hours: 9 to 6</p>\n')
    expect(run(done.state, 'git status').text[1]).toBe("Your branch is ahead of 'origin/main' by 2 commits.")
    expect(message(run(fixed.state, 'git commit -m "Keep Mia\'s hours"').state)).toBe("Keep Mia's hours")
    expect(message(run(fixed.state, 'git merge --continue').state)).toMatch(/^Merge branch 'main' of/)
  })

  it('git add never checks the file: markers left in are committed', () => {
    const done = run(stopped(), 'git add index.html', 'git commit -m "Merge"')
    expect(file(done.state, 'index.html')).toContain('<<<<<<< HEAD')
    expect(treeContains(done.state, '<<<<<<<')).toBe(true)
  })

  it('git commit -a also settles the file, as in git', () => {
    const done = run(stopped(), 'git commit -am "Merge"')
    expect(repoOf(done.state).merging).toBeUndefined()
    expect(done.text[0]).toMatch(/^\[main [0-9a-f]{7}\] Merge$/)
  })

  it('git merge --abort puts everything back and prints nothing', () => {
    const state = stopped()
    const aborted = run(state, 'git merge --abort')
    expect(aborted.text).toEqual([])
    expect(file(aborted.state, 'index.html')).toBe('<h1>Hi</h1>\n<p>Hours: 8 to 4</p>\n')
    expect(repoOf(aborted.state).merging).toBeUndefined()
    expect(run(aborted.state, 'git status').text.slice(-1)).toEqual(['nothing to commit, working tree clean'])
    expect(run(aborted.state, 'git merge --abort').text).toEqual(['fatal: There is no merge to abort (MERGE_HEAD missing).'])
    expect(run(pushed(), 'git merge --continue').text).toEqual(['fatal: There is no merge in progress (MERGE_HEAD missing).'])
  })

  it('abort also removes what the merge brought in cleanly', () => {
    const state = run(pushed(), 'git switch -c feature', 'echo "<p>Hours: 9 to 6</p>" >> index.html', 'echo new > extra.txt', 'git add extra.txt', 'git commit -am "Mia"', 'git switch main', 'echo "<p>Hours: 8 to 4</p>" >> index.html', 'git commit -am "Banner"', 'git merge feature').state
    expect(file(state, 'extra.txt')).toBe('new\n')
    const aborted = run(state, 'git merge --abort').state
    expect(file(aborted, 'extra.txt')).toBeUndefined()
    expect(run(aborted, 'git status').text.at(-1)).toBe('nothing to commit, working tree clean')
  })

  it('stops merge, pull and switching while the merge is open', () => {
    const state = stopped()
    const unmerged = [
      "hint: Fix them up in the work tree, and then use 'git add/rm <file>'",
      'hint: as appropriate to mark resolution and make a commit.',
      'fatal: Exiting because of an unresolved conflict.',
    ]
    expect(run(state, 'git merge origin/main').text).toEqual(['error: Merging is not possible because you have unmerged files.', ...unmerged])
    expect(run(state, 'git pull --no-rebase').text).toEqual(['error: Pulling is not possible because you have unmerged files.', ...unmerged])
    expect(run(state, 'git switch -c foo').text).toEqual(['fatal: cannot switch branch while merging', 'Consider "git merge --quit" or "git worktree add".'])
    expect(run(state, 'git checkout main').text).toEqual(['error: you need to resolve your current index first', 'index.html: needs merge'])
    const fixed = run(state, 'git add index.html').state
    expect(run(fixed, 'git merge origin/main').text).toEqual(['fatal: You have not concluded your merge (MERGE_HEAD exists).', 'Please, commit your changes before you merge.'])
    expect(run(fixed, 'git switch main').text[0]).toBe('fatal: cannot switch branch while merging')
  })

  it('git reset --hard ends the merge and drops your commit too', () => {
    const reset = run(stopped(), 'git reset --hard HEAD~1')
    expect(repoOf(reset.state).merging).toBeUndefined()
    expect(file(reset.state, 'index.html')).toBe('<h1>Hi</h1>\n')
    expect(run(stopped(), 'git reset --soft HEAD').text).toEqual(['fatal: Cannot do a soft reset in the middle of a merge.'])
    expect(repoOf(run(stopped(), 'git reset --hard').state).merging).toBeUndefined()
  })

  it('restore on an unmerged file: the staged form settles it, the plain form is refused', () => {
    expect(run(stopped(), 'git restore index.html').text).toEqual(["error: path 'index.html' is unmerged"])
    const settled = run(stopped(), 'git restore --staged index.html')
    expect(settled.text).toEqual([])
    expect(repoOf(settled.state).merging?.conflicts).toEqual([])
  })

  it('git diff --staged names the unmerged file; plain git diff leaves it out', () => {
    expect(run(stopped(), 'git diff --staged').text).toEqual(['* Unmerged path index.html'])
    expect(run(stopped(), 'git diff').text).toEqual([])
  })

  it('a file untouched by the other side never conflicts, and a file only they changed just comes in', () => {
    const state = run(pushed(), 'git switch -c feature', 'echo more >> notes.md', 'git commit -am "Notes"', 'git switch main', 'echo y >> style.css', 'git commit -am "Style"', 'git merge --no-edit feature')
    expect(state.text).toEqual(expect.arrayContaining(["Merge made by the 'ort' strategy."]))
    expect(state.text).not.toContain('Auto-merging notes.md')
  })

  it('a file both sides created with different content is "both added"', () => {
    const state = run(pushed(), 'git switch -c feature', 'echo one > new.txt', 'git add new.txt', 'git commit -m "Theirs"', 'git switch main', 'echo two > new.txt', 'git add new.txt', 'git commit -m "Mine"', 'git merge feature')
    expect(state.text).toContain('CONFLICT (add/add): Merge conflict in new.txt')
    expect(run(state.state, 'git status').text).toContain('\tboth added:      new.txt')
  })

  it('a merge that would overwrite your uncommitted work stops before touching anything', () => {
    const state = run(pushed(), 'git switch -c feature', 'echo "<p>Hours: 9 to 6</p>" >> index.html', 'git commit -am "Mia"', 'git switch main', 'echo "<p>Hours: 8 to 4</p>" >> index.html', 'git commit -am "Banner"', 'echo local >> index.html', 'git merge feature')
    expect(state.text[0]).toBe('error: Your local changes to the following files would be overwritten by merge:')
    expect(repoOf(state.state).merging).toBeUndefined()
  })
})

const treeContains = (state: ShellState, text: string) =>
  [...state.git.commits.get(headId(repoOf(state))!)!.tree.values()].some((content) => content.includes(text))

describe('git config', () => {
  it('sets and reads back a value in this repository', () => {
    const state = run(committed(), 'git config pull.rebase false')
    expect(state.text).toEqual([])
    expect(run(state.state, 'git config pull.rebase').text).toEqual(['false'])
    expect(run(state.state, 'git config --get pull.rebase').text).toEqual(['false'])
    expect(run(state.state, 'git config get pull.rebase').text).toEqual(['false'])
    expect(run(state.state, 'git config --local --list').text).toEqual(['pull.rebase=false'])
    expect(run(state.state, 'git config pull.ff').text).toEqual([])
  })

  it('keeps global values for every repository, and local ones win', () => {
    const state = run(committed(), 'git config --global user.name "Ada Lovelace"', 'git config --global pull.rebase true').state
    expect(run(state, 'git config user.name').text).toEqual(['Ada Lovelace'])
    expect(run(state, 'git config --global --list').text).toEqual(['user.name=Ada Lovelace', 'pull.rebase=true'])
    expect(run(state, 'git config --local user.name').text).toEqual([])
    const local = run(state, 'git config pull.rebase false')
    expect(run(local.state, 'git config pull.rebase').text).toEqual(['false'])
    expect(run(local.state, 'git config --global pull.rebase').text).toEqual(['true'])
    expect(run(local.state, 'git config --list').text).toEqual(['user.name=Ada Lovelace', 'pull.rebase=true', 'pull.rebase=false'])
  })

  it('works with set and unset, ignores letter case in section and name only', () => {
    const state = run(committed(), 'git config set Pull.Rebase false').state
    expect(run(state, 'git config pull.rebase').text).toEqual(['false'])
    expect(run(state, 'git config --unset pull.rebase', 'git config pull.rebase').text).toEqual([])
    expect(run(state, 'git config unset pull.rebase', 'git config --list').text).toEqual([])
    expect(run(state, 'git config --unset pull.ff').text).toEqual([])
  })

  it('--global needs no repository; a local value does', () => {
    expect(run(start(), 'cd ..', 'git config --global user.email ada@example.com', 'git config user.email').text).toEqual(['ada@example.com'])
    expect(run(start(), 'cd ..', 'git config pull.rebase false').text).toEqual(['fatal: not in a git directory'])
  })

  it('refuses a key without a section, and unknown options', () => {
    expect(run(committed(), 'git config foo').text).toEqual(['error: key does not contain a section: foo'])
    expect(run(committed(), 'git config --nope a.b').text[0]).toContain('unknown option')
    expect(run(committed(), 'git config').text[0]).toContain('simulates the common options')
  })
})

describe('pull obeys git config', () => {
  const clash = () => {
    const pushed = run(committed(), `git remote add origin ${URL}`, 'git push -u origin main', 'echo "a {}" >> style.css', 'git commit -am "Style links"').state
    return { ...pushed, git: teammatePush(pushed.git, URL, 'main', 'Add opening hours', { 'hours.md': '9 to 5\n' }) }
  }

  it('pull.rebase false merges, set here or with --global', () => {
    for (const set of ['git config pull.rebase false', 'git config --global pull.rebase false']) {
      const merged = run(clash(), set, 'git pull')
      expect(file(merged.state, 'hours.md')).toBe('9 to 5\n')
      expect(message(merged.state)).toBe("Merge branch 'main' of https://github.com/you/signup")
    }
  })

  it('pull.rebase true stops with a gitowl line, since rebase is not simulated', () => {
    const rebased = run(clash(), 'git config pull.rebase true', 'git pull')
    expect(rebased.text.at(-1)).toContain('gitowl doesn’t simulate rebase yet')
    expect(repoOf(rebased.state).merging).toBeUndefined()
    expect(run(clash(), 'git pull --rebase').text.at(-1)).toContain('doesn’t simulate rebase')
    expect(file(run(clash(), 'git config pull.rebase true', 'git pull --no-rebase').state, 'hours.md')).toBe('9 to 5\n')
  })

  it('a fast-forward pull needs no setting, whatever pull.rebase says', () => {
    const behind = run(committed(), `git remote add origin ${URL}`, 'git push -u origin main').state
    const state = { ...behind, git: teammatePush(behind.git, URL, 'main', 'Add opening hours', { 'hours.md': '9 to 5\n' }) }
    expect(run(state, 'git config pull.rebase true', 'git pull').text).toContain('Fast-forward')
  })

  it('pull.ff only refuses a diverged pull; pull.ff false makes a merge commit', () => {
    expect(run(clash(), 'git config pull.ff only', 'git pull').text.at(-1)).toBe('fatal: Not possible to fast-forward, aborting.')
    expect(file(run(clash(), 'git config pull.ff false', 'git pull').state, 'hours.md')).toBe('9 to 5\n')
  })

  it('an unset or other setting still asks how to reconcile', () => {
    expect(run(clash(), 'git config user.name Ada', 'git pull').text.at(-1)).toBe('fatal: Need to specify how to reconcile divergent branches.')
  })

  it('--ff-only on the command line beats pull.rebase false', () => {
    expect(run(clash(), 'git config pull.rebase false', 'git pull --ff-only').text.at(-1)).toBe('fatal: Not possible to fast-forward, aborting.')
  })
})

describe('a rejected push', () => {
  const setup = () => {
    const pushed = run(committed(), `git remote add origin ${URL}`, 'git push -u origin main', 'echo "a {}" >> style.css', 'git commit -am "Banner"').state
    return { ...pushed, git: teammatePush(pushed.git, URL, 'main', 'Add opening hours', { 'hours.md': '9 to 5\n' }) }
  }

  it('says fetch first, with the last hint line, before you have downloaded her commit', () => {
    expect(run(setup(), 'git push').text.slice(1)).toEqual([
      ' ! [rejected]        main -> main (fetch first)',
      `error: failed to push some refs to '${URL}'`,
      'hint: Updates were rejected because the remote contains work that you do not',
      'hint: have locally. This is usually caused by another repository pushing to',
      'hint: the same ref. If you want to integrate the remote changes, use',
      "hint: 'git pull' before pushing again.",
      "hint: See the 'Note about fast-forwards' in 'git push --help' for details.",
    ])
  })

  it('says non-fast-forward after a fetch, in git\'s other words', () => {
    expect(run(setup(), 'git fetch', 'git push').text.slice(1)).toEqual([
      ' ! [rejected]        main -> main (non-fast-forward)',
      `error: failed to push some refs to '${URL}'`,
      'hint: Updates were rejected because the tip of your current branch is behind',
      'hint: its remote counterpart. If you want to integrate the remote changes,',
      "hint: use 'git pull' before pushing again.",
      "hint: See the 'Note about fast-forwards' in 'git push --help' for details.",
    ])
  })
})

describe('git log --graph', () => {
  const diverged = () => {
    const pushed = run(committed(), `git remote add origin ${URL}`, 'git push -u origin main', 'echo "a {}" >> style.css', 'git commit -am "Banner"').state
    return { ...pushed, git: teammatePush(pushed.git, URL, 'main', 'Mia hours', { 'hours.md': '9 to 5\n' }) }
  }
  /** The graph with the ids, labels and messages cut off, so only the drawing is compared. */
  const shape = (state: ShellState, command: string) => run(state, command).text.map((line) => line.replace(/[0-9a-f]{7} .*/, '·').replace(/\*\s+·$/, (found) => found))

  it('draws two sides that split from one commit, as git 2.56 does', () => {
    // Real git: "* 369e2b6 Banner" / "| * c33b3c2 Mia hours" / "|/  " / "* c80130d base"
    expect(shape(run(diverged(), 'git fetch').state, 'git log --oneline --graph --all')).toEqual(['* ·', '| * ·', '|/  ', '* ·'])
  })

  it('draws a merge with its leaning edge and the fold below it', () => {
    // Real git: "*   a2ef596 Merge branch" / "|\  " / "| * c33b3c2 Mia hours" / "* | 369e2b6 Banner" / "|/  " / "* c80130d base"
    const state = run(diverged(), 'git pull --no-rebase').state
    expect(shape(state, 'git log --oneline --graph')).toEqual(['*   ·', '|\\  ', '| * ·', '* | ·', '|/  ', '* ·'])
  })

  it('keeps the labels and a single column for a straight history', () => {
    const lines = run(committed(), 'git log --oneline --graph').text
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(/^\* [0-9a-f]{7} \(HEAD -> main\) Initial page$/)
  })

  it('works without --oneline: every line of an entry carries the columns', () => {
    const lines = run(run(diverged(), 'git fetch').state, 'git log --graph --all').text
    expect(lines[0]).toMatch(/^\* commit [0-9a-f]{40}/)
    expect(lines.some((line) => /^\| \* commit /.test(line))).toBe(true)
    expect(lines.filter((line) => /^[*|] +(Author|Date):/.test(line)).length).toBeGreaterThan(0)
  })
})
