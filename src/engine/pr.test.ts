import { describe, expect, it } from 'vitest'
import { createFs, HOME } from './fs'
import { gitCommands } from './git'
import { createWorld, protectBranch, pullsOf, seedPull, serverKey, startPulls, teammatePush } from './git/model'
import { createShell, execute, lineText, type ShellState } from './shell'

const HUB = 'https://github.com/juniper-studio/juniper-bakery.git'
const LAB = 'https://gitlab.com/juniper-studio/juniper-bakery.git'
const FILES = { 'index.html': '<h1>Juniper</h1>\n', 'menu.html': 'Latte  $4.5\nScone  $3.25\n' }

function run(state: ShellState, ...typed: string[]) {
  let text: string[] = []
  for (const line of typed) {
    const result = execute(state, line, gitCommands)
    state = result.state
    text = result.output.map(lineText)
  }
  return { state, text }
}

/** A clone of the team repository on `url`, on main, in its folder. */
function start(url = HUB, signedIn: boolean | string[] = true) {
  let world = createWorld([url], signedIn)
  world = teammatePush(world, url, 'main', 'First version', FILES)
  let state = createShell('gitbash', createFs({}), HOME, world)
  state = run(state, 'mkdir projects', 'cd projects', `git clone ${url}`, 'cd juniper-bakery').state
  return state
}

/** Your gift card page, committed on a new branch and pushed. */
const pushed = (state: ShellState) =>
  run(state, 'git switch -c gift-cards', 'echo "<p>Gift cards</p>" > gift.html', 'git add gift.html', 'git commit -m "Add gift card page"', 'git push -u origin gift-cards').state

const key = serverKey(HUB)!
const server = (state: ShellState, k = key) => state.git.servers.get(k)!
const branches = (state: ShellState) => run(state, 'git branch').text.map((line) => line.replace(/^[* ] /, ''))

