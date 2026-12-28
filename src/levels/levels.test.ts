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
    // A failing run's log is meant to say "error": reading it is not a mistake.
    if (!/^(gh run view|glab ci trace)\b/.test(line) && ERROR.test(text)) errors.push(`${line} -> ${text}`)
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
  12: () => [
    ['git fetch', 'git log --oneline --graph --all', 'git pull --no-rebase', 'git push'],
    ['git pull --no-rebase', 'git push'],
    ['git config pull.rebase false', 'git pull', 'git push'],
    ['git fetch', 'git merge origin/main', 'git push'],
    ['git config --global pull.rebase false', 'git pull --no-edit', 'git push'],
  ],
  13: () => [
    ['git pull --no-rebase', 'echo "<h1>Fresh bread every morning</h1>" > index.html', 'echo "<p>Open daily</p>" >> index.html', 'echo "<p>Hours: 9 to 6</p>" >> index.html', 'git add index.html', 'git commit'],
    ['git pull --no-rebase', 'git status', 'echo "<h1>Fresh bread every morning</h1>" > index.html', 'echo "<p>Open daily</p>" >> index.html', 'echo "<p>Hours: 9 to 6</p>" >> index.html', 'git add index.html', 'git commit -m "Settle the hours"'],
    ['git fetch', 'git merge origin/main', 'echo "<h1>Fresh bread every morning</h1>" > index.html', 'echo "<p>Open daily</p>" >> index.html', 'echo "<p>Hours: 9 to 6</p>" >> index.html', 'git add index.html', 'git commit'],
    ['git pull --no-rebase', 'echo "<h1>Fresh bread every morning</h1>" > index.html', 'echo "<p>Open daily</p>" >> index.html', 'echo "<p>Hours: 9 to 6</p>" >> index.html', 'git commit -am "Settle the hours"'],
  ],
  14: () => [
    ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr view', 'gh pr merge --merge --delete-branch'],
    ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge --merge', 'git switch main', 'git pull', 'git branch -d gift-cards', 'git push origin --delete gift-cards'],
    ['git push -u origin gift-cards', 'gh pr create --title "Add gift card page"', 'gh pr merge -s -d'],
    ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge --merge', 'git push origin --delete gift-cards', 'git switch main', 'git pull', 'git branch -d gift-cards'],
  ],
  15: () => [
    ['gh pr view 8 --comments', 'git switch menu-prices', "echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html", 'git commit -am "Use two decimals"', 'git push'],
    ['git switch menu-prices', 'cat menu.html', "echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html", 'git add menu.html', 'git commit -m "Fix prices"', 'git push origin menu-prices'],
    ['git switch menu-prices', "echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html", 'git commit -am "Use two decimals"', 'git push -u origin menu-prices'],
  ],
  17: () => [
    ['git log --oneline', 'git tag -a v1.0.0 -m "Launch" HEAD~1', 'git push origin v1.0.0', 'gh release create v1.0.0 --notes "Launch"'],
    ['git tag -m "Launch" v1.0.0 HEAD~1', 'git push --tags', 'gh release create v1.0.0 --generate-notes'],
    ['gh release create v1.0.0 --notes "x"', 'gh release delete v1.0.0 --yes --cleanup-tag', 'git tag -a v1.0.0 -m "Launch" HEAD~1', 'git push origin v1.0.0', 'gh release create v1.0.0 --notes "Launch"'],
  ],
  16: () => [
    ['gh pr checks', 'cat order.html', "echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'git commit -am "Fix the total"', 'git push'],
    ["echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'git add order.html', 'git commit -m "Fix total"', 'git push origin order-total'],
    ['git status', "echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'git commit -am "Fix the total"', 'git push'],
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
  12: () => [
    // Downloaded, nothing more.
    { lines: ['git fetch'], goals: [false, false] },
    // Joined, but never pushed.
    { lines: ['git pull --no-rebase'], goals: [true, false] },
    // Plain pull asks how to reconcile and changes nothing.
    { lines: ['git pull'], goals: [false, false] },
    // Rebase is not simulated: pull stops and changes nothing.
    { lines: ['git config pull.rebase true', 'git pull'], goals: [false, false] },
    // Overwrote Mia's commit on the team repository.
    { lines: ['git push --force'], goals: [false, false] },
    // Threw the banner away, then took Mia's commit: her hours are in, the banner is not.
    { lines: ['git reset --hard HEAD~1', 'git pull'], goals: [false, false] },
  ],
  13: () => [
    // Pulled, nothing settled: conflict markers in the file, merge unfinished.
    { lines: ['git pull --no-rebase'], goals: [false, false] },
    // Settled the file but never added or committed.
    { lines: ['git pull --no-rebase', 'echo "<h1>Fresh bread every morning</h1>" > index.html', 'echo "<p>Open daily</p>" >> index.html', 'echo "<p>Hours: 9 to 6</p>" >> index.html'], goals: [true, false] },
    // Added with the markers still in: git does not check, and commit would take them.
    { lines: ['git pull --no-rebase', 'git add index.html'], goals: [false, false] },
    // Committed the markers.
    { lines: ['git pull --no-rebase', 'git add index.html', 'git commit'], goals: [false, false] },
    // Backed out.
    { lines: ['git pull --no-rebase', 'git merge --abort'], goals: [false, false] },
    // Took Mia's hours but kept nothing of the banner: the merge has no banner in it.
    { lines: ['git pull --no-rebase', 'echo "<p>Hours: 9 to 6</p>" > index.html', 'git add index.html', 'git commit'], goals: [true, false] },
    // Plain pull stops and changes nothing.
    { lines: ['git pull'], goals: [false, false] },
  ],
  14: () => [
    { lines: ['git status', 'git log --oneline'], goals: [false, false, false] },
    { lines: ['git push -u origin gift-cards'], goals: [false, false, false] },
    { lines: ['git push -u origin gift-cards', 'gh pr create --fill'], goals: [false, false, false] },
    // Merged, nothing tidied.
    { lines: ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge --merge'], goals: [true, false, false] },
    // Merged, then main brought up to date, branches left.
    { lines: ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge --merge', 'git switch main', 'git pull'], goals: [true, false, true] },
    // Branches removed, but never switched to main and pulled.
    { lines: ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge --merge', 'git push origin --delete gift-cards'], goals: [true, false, false] },
    // Straight to main: refused.
    { lines: ['git switch main', 'git merge gift-cards', 'git push'], goals: [false, false, false] },
  ],
  15: () => [
    { lines: ['gh pr view 8 --comments'], goals: [false, false] },
    { lines: ['git switch menu-prices', "echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html"], goals: [false, false] },
    { lines: ['git switch menu-prices', "echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html", 'git commit -am "Use two decimals"'], goals: [true, false] },
    // Pushed before committing: git pushes commits, not edits.
    { lines: ['git switch menu-prices', "echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html", 'git push'], goals: [false, false] },
    // Fixed on main instead.
    { lines: ["echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html", 'git add menu.html', 'git commit -m "Use two decimals"'], goals: [false, false] },
  ],  17: () => [
    { lines: ['git log --oneline'], goals: [false, false, false] },
    { lines: ['git tag -a v1.0.0 -m "Launch" HEAD~1'], goals: [true, false, false] },
    { lines: ['git tag -a v1.0.0 -m "Launch" HEAD~1', 'git push origin v1.0.0'], goals: [true, true, false] },
    // On the newest commit, the unfinished one.
    { lines: ['git tag -a v1.0.0 -m "Launch"'], goals: [false, false, false] },
    // A plain tag is only a name.
    { lines: ['git tag v1.0.0 HEAD~1'], goals: [false, false, false] },
    // The trap: a release before the tag is on the host.
    { lines: ['gh release create v1.0.0 --notes "x"'], goals: [false, false, false] },
    { lines: ['git tag -a v1.0.0 -m "Launch" HEAD~1', 'gh release create v1.0.0 --notes "x"'], goals: [true, false, false] },
    // The wrong commit, pushed.
    { lines: ['git tag -a v1.0.0 -m "Launch"', 'git push origin v1.0.0'], goals: [false, false, false] },
  ],
  16: () => [
    { lines: ['gh pr checks'], goals: [false, false] },
    { lines: ["echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html"], goals: [false, false] },
    { lines: ["echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'git commit -am "Fix the total"'], goals: [true, false] },
    // Pushed before committing: git pushes commits, not edits.
    { lines: ["echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'git push'], goals: [false, false] },
    // A wrong guess, pushed: the check runs again and is still red.
    { lines: ["echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $13.00</p>' >> order.html", 'git commit -am "Try 13"', 'git push'], goals: [false, false] },
    // Fixed on main instead.
    { lines: ['git switch main', "echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'git add order.html', 'git commit -m "Fix the total"'], goals: [false, false] },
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
  12: () => [
    ['git push'],
    ['git pull'],
    ['git fetch', 'git pull'],
    ['git push --force'],
    ['git reset --hard HEAD~1'],
    ['git status', 'git log --oneline --graph --all'],
    ['git switch -c try'],
    ['echo "x" >> index.html'],
    ['git add banner.html'],
    ['git config pull.rebase true', 'git pull'],
    ['git fetch', 'git pull --rebase'],
    ['git pull --no-rebase', 'git push --force'],
    ['git config user.name Ada', 'git pull'],
    ['cd ~'],
  ],
  13: () => [
    ['git commit'],
    ['git pull'],
    ['git push'],
    ['git push --force'],
    ['git reset --hard HEAD~1'],
    ['git pull --no-rebase', 'git switch main'],
    ['git pull --no-rebase', 'git pull --no-rebase'],
    ['git pull --no-rebase', 'git commit'],
    ['git pull --no-rebase', 'git commit -am "x"'],
    ['git pull --no-rebase', 'git merge --abort', 'git pull --no-rebase'],
    ['git pull --no-rebase', 'git restore index.html'],
    ['git switch -c try'],
    ['echo "x" >> index.html'],
    ['git config pull.rebase true', 'git pull'],
    ['cd ~'],
  ],
  14: () => [
    ['git switch main', 'git merge gift-cards', 'git push'],
    ['git push origin gift-cards:main'],
    ['git push --force'],
    ['gh pr create --fill'],
    ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr create --fill'],
    ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge'],
    ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge --rebase'],
    ['git push -u origin gift-cards', 'gh pr create --fill', 'git push origin --delete gift-cards'],
    ['git push -u origin gift-cards', 'gh pr create --fill', 'git switch main'],
    ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge --squash'],
    ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge --merge', 'git switch main'],
    ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge --merge', 'git switch main', 'git pull'],
    ['git switch main', 'git branch -D gift-cards'],
    ['git switch main', 'git reset --hard HEAD~1'],
    ['git switch main', 'git merge gift-cards'],
    ['echo "x" >> gift.html'],
    ['echo "x" >> gift.html', 'git add gift.html'],
    ['glab mr create --fill --yes'],
    ['gh pr list'],
    ['cd ~'],
  ],
  15: () => [
    ["echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html", 'git add menu.html', 'git commit -m "Use two decimals"'],
    ["echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html"],
    ['git switch -c menu-fix', "echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html", 'git commit -am "Use two decimals"', 'git push -u origin menu-fix'],
    ['git switch menu-prices', 'gh pr create --fill'],
    ['git push origin main'],
    ['git switch menu-prices', 'git reset --hard HEAD~1', 'git push --force'],
    ['git switch menu-prices', 'echo "x" >> notes.txt'],
    ['git switch menu-prices', "echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html", 'echo "x" >> style.css', 'git commit -am "Use two decimals"'],
    ['git switch menu-prices', 'git push'],
    ['git switch menu-prices', "echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html", 'git commit -am "Use two decimals"', 'git push', 'git push'],
    ['cd ~'],
  ],  17: () => [
    ['git reset --hard HEAD~1'],
    ['git tag -a v1.0.0 -m "Launch"', 'git push origin v1.0.0', 'git tag -d v1.0.0', 'git tag -a v1.0.0 -m "Launch" HEAD~1'],
    ['git tag -a v1.0.0 -m "Launch" HEAD~1', 'git push origin v1.0.0', 'gh release create v1.0.0 --notes ""'],
    ['git tag -a v1 -m "x" HEAD~1', 'git push --tags'],
    ['gh release create v2 --notes "x"'],
    ['git tag -a v1.0.0 -m "Launch" HEAD~1', 'git push origin v1.0.0', 'gh release create v1.0.0 --notes "Launch"', 'gh release delete v1.0.0 --yes'],
    ['git reset --hard HEAD~1', 'git push --force'],
    ['git switch -c extra', 'git push -u origin extra'],
    ['cd ~'],
  ],
  16: () => [
    ['git switch main', "echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'git commit -am "Fix the total"', 'git push'],
    ['git switch -c total-fix', "echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'git commit -am "Fix the total"', 'git push -u origin total-fix'],
    ["echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $13.00</p>' >> order.html", 'git commit -am "Try 13"', 'git push', "echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html"],
    ["echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $13.00</p>' >> order.html", 'git commit -am "Try 13"', 'git push', "echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'git commit -am "Fix the total"'],
    ['git push origin main'],
    ['git reset --hard HEAD~1', 'git push --force'],
    ['echo "x" >> notes.txt'],
    ["echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'echo "x" >> style.css', 'git commit -am "Fix the total"'],
    ["echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'git commit -am "Fix the total"', 'git push', 'git push'],
    ['git switch main', 'echo "x" > order.html'],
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

describe('Pro 4: Rejected', () => {
  const l = level(12)
  const at = (shell: ShellId, ...lines: string[]) => play(l.start(shell), lines).state
  const hint = (state: ShellState, last?: string) => hintsOf(l.step(state, last))

  it('starts as git would have it: ahead by one, and the push is refused with "fetch first"', () => {
    const start = l.start('gitbash')
    const status = execute(start, 'git status', gitCommands).output.map(lineText)
    expect(status[1]).toBe("Your branch is ahead of 'origin/main' by 1 commit.")
    const push = execute(start, 'git push', gitCommands).output.map(lineText)
    expect(push.join('\n')).toContain('main -> main (fetch first)')
    expect(push.at(-1)).toBe("hint: See the 'Note about fast-forwards' in 'git push --help' for details.")
  })

  it('the clean merge joins different files with no conflict, for every shell', () => {
    for (const shell of SHELLS) {
      const merged = play(l.start(shell), ['git pull --no-rebase'])
      expect(merged.errors).toEqual([])
      expect(isSolved(l, merged.state)).toBe(false)
      expect(goalStatus(l, merged.state)).toEqual([true, false])
    }
  })

  it('hint 1, 2 and 3 for each place the player can stand', () => {
    const start = hint(l.start('gitbash'))
    expect(start[0].text).toBe('Git refused the push. The team repository has a commit you don’t, and pushing would have erased it.')
    expect(start[1].text).toContain('git fetch, then git log --oneline --graph --all, shows both sides')
    expect(start[1].text).toContain('git pull --no-rebase')
    expect(start[2].commands).toEqual(['git fetch', 'git pull --no-rebase', 'git push'])

    const fetched = hint(at('gitbash', 'git fetch'))
    expect(fetched[0].text).toContain('Your main has a commit hers doesn’t')
    expect(fetched[2].commands).toEqual(['git pull --no-rebase', 'git push'])

    const refused = hint(at('gitbash', 'git fetch', 'git pull'), 'git pull')
    expect(refused[0].text).toContain('needs to be told how to join them')
    expect(refused[1].text).toContain('git config pull.rebase false')
    expect(refused[2].commands).toEqual(['git pull --no-rebase', 'git push'])

    const rebase = hint(at('gitbash', 'git fetch', 'git config pull.rebase true', 'git pull'), 'git pull')
    expect(rebase[0].text).toContain('rebase, which gitowl doesn’t simulate')
    expect(rebase[2].commands).toEqual(['git pull --no-rebase', 'git push'])

    const joined = hint(at('gitbash', 'git pull --no-rebase'))
    expect(joined[0].text).toContain('doesn’t have your banner yet')
    expect(joined[2].commands).toEqual(['git push'])
  })

  it('every command a hint lists runs without an error and finishes the level', () => {
    for (const shell of SHELLS) {
      for (const lines of [[], ['git fetch'], ['git fetch', 'git pull'], ['git pull --no-rebase'], ['echo x >> index.html'], ['git switch -c try']]) {
        const state = at(shell, ...lines)
        const finished = play(state, l.step(state, lines.at(-1)).commands!)
        expect(finished.errors).toEqual([])
        expect(isSolved(l, finished.state)).toBe(true)
      }
    }
  })

  it('--force and git reset --hard are the two ways to ruin it, and each says to press Reset level', () => {
    const forced = hint(at('gitbash', 'git push --force'))
    expect(forced[0].text).toBe('You force-pushed over Mia’s commit. Never force-push a shared main. Press Reset level.')
    expect(forced[2].commands).toBeUndefined()
    const reset = hint(at('gitbash', 'git reset --hard HEAD~1'))
    expect(reset[0].text).toContain('banner commit is gone')
  })

  it('passes only with Mia’s commit still on the team repository', () => {
    const state = at('gitbash', 'git pull --no-rebase', 'git push')
    expect(goalStatus(l, state)).toEqual([true, true])
    const team = state.git.servers.get('github.com/juniper-studio/juniper-bakery')!.get('main')!
    const parents = state.git.commits.get(team)!.parents
    expect(parents).toHaveLength(2)
    expect(hintsOf(l.step(state))[0].text).toMatch(/Check it/)
  })

  it('a push of a different branch, or a push before joining, does not pass', () => {
    expect(goalStatus(l, at('gitbash', 'git switch -c side', 'git push -u origin side'))).toEqual([false, false])
  })
})

describe('Pro 5: Both of us', () => {
  const l = level(13)
  const at = (shell: ShellId, ...lines: string[]) => play(l.start(shell), lines).state
  const hint = (state: ShellState, last?: string) => hintsOf(l.step(state, last))
  const WRITE = [
    'echo "<h1>Fresh bread every morning</h1>" > index.html',
    'echo "<p>Open daily</p>" >> index.html',
    'echo "<p>Hours: 9 to 6</p>" >> index.html',
  ]

  it('starts ahead by one, and the pull stops on a real conflict in index.html', () => {
    for (const shell of SHELLS) {
      const start = l.start(shell)
      const merged = play(start, ['git pull --no-rebase'])
      const out = execute(start, 'git pull --no-rebase', gitCommands).output.map(lineText).join('\n')
      expect(out).toContain('Auto-merging index.html')
      expect(out).toContain('CONFLICT (content): Merge conflict in index.html')
      expect(goalStatus(l, merged.state)).toEqual([false, false])
      const text = execute(merged.state, 'cat index.html', gitCommands).output.map(lineText).join('\n')
      expect(text).toContain('<<<<<<< HEAD')
      expect(text).toContain('<p>Hours: 8 to 4</p>')
      expect(text).toContain('<p>Hours: 9 to 6</p>')
    }
  })

  it('git add on a file that still has markers does not finish the level', () => {
    const state = at('gitbash', 'git pull --no-rebase', 'git add index.html')
    const step = hint(state)
    expect(step[0].text).toContain('marker lines')
    expect(isSolved(l, state)).toBe(false)
  })

  it('the pass needs Mia’s commit as a parent, the banner kept and no markers', () => {
    const solved = at('gitbash', 'git pull --no-rebase', ...WRITE, 'git add index.html', 'git commit')
    expect(isSolved(l, solved)).toBe(true)
    const hours = at('gitbash', 'git pull --no-rebase', 'echo "<p>Hours: 9 to 6</p>" > index.html', 'git add index.html', 'git commit')
    expect(goalStatus(l, hours)).toEqual([true, false])
  })

  it('hint 1, 2 and 3 say what to do from each position', () => {
    const start = hint(l.start('gitbash'))
    expect(start[1].text).toContain('git pull --no-rebase')
    expect(start[2].commands?.at(-1)).toBe('git commit')
    const stopped = hint(at('gitbash', 'git pull --no-rebase'))
    expect(stopped[0].text).toContain('Git stopped halfway')
    expect(stopped[1].text).toContain('code index.html')
    const fixed = hint(at('gitbash', 'git pull --no-rebase', ...WRITE))
    expect(fixed[2].commands).toEqual(['git add index.html', 'git commit'])
  })

  it('force push and a hard reset are named as losses', () => {
    expect(hint(at('gitbash', 'git push --force'))[0].text).toContain('Press Reset level')
    expect(hint(at('gitbash', 'git reset --hard HEAD~1'))[0].text).toContain('Press Reset level')
  })
})

describe('Pro 6: Through the front door', () => {
  const github = level(14)
  const gitlab = github.forHost!('gitlab')
  const hosts = [
    ['GitHub', github, { tool: 'gh pr', noun: 'pull request', create: 'gh pr create --fill', merge: 'gh pr merge --merge --delete-branch' }],
    ['GitLab', gitlab, { tool: 'glab mr', noun: 'merge request', create: 'glab mr create --fill --yes', merge: 'glab mr merge --remove-source-branch --yes' }],
  ] as const
  const out = (state: ShellState, line: string) => execute(state, line, gitCommands).output.map(lineText).join('\n')

  it('starts on gift-cards with one unpushed commit, signed in, with origin on the host and main locked', () => {
    for (const [, l, words] of hosts) {
      const start = l.start('gitbash')
      expect(out(start, 'git status')).toContain('On branch gift-cards')
      expect(out(start, 'git log --oneline')).toContain('Add gift card page')
      expect(out(start, 'git remote -v')).toContain(words.tool === 'gh pr' ? 'github.com' : 'gitlab.com')
      expect(goalStatus(l, start)).toEqual([false, false, false])
      expect(out(start, 'git push origin gift-cards:main')).toContain(words.tool === 'gh pr' ? 'GH006' : 'not allowed to push code to protected branches')
    }
  })

  it('words follow the host: report, note, goals, pills and the debrief', () => {
    expect(github.report).toContain('pull requests')
    expect(gitlab.report).toContain('merge requests')
    expect(github.goals[0].text).toContain('pull request')
    expect(gitlab.goals[0].text).toContain('merge request')
    expect(gitlab.pills[0].label).toBe('Merge request merged')
    expect(github.debrief).toContain('gh pr merge')
    expect(gitlab.debrief).toContain('glab mr merge')
    for (const [, l] of hosts) {
      expect(l.report.split(/\s+/).length).toBeLessThanOrEqual(25)
      expect(l.realWorld('gitbash').join(' ')).toContain(l === github ? 'gh auth login' : 'glab auth login')
    }
  })

  it('each host takes only its own tool, and says so the real way', () => {
    expect(out(github.start('gitbash'), 'glab mr list')).toContain('point to a known GitLab host')
    expect(out(gitlab.start('gitbash'), 'gh pr list')).toContain('point to a known GitHub host')
  })

  it('hints, position by position, for both hosts', () => {
    for (const [, l, words] of hosts) {
      const at = (...lines: string[]) => play(l.start('gitbash'), lines).state
      const hint = (state: ShellState) => hintsOf(l.step(state))

      // A: not pushed.
      const a = hint(l.start('gitbash'))
      expect(a[0].text).toContain(`${words.noun} lives on the team repository`)
      expect(a[1].text).toContain('git push -u origin gift-cards')
      expect(a[2].commands).toEqual(['git push -u origin gift-cards', words.create, words.merge, ...(l === gitlab ? ['git switch main', 'git pull', 'git branch -d gift-cards'] : [])])

      // Elsewhere: on main, nothing sent yet.
      const away = hint(at('git switch main'))
      expect(away[0].text).toContain('You are on main')
      expect(away[1].text).toContain('git switch gift-cards')
      expect(away[2].commands?.[0]).toBe('git switch gift-cards')

      // B: pushed, no request.
      const b = hint(at('git push -u origin gift-cards'))
      expect(b[0].text).toContain('no one has been asked to merge it')
      expect(b[1].text).toContain(words.create)
      expect(b[2].commands?.[0]).toBe(words.create)

      // C: open.
      const c = hint(at('git push -u origin gift-cards', words.create))
      expect(c[0].text).toContain(`${words.tool} view`)
      expect(c[1].text).toContain(l === github ? '--delete-branch' : '--remove-source-branch')
      expect(c[2].commands?.[0]).toBe(words.merge)

      // Local main merged and refused.
      const ahead = hint(at('git switch main', 'git merge gift-cards', 'git push'))
      expect(ahead[0].text).toContain('refuses direct pushes')
      expect(ahead[1].text).toContain('git reset --hard origin/main')
      expect(ahead[2].commands?.slice(0, 2)).toEqual(['git reset --hard origin/main', 'git switch gift-cards'])

      // Uncommitted edit would block switching.
      const dirty = hint(at('echo "x" >> gift.html'))
      expect(dirty[0].text).toContain('aren’t committed')
      expect(dirty[2].commands?.[0]).toBe('git restore gift.html')
    }
  })

  it('D: merged without tidying, each hint lists only what is left', () => {
    const merged = play(github.start('gitbash'), ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge --merge']).state
    const d = hintsOf(github.step(merged))
    expect(d[0].text).toContain('your own copy of main, your branch, the branch on the team repository')
    expect(d[1].text).toContain('git switch main, then git pull')
    expect(d[1].text).toContain('git branch -d gift-cards')
    expect(d[2].commands).toEqual(['git switch main', 'git pull', 'git branch -d gift-cards', 'git push origin --delete gift-cards'])

    const halfway = play(merged, ['git switch main', 'git pull', 'git push origin --delete gift-cards']).state
    const e = hintsOf(github.step(halfway))
    expect(e[0].text).toContain('What is left: your branch.')
    expect(e[2].commands).toEqual(['git branch -d gift-cards'])
  })

  it('GitLab: glab removes only the branch on the team repository, so your branch and main are left to tidy', () => {
    const merged = play(gitlab.start('gitbash'), ['git push -u origin gift-cards', 'glab mr create --fill --yes', 'glab mr merge --remove-source-branch --yes']).state
    expect(goalStatus(gitlab, merged)).toEqual([true, false, false])
    const d = hintsOf(gitlab.step(merged))
    expect(d[0].text).toContain('your own copy of main, your branch.')
    expect(d[2].commands).toEqual(['git switch main', 'git pull', 'git branch -d gift-cards'])
  })

  it('a squashed merge needs -D to remove the branch, and the hint says so', () => {
    const squashed = play(github.start('gitbash'), ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge --squash', 'git switch main', 'git pull']).state
    expect(out(squashed, 'git branch -d gift-cards')).toContain('not fully merged')
    const step = hintsOf(github.step(squashed))
    expect(step[1].text).toContain('git branch -D gift-cards')
    expect(step[2].commands).toEqual(['git branch -D gift-cards', 'git push origin --delete gift-cards'])
  })

  it('deleting the branch before the merge closes the request and, once the commit has no home, says to reset', () => {
    const pushed = play(github.start('gitbash'), ['git push -u origin gift-cards', 'gh pr create --fill', 'git push origin --delete gift-cards']).state
    expect(out(pushed, 'gh pr view')).toContain('Closed')
    expect(goalStatus(github, pushed)).toEqual([false, false, false])
    // The local branch still holds the commit, so it can be sent again and a new request opened.
    expect(hintsOf(github.step(pushed))[2].commands).toEqual(['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr merge --merge --delete-branch'])
    const gone = play(pushed, ['git switch main', 'git branch -D gift-cards']).state
    expect(hintsOf(github.step(gone))[0].text).toContain('Press Reset level')
  })

  it('passes by what is in the repositories, not by the commands typed', () => {
    for (const [, l] of hosts) {
      const tool = l === github ? 'gh pr' : 'glab mr'
      const create = l === github ? 'gh pr create --title "Add gift card page"' : 'glab mr create --title "Add gift card page" --yes'
      const merge = l === github ? `${tool} merge 1 -m -d` : `${tool} merge 1 --yes -d`
      const tidy = l === github ? [] : ['git switch main', 'git pull', 'git branch -d gift-cards']
      expect(isSolved(l, play(l.start('zsh'), ['git push -u origin gift-cards', create, merge, ...tidy]).state)).toBe(true)
    }
  })

  it('every hint on every position works for every shell', () => {
    for (const shell of SHELLS) {
      for (const [, l] of hosts) {
        const state = l.start(shell)
        for (const hint of hintsOf(l.step(state))) expect(hint.text.length).toBeGreaterThan(20)
        expect(isSolved(l, play(state, l.step(state).commands ?? []).state)).toBe(true)
      }
    }
  })
})

describe('Pro 7: Mia’s comment', () => {
  const github = level(15)
  const gitlab = github.forHost!('gitlab')
  const FIX = ["echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html"]
  const out = (state: ShellState, line: string) => execute(state, line, gitCommands).output.map(lineText).join('\n')
  const hosts = [
    ['GitHub', github, 'gh pr view', 'pull request'],
    ['GitLab', gitlab, 'glab mr view', 'merge request'],
  ] as const

  it('starts on main with request 8 open, Mia’s review on it, and the branch on both sides', () => {
    for (const [, l, view, noun] of hosts) {
      const start = l.start('gitbash')
      expect(out(start, 'git status')).toContain('On branch main')
      expect(out(start, 'git branch -a')).toContain('menu-prices')
      const read = out(start, `${view} 8 --comments`)
      expect(read).toContain('Prices need two decimals everywhere')
      expect(read).toContain('Changes requested')
      expect(out(start, view.replace('view', l === github ? 'list' : 'list'))).toContain('Add menu prices')
      expect(l.report).toContain(noun)
      expect(goalStatus(l, start)).toEqual([false, false])
    }
  })

  it('both hosts: fixing and pushing updates the same request and passes', () => {
    for (const [, l, view] of hosts) {
      const end = play(l.start('powershell'), ['git switch menu-prices', ...FIX, 'git commit -am "Use two decimals"', 'git push']).state
      expect(isSolved(l, end)).toBe(true)
      expect(out(end, 'git log --oneline origin/menu-prices')).toContain('Use two decimals')
      expect(out(end, view.replace('view', 'list'))).toContain('Add menu prices')
    }
  })

  it('hints, position by position', () => {
    for (const [, l, view] of hosts) {
      const at = (...lines: string[]) => play(l.start('gitbash'), lines).state
      const hint = (state: ShellState) => hintsOf(l.step(state))

      const a = hint(l.start('gitbash'))
      expect(a[0].text).toMatch(/belongs on the (pull|merge) request’s branch, not on main/)
      expect(a[1].text).toContain(`${view} 8 --comments`)
      expect(a[1].text).toContain('git switch menu-prices')
      expect(a[2].commands).toEqual(['git switch menu-prices', ...FIX, 'git commit -am "Use two decimals"', 'git push'])

      const edit = hint(at('git switch menu-prices'))
      expect(edit[0].text).toContain('two decimals on every price')
      expect(edit[1].text).toContain('Only the latte is wrong')
      expect(edit[2].commands).toEqual([...FIX, 'git commit -am "Use two decimals"', 'git push'])

      const commit = hint(at('git switch menu-prices', ...FIX))
      expect(commit[0].text).toContain('git only pushes commits')
      expect(commit[1].text).toContain('git commit -am')
      expect(commit[2].commands).toEqual(['git commit -am "Use two decimals"', 'git push'])

      const push = hint(at('git switch menu-prices', ...FIX, 'git commit -am "Use two decimals"'))
      expect(push[0].text).toContain('Mia sees nothing until you push')
      expect(push[1].text).toContain('plain git push')
      expect(push[2].commands).toEqual(['git push'])

      const wrong = hint(at(...FIX, 'git add menu.html', 'git commit -m "Use two decimals"'))
      expect(wrong[0].text).toMatch(/not on the (pull|merge) request’s branch/)
      expect(wrong[1].text).toContain('git reset --hard origin/main')
      expect(wrong[2].commands?.slice(0, 3)).toEqual(['git reset --hard origin/main', 'git switch menu-prices', ...FIX.slice(0, 1)])
    }
  })

  it('a second branch, a second request or a rewritten branch is a loss that says to reset', () => {
    for (const [, l] of hosts) {
      const at = (...lines: string[]) => play(l.start('gitbash'), lines).state
      const say = (state: ShellState) => hintsOf(l.step(state))[0].text
      expect(say(at('git switch -c menu-fix', ...FIX, 'git commit -am "x"', 'git push -u origin menu-fix'))).toContain('second')
      expect(say(at('git switch menu-prices', 'git reset --hard HEAD~1', 'git push --force'))).toContain('Press Reset level')
    }
  })

  it('an extra change to another file is not "just what Mia asked"', () => {
    const end = play(github.start('gitbash'), ['git switch menu-prices', ...FIX, 'echo "x" >> style.css', 'git commit -am "Use two decimals"', 'git push']).state
    expect(goalStatus(github, end)).toEqual([false, false])
  })
})

describe('Pro 8: Red cross', () => {
  const github = level(16)
  const gitlab = github.forHost!('gitlab')
  const FIX = ["echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html"]
  const GUESS = [...FIX.slice(0, 3), "echo '<p>Total  $13.00</p>' >> order.html"]
  const out = (state: ShellState, line: string) => execute(state, line, gitCommands).output.map(lineText).join('\n')
  const hosts = [
    ['GitHub', github, 'gh pr checks', 'pull request', 'checks failed'],
    ['GitLab', gitlab, 'glab ci status', 'merge request', 'pipeline failed'],
  ] as const
  const log = (l: Level, state: ShellState) => (l === github ? out(state, `gh run view ${/runs\/(\d+)\//.exec(out(state, 'gh pr checks'))![1]} --log-failed`) : out(state, 'glab ci trace test'))

  it('starts on order-total, pushed, with request 9 open and a red check on both hosts', () => {
    for (const [, l, status, noun, failed] of hosts) {
      const start = l.start('gitbash')
      expect(out(start, 'git status')).toContain('On branch order-total')
      expect(out(start, 'git branch -a')).toContain('origin/order-total')
      expect(out(start, status)).toMatch(l === github ? /Some checks were not successful/ : /Pipeline state: failed/)
      expect(l.report).toContain(noun)
      expect(l.report).toContain(failed)
      expect(goalStatus(l, start)).toEqual([false, false])
    }
  })

  it('the log names the file and line, and says what it expected', () => {
    for (const [, l] of hosts) {
      const text = log(l, l.start('gitbash'))
      expect(text).toContain('order.html:4')
      expect(text).toContain('expected: <p>Total  $12.00</p>')
      expect(text).toContain('received: <p>Total  $11.00</p>')
    }
  })

  it('both hosts: fixing the total and pushing turns the check green and passes', () => {
    for (const [, l, status] of hosts) {
      const end = play(l.start('powershell'), [...FIX, 'git commit -am "Fix the total"', 'git push']).state
      expect(isSolved(l, end)).toBe(true)
      expect(out(end, status)).toMatch(l === github ? /All checks were successful/ : /Pipeline state: success/)
    }
  })

  it('a commit that is not pushed leaves the check red and the second goal open', () => {
    for (const [, l, status] of hosts) {
      const end = play(l.start('gitbash'), [...FIX, 'git commit -am "Fix the total"']).state
      expect(goalStatus(l, end)).toEqual([true, false])
      expect(out(end, status)).toMatch(l === github ? /not successful/ : /failed/)
    }
  })

  it('a wrong guess may be pushed: the check runs again, stays red, and the hints say to read the new log', () => {
    for (const [, l, status] of hosts) {
      const guessed = play(l.start('gitbash'), [...GUESS, 'git commit -am "Try 13"', 'git push']).state
      expect(goalStatus(l, guessed)).toEqual([false, false])
      expect(out(guessed, status)).toMatch(l === github ? /not successful/ : /failed/)
      expect(log(l, guessed)).toContain('received: <p>Total  $13.00</p>')
      const hint = hintsOf(l.step(guessed))
      expect(hint[0].text).toContain('still red')
      expect(isSolved(l, play(guessed, hint[2].commands ?? []).state)).toBe(true)
    }
  })

  it('hints, position by position', () => {
    for (const [, l, status] of hosts) {
      const at = (...lines: string[]) => play(l.start('gitbash'), lines).state
      const hint = (state: ShellState) => hintsOf(l.step(state))

      const a = hint(l.start('gitbash'))
      expect(a[0].text).toContain('Read the log')
      expect(a[1].text).toContain(status)
      expect(a[1].text).toContain('code order.html')
      expect(a[2].commands?.slice(0, 2).join(' ')).toContain(l === github ? 'gh pr checks gh run view' : 'glab ci status glab ci trace test')
      expect(a[2].commands?.slice(-2)).toEqual(['git commit -am "Fix the total"', 'git push'])

      const commit = hint(at(...FIX))
      expect(commit[0].text).toContain('git only pushes commits')
      expect(commit[1].text).toContain('git commit -am')
      expect(commit[2].commands).toEqual(['git commit -am "Fix the total"', 'git push'])

      const push = hint(at(...FIX, 'git commit -am "Fix the total"'))
      expect(push[0].text).toContain('only on your laptop')
      expect(push[1].text).toContain('plain git push')
      expect(push[2].commands).toEqual(['git push'])

      const main = hint(at('git switch main', ...FIX, 'git add order.html', 'git commit -m "Fix the total"'))
      expect(main[0].text).toContain('not on the branch of the')
      expect(main[1].text).toContain('git reset --hard origin/main')
      expect(main[2].commands?.slice(0, 2)).toEqual(['git reset --hard origin/main', 'git switch order-total'])

      const elsewhere = hint(at('git switch main'))
      expect(elsewhere[0].text).toContain('belongs on order-total')
      expect(elsewhere[2].commands?.[0]).toBe('git switch order-total')
    }
  })

  it('a second branch, a rewritten branch or a change to main on the team repository says to reset', () => {
    for (const [, l] of hosts) {
      const at = (...lines: string[]) => play(l.start('gitbash'), lines).state
      const say = (state: ShellState) => hintsOf(l.step(state))[0].text
      expect(say(at('git switch -c total-fix', ...FIX, 'git commit -am "x"', 'git push -u origin total-fix'))).toContain('second')
      expect(say(at('git reset --hard HEAD~1', 'git push --force'))).toContain('Press Reset level')
    }
  })

  it('a stray change to another file is not "just the total", before or after the push', () => {
    const end = play(github.start('gitbash'), [...FIX, 'echo "x" >> style.css', 'git commit -am "Fix the total"', 'git push']).state
    expect(goalStatus(github, end)).toEqual([false, false])
    expect(hintsOf(github.step(end))[0].text).toContain('Press Reset level')
  })

  it('the other host’s tool says so', () => {
    expect(out(github.start('gitbash'), 'glab ci status')).toContain('GitLab')
    expect(out(gitlab.start('gitbash'), 'gh pr checks')).toContain('GitHub')
  })
})

describe('Pro 9: The right commit', () => {
  const github = level(17)
  const gitlab = github.forHost!('gitlab')
  const TAG = 'git tag -a v1.0.0 -m "Launch" HEAD~1'
  const out = (state: ShellState, line: string) => execute(state, line, gitCommands).output.map(lineText).join('\n')
  const hosts = [
    ['GitHub', github, 'gh', 'Releases', '--cleanup-tag'],
    ['GitLab', gitlab, 'glab', 'Releases', '--with-tag'],
  ] as const
  const hint = (l: Level, state: ShellState) => hintsOf(l.step(state))

  it('starts on main, up to date, with the launch commit one behind the unfinished one, on both hosts', () => {
    for (const [, l, tool] of hosts) {
      const start = l.start('gitbash')
      const log = out(start, 'git log --oneline').split('\n')
      expect(log[0]).toContain('Start the summer menu')
      expect(log[1]).toContain('Add order page')
      expect(out(start, 'git tag')).toBe('')
      expect(out(start, `${tool} release list`)).toMatch(/no releases|No releases/)
      expect(goalStatus(l, start)).toEqual([false, false, false])
      expect(l.report).not.toContain('<')
    }
  })

  it('both hosts: tag the launch, push the tag, publish the release, and it passes', () => {
    for (const [, l, tool] of hosts) {
      const end = play(l.start('powershell'), [TAG, 'git push origin v1.0.0', `${tool} release create v1.0.0 --notes "Launch"`]).state
      expect(isSolved(l, end)).toBe(true)
      expect(out(end, 'git show v1.0.0')).toContain('Add order page')
      expect(out(end, `${tool} release view v1.0.0`)).toContain('Launch')
    }
  })

  it('the trap: a release before the tag is pushed lands on the unfinished commit, and the hint says how to undo it', () => {
    for (const [, l, tool, , flag] of hosts) {
      const bad = play(l.start('gitbash'), [`${tool} release create v1.0.0 --notes "x"`]).state
      expect(goalStatus(l, bad)).toEqual([false, false, false])
      const [say, how, then] = hint(l, play(bad, [TAG]).state)
      expect(say.text).toContain('unfinished')
      expect(how.text).toContain(flag)
      expect(how.text).toContain('last resort')
      expect(then.commands?.[0]).toBe(`${tool} release delete v1.0.0 --yes ${flag}`)
      expect(isSolved(l, play(bad, [TAG, ...(then.commands ?? [])]).state)).toBe(true)
    }
  })

  it('hints, position by position', () => {
    for (const [, l, tool] of hosts) {
      const at = (...lines: string[]) => play(l.start('gitbash'), lines).state

      const a = hint(l, l.start('gitbash'))
      expect(a[0].text).toContain('HEAD is one commit past it')
      expect(a[1].text).toContain('git log --oneline')
      expect(a[2].commands?.[0]).toBe('git log --oneline')
      expect(a[2].commands?.[1]).toMatch(/^git tag -a v1\.0\.0 -m "Launch" [0-9a-f]{7}$/)
      expect(a[2].commands?.slice(2)).toEqual(['git push origin v1.0.0', `${tool} release create v1.0.0 --notes "Launch: the order page"`])

      const push = hint(l, at(TAG))
      expect(push[0].text).toContain('does not send tags')
      expect(push[1].text).toContain('git push origin v1.0.0')
      expect(push[2].commands).toEqual(['git push origin v1.0.0', `${tool} release create v1.0.0 --notes "Launch: the order page"`])

      const release = hint(l, at(TAG, 'git push origin v1.0.0'))
      expect(release[0].text).toContain('The tag is on the team repository')
      expect(release[1].text).toContain(`${tool} release create`)
      expect(release[2].commands).toEqual([`${tool} release create v1.0.0 --notes "Launch: the order page"`])

      const newest = hint(l, at('git tag -a v1.0.0 -m "Launch"'))
      expect(newest[0].text).toContain('the launch commit')
      expect(newest[1].text).toContain('git tag -d v1.0.0')
      expect(newest[2].commands?.[0]).toBe('git tag -d v1.0.0')

      const plain = hint(l, at('git tag v1.0.0 HEAD~1'))
      expect(plain[0].text).toContain('only a name')
      expect(plain[1].text).toContain('-a makes it annotated')

      const pushedWrong = hint(l, at('git tag -a v1.0.0 -m "Launch"', 'git push origin v1.0.0'))
      expect(pushedWrong[0].text).toContain('wrong commit')
      expect(pushedWrong[2].commands?.slice(0, 2)).toEqual(['git push --delete origin v1.0.0', 'git tag -d v1.0.0'])

      const noNotes = hint(l, at(TAG, 'git push origin v1.0.0', `${tool} release create v1.0.0 --notes ""`))
      expect(noNotes[0].text).toContain('no notes')
      const again = `${tool} release create v1.0.0 --notes "Launch: the order page"`
      expect(noNotes[1].text).toContain(tool === 'gh' ? 'removes the release and keeps the tag' : 'it updates the release')
      expect(noNotes[2].commands).toEqual(tool === 'gh' ? ['gh release delete v1.0.0 --yes', again] : [again])

      const stray = hint(l, at('git tag -a v1 -m "x" HEAD~1', 'git push --tags'))
      expect(stray[0].text).toContain('v1')
      expect(stray[2].commands?.[0]).toBe('git push --delete origin v1')
    }
  })

  it('every hint 3 from every one of those positions finishes the level, on both hosts and every shell', () => {
    for (const [, l, tool] of hosts) {
      for (const shell of SHELLS) {
        const states = [
          [],
          [TAG],
          [TAG, 'git push origin v1.0.0'],
          ['git tag -a v1.0.0 -m "Launch"'],
          ['git tag v1.0.0 HEAD~1', 'git push origin v1.0.0'],
          [`${tool} release create v1.0.0 --notes "x"`],
          [TAG, 'git push origin v1.0.0', `${tool} release create v1.0.0 --notes ""`],
          [`${tool} release create v2 --notes "x"`],
        ]
        for (const lines of states) {
          const state = play(l.start(shell), lines).state
          const end = play(state, hint(l, state)[2].commands ?? [])
          expect(end.errors, lines.join(' ; ')).toEqual([])
          expect(isSolved(l, end.state), lines.join(' ; ')).toBe(true)
        }
      }
    }
  })

  it('a rewritten main, an extra branch or a moved main says to reset', () => {
    for (const [, l] of hosts) {
      const say = (...lines: string[]) => hint(l, play(l.start('gitbash'), lines).state)[0].text
      expect(say('git reset --hard HEAD~1', 'git push --force')).toContain('Press Reset level')
      expect(say('git switch -c extra', 'git push -u origin extra')).toContain('Press Reset level')
    }
  })

  it('release text and words follow the host', () => {
    expect(github.note).toContain('GitHub')
    expect(gitlab.note).toContain('GitLab')
    expect(hint(github, github.start('gitbash'))[2].commands?.at(-1)).toContain('gh release create')
    expect(hint(gitlab, gitlab.start('gitbash'))[2].commands?.at(-1)).toContain('glab release create')
    expect(github.realWorld('gitbash').join(' ')).toContain('Draft a new release')
    expect(gitlab.realWorld('gitbash').join(' ')).toContain('Deploy')
  })

  it('the other host’s tool says so', () => {
    expect(out(github.start('gitbash'), 'glab release list')).toContain('GitLab')
    expect(out(gitlab.start('gitbash'), 'gh release list')).toContain('GitHub')
  })
})