describe('gh pr: the whole flow of Pro 6', () => {
  it('opens a pull request from the pushed branch, with the commit message as the title', () => {
    let state = pushed(start())
    state = { ...state, git: startPulls(state.git, HUB, 6) }
    const made = run(state, 'gh pr create --fill')
    expect(made.text).toContain('Creating pull request for gift-cards into main in juniper-studio/juniper-bakery')
    expect(made.text.at(-1)).toBe('https://github.com/juniper-studio/juniper-bakery/pull/7')
    const [pull] = pullsOf(made.state.git, key)
    expect(pull).toMatchObject({ number: 7, title: 'Add gift card page', base: 'main', head: 'gift-cards', state: 'open' })
    const seen = run(made.state, 'gh pr view').text
    expect(seen[0]).toBe('Add gift card page #7')
    expect(seen[1]).toBe('Open • you-at-juniper wants to merge 1 commit into main from gift-cards')
    expect(run(made.state, 'gh pr list').text.join('\n')).toMatch(/#7 {2}Add gift card page {2}gift-cards {2}about 1 minute ago/)
  })

  it('merges it, deletes the branch on both sides and leaves you on an up-to-date main', () => {
    const made = run(pushed(start()), 'gh pr create --fill')
    const done = run(made.state, 'gh pr merge --merge --delete-branch')
    expect(done.text[0]).toBe('✓ Merged pull request juniper-studio/juniper-bakery#1 (Add gift card page)')
    expect(done.text).toContain('✓ Deleted local branch gift-cards and switched to branch main')
    expect(done.text).toContain('✓ Deleted remote branch gift-cards')
    expect(pullsOf(done.state.git, key)[0].state).toBe('merged')
    expect([...server(done.state).keys()]).toEqual(['main'])
    expect(branches(done.state)).toEqual(['main'])
    expect(run(done.state, 'git status').text[0]).toBe('On branch main')
    expect(run(done.state, 'git status').text[1]).toBe("Your branch is up to date with 'origin/main'.")
    expect(run(done.state, 'ls').text.join(' ')).toContain('gift.html')
    // main on the host holds a merge commit with both parents.
    const tip = done.state.git.commits.get(server(done.state).get('main')!)!
    expect(tip.parents).toHaveLength(2)
    expect(tip.message).toContain('Merge pull request #1 from juniper-studio/gift-cards')
  })

  it('without --delete-branch, nothing local changes until you pull', () => {
    const made = run(pushed(start()), 'gh pr create --fill')
    const done = run(made.state, 'gh pr merge --merge')
    expect(done.text).toEqual(['✓ Merged pull request juniper-studio/juniper-bakery#1 (Add gift card page)'])
    expect(branches(done.state)).toContain('gift-cards')
    expect(server(done.state).has('gift-cards')).toBe(true)
    const tidy = run(done.state, 'git switch main', 'git pull', 'git branch -d gift-cards', 'git push origin --delete gift-cards')
    expect(tidy.text).toEqual(['To https://github.com/juniper-studio/juniper-bakery.git', ' - [deleted]         gift-cards'])
    expect([...server(tidy.state).keys()]).toEqual(['main'])
    expect(branches(tidy.state)).toEqual(['main'])
    expect(run(tidy.state, 'git branch -a').text.join(' ')).not.toContain('origin/gift-cards')
  })

  it('--squash makes one commit and the branch counts as merged on the host only', () => {
    const made = run(pushed(start()), 'gh pr create --fill')
    const done = run(made.state, 'gh pr merge --squash --delete-branch')
    expect(done.text[0]).toBe('✓ Squashed and merged pull request juniper-studio/juniper-bakery#1 (Add gift card page)')
    const tip = done.state.git.commits.get(server(done.state).get('main')!)!
    expect(tip.parents).toHaveLength(1)
    expect(tip.message).toBe('Add gift card page (#1)')
    expect(branches(done.state)).toEqual(['main'])
  })

  it('needs the branch pushed first', () => {
    const state = run(start(), 'git switch -c gift-cards', 'echo hi > gift.html', 'git add .', 'git commit -m "Add gift card page"').state
    expect(run(state, 'gh pr create --fill').text).toEqual(['aborted: you must first push the current branch to a remote, or use the --head flag'])
  })

  it('refuses a second request for the same branch, and one with nothing in it', () => {
    const made = run(pushed(start()), 'gh pr create --fill')
    expect(run(made.state, 'gh pr create --fill').text).toEqual(['a pull request for branch "gift-cards" into branch "main" already exists:', 'https://github.com/juniper-studio/juniper-bakery/pull/1'])
    expect(run(start(), 'gh pr create --fill').text[0]).toContain('is the same as base branch')
    const empty = run(start(), 'git switch -c idle', 'git push -u origin idle')
    expect(run(empty.state, 'gh pr create --fill').text).toEqual(['pull request create failed: GraphQL: No commits between main and idle (createPullRequest)'])
  })

  it('asks for a title or --fill, and for a merge method, because gitowl cannot ask questions', () => {
    const made = pushed(start())
    expect(run(made, 'gh pr create').text.join(' ')).toContain('add --fill')
    const open = run(made, 'gh pr create --title "Gift cards"').state
    expect(pullsOf(open.git, key)[0].title).toBe('Gift cards')
    expect(run(open, 'gh pr merge').text.join(' ')).toContain('--merge, --rebase, or --squash required when not running interactively')
    expect(run(open, 'gh pr merge --rebase').text.join(' ')).toContain('does not simulate a rebase')
    expect(pullsOf(open.git, key)[0].state).toBe('open')
  })

  it('rejects placeholder text such as <title>', () => {
    expect(run(pushed(start()), 'gh pr create --title "<title>" --body x').text.join(' ')).toContain('<title> is a placeholder')
  })

  it('cannot merge twice, and says so', () => {
    const done = run(run(pushed(start()), 'gh pr create --fill').state, 'gh pr merge --merge')
    expect(run(done.state, 'gh pr merge 1 --merge').text).toEqual(['! Pull request juniper-studio/juniper-bakery#1 was already merged'])
    expect(run(done.state, 'gh pr merge 9 --merge').text[0]).toContain('Could not resolve to a PullRequest with the number of 9')
  })

  it('stops with the real reason when the two sides clash', () => {
    let state = pushed(start())
    state = run(state, 'echo "<h1>Gifts</h1>" > index.html', 'git commit -am "Gift heading"', 'git push').state
    state = run(state, 'gh pr create --fill').state
    // Mia changes the same line on main.
    state = { ...state, git: teammatePush(state.git, HUB, 'main', 'Mia heading', { 'index.html': '<h1>Welcome</h1>\n' }) }
    expect(run(state, 'gh pr merge --merge').text).toEqual(['X Pull request juniper-studio/juniper-bakery#1 is not mergeable: the merge commit cannot be cleanly created.'])
    expect(pullsOf(state.git, key)[0].state).toBe('open')
  })

  it('works in every shell and when old saved data has no pull requests at all', () => {
    const state = start()
    expect(state.git.pulls).toBeUndefined()
    expect(run(state, 'gh pr list').text).toEqual(['', 'No open pull requests in juniper-studio/juniper-bakery', ''])
    const power = { ...pushed(state), shell: 'powershell' as const }
    expect(run(power, 'gh pr create --fill').text.at(-1)).toContain('/pull/1')
  })
})

describe('a protected main', () => {
  it('refuses a direct push on GitHub, after taking the objects', () => {
    let state = start()
    state = { ...state, git: protectBranch(state.git, HUB, 'main') }
    state = run(state, 'echo hi > a.txt', 'git add .', 'git commit -m "Direct"').state
    const pushedMain = run(state, 'git push origin main')
    expect(pushedMain.text).toContain('remote: error: GH006: Protected branch update failed for refs/heads/main.')
    expect(pushedMain.text).toContain('remote: error: Changes must be made through a pull request.')
    expect(pushedMain.text).toContain(' ! [remote rejected] main -> main (protected branch hook declined)')
    expect(pushedMain.text.at(-1)).toBe(`error: failed to push some refs to '${HUB}'`)
    expect(server(pushedMain.state).get('main')).toBe(server(state).get('main'))
    // Other branches still push.
    expect(run(state, 'git switch -c side', 'git push -u origin side').text.join('\n')).toContain('[new branch]')
  })

  it('refuses it on GitLab in GitLab words', () => {
    let state = start(LAB)
    state = { ...state, git: protectBranch(state.git, LAB, 'main') }
    state = run(state, 'echo hi > a.txt', 'git add .', 'git commit -m "Direct"').state
    const text = run(state, 'git push origin main').text
    expect(text).toContain('remote: GitLab: You are not allowed to push code to protected branches on this project.')
    expect(text).toContain(' ! [remote rejected] main -> main (pre-receive hook declined)')
  })

  it('still lets a merged pull request move main', () => {
    let state = pushed(start())
    state = { ...state, git: protectBranch(state.git, HUB, 'main') }
    const done = run(run(state, 'gh pr create --fill').state, 'gh pr merge --merge --delete-branch')
    expect(done.text[0]).toContain('✓ Merged')
  })
})

describe('taking a branch away', () => {
  it('closes its open request, unmerged, and the request still reads right afterwards', () => {
    const open = run(pushed(start()), 'gh pr create --fill')
    const gone = run(open.state, 'git push origin --delete gift-cards')
    expect(pullsOf(gone.state.git, key)[0]).toMatchObject({ state: 'closed', size: 1 })
    expect(run(gone.state, 'gh pr view').text.slice(0, 2)).toEqual(['Add gift card page #1', 'Closed • you-at-juniper wants to merge 1 commit into main from gift-cards'])
    expect(run(gone.state, 'gh pr merge --merge').text.join(' ')).toContain('is closed')
  })

  it('keeps a merged request merged, with its size, when its branch goes after', () => {
    const merged = run(run(pushed(start()), 'gh pr create --fill').state, 'gh pr merge --merge')
    const gone = run(merged.state, 'git push origin --delete gift-cards')
    expect(pullsOf(gone.state.git, key)[0].state).toBe('merged')
    expect(run(gone.state, 'gh pr view').text[1]).toContain('Merged')
    expect(run(gone.state, 'gh pr view').text[1]).toContain('1 commit')
  })
})

describe('glab mr: the same flow on GitLab', () => {
  const key2 = serverKey(LAB)!

  it('opens, views, lists and merges a merge request', () => {
    const state = pushed(start(LAB))
    expect(run(state, 'glab mr create --fill').text.join(' ')).toContain('add --yes')
    const made = run(state, 'glab mr create --fill --yes')
    expect(made.text).toContain('!1 Add gift card page (gift-cards)')
    expect(made.text.at(-1)).toBe(' https://gitlab.com/juniper-studio/juniper-bakery/-/merge_requests/1')
    expect(run(made.state, 'glab mr view').text.slice(0, 3)).toEqual(['title:\tAdd gift card page', 'state:\topened', 'author:\tyou-at-juniper'])
    expect(run(made.state, 'glab mr list').text.join('\n')).toMatch(/!1 {2}juniper-studio\/juniper-bakery!1 {2}Add gift card page/)
    expect(run(made.state, 'glab mr merge').text.join(' ')).toContain('add --yes')
    const done = run(made.state, 'glab mr merge --remove-source-branch --yes')
    expect(done.text).toContain('✓ Merged!')
    expect(pullsOf(done.state.git, key2)[0].state).toBe('merged')
    expect(done.state.git.commits.get(server(done.state, key2).get('main')!)!.message).toContain("Merge branch 'gift-cards' into 'main'")
    // glab removes the hosted branch only; your own branch is yours to tidy.
    expect([...server(done.state, key2).keys()]).toEqual(['main'])
    expect(branches(done.state)).toContain('gift-cards')
  })

  it('says the other tool does not fit this repository, both ways', () => {
    expect(run(pushed(start(LAB)), 'gh pr create --fill').text[0]).toContain('point to a known GitHub host')
    expect(run(pushed(start(HUB)), 'glab mr create --fill --yes').text[0]).toContain('point to a known GitLab host')
  })

  it('needs you signed in to that host', () => {
    const state = pushed(start(HUB))
    const out = run({ ...state, git: { ...state.git, signedIn: new Set<string>() } }, 'gh pr create --fill').text
    expect(out[0]).toBe('To get started with GitHub CLI, please run:  gh auth login')
  })

  it('still signs in, and still refuses unknown subcommands with its scope', () => {
    expect(run(start(LAB), 'glab mr checkout 1').text[0]).toBe('unknown command "checkout" for "glab mr"')
    expect(run(start(LAB), 'glab auth status').text[0]).toBe('gitlab.com')
  })
})

describe('a review comment, as in Pro 7', () => {
  /** Your menu branch with an open request and Mia's "changes requested", main elsewhere. */
  function reviewed() {
    let state = start()
    state = run(state, 'git switch -c menu-prices', 'echo "Latte  $4.5" > menu.html', 'git add .', 'git commit -m "Add menu prices"', 'git push -u origin menu-prices', 'git switch main').state
    let world = startPulls(state.git, HUB, 7)
    world = seedPull(world, HUB, {
      title: 'Add menu prices',
      body: '',
      base: 'main',
      head: 'menu-prices',
      author: 'you-at-juniper',
      comments: [{ author: 'mia', kind: 'review', state: 'changes requested', body: 'Prices need two decimals everywhere: $4.50, not $4.5.' }],
    })
    return { ...state, git: world }
  }

  it('shows the comment, takes the fix on the same branch, and keeps one request', () => {
    const state = reviewed()
    expect(pullsOf(state.git, key)[0].number).toBe(8)
    const read = run(state, 'gh pr view 8 --comments').text
    expect(read).toContain('mia (Member) • Changes requested')
    expect(read).toContain('  Prices need two decimals everywhere: $4.50, not $4.5.')
    expect(run(state, 'gh pr view 8').text.join('\n')).not.toContain('Prices need')

    const before = server(state).get('menu-prices')
    const fixed = run(state, 'git switch menu-prices', 'echo "Latte  $4.50" > menu.html', 'git commit -am "Use two decimals"', 'git push')
    const after = server(fixed.state).get('menu-prices')!
    expect(after).not.toBe(before)
    expect(fixed.state.git.commits.get(after)!.parents).toEqual([before])
    expect(pullsOf(fixed.state.git, key)).toHaveLength(1)
    expect(pullsOf(fixed.state.git, key)[0].state).toBe('open')
    // The request follows its branch: it now counts two commits.
    expect(run(fixed.state, 'gh pr view 8').text[1]).toBe('Open • you-at-juniper wants to merge 2 commits into main from menu-prices')
  })

  it('a second request for the fix is possible only from another branch, and is a second request', () => {
    const state = run(reviewed(), 'git switch -c menu-fix', 'echo "Latte  $4.50" > menu.html', 'git commit -am "Use two decimals"', 'git push -u origin menu-fix').state
    const second = run(state, 'gh pr create --fill').state
    expect(pullsOf(second.git, key)).toHaveLength(2)
  })
})
