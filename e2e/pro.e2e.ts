import { expect, test, type Page } from '@playwright/test'
import { openLevel, PHONE, run, saved, seed } from './helpers'

const SHOTS = process.env.SHOTS
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` })
}

type Shell = 'gitbash' | 'powershell' | 'zsh'
const SHELLS: Shell[] = ['gitbash', 'powershell', 'zsh']
const GH = 'https://github.com/juniper-studio/juniper-bakery.git'

/** A solving route per Pro level (internal ids 9 to 17). */
const routes: Record<number, (shell: Shell) => string[]> = {
  9: (shell) => [shell === 'powershell' ? 'Add-Content .gitignore ".env"' : 'echo ".env" >> .gitignore', 'git add .', 'git commit -m "Add orders"'],
  10: () => [`git clone ${GH}`, 'cd juniper-bakery', 'git switch newsletter'],
  11: () => ['git fetch', 'git diff main origin/main', 'git restore style.css', 'git pull'],
  12: () => ['git fetch', 'git log --oneline --graph --all', 'git pull --no-rebase', 'git push'],
  13: () => [
    'git pull --no-rebase',
    'echo "<h1>Fresh bread every morning</h1>" > index.html',
    'echo "<p>Open daily</p>" >> index.html',
    'echo "<p>Hours: 9 to 6</p>" >> index.html',
    'git add index.html',
    'git commit',
  ],
  14: () => ['git push -u origin gift-cards', 'gh pr create --fill', 'gh pr view', 'gh pr merge --merge --delete-branch'],
  15: () => ['gh pr view 8 --comments', 'git switch menu-prices', "echo '<h1>Menu</h1>' > menu.html", "echo '<p>Latte  $4.50</p>' >> menu.html", "echo '<p>Scone  $3.25</p>' >> menu.html", 'git commit -am "Use two decimals"', 'git push'],
  16: () => ['gh pr checks', 'cat order.html', "echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'git commit -am "Fix the total"', 'git push'],
  17: () => ['git log --oneline', 'git tag -a v1.0.0 -m "Launch" HEAD~1', 'git push origin v1.0.0', 'gh release create v1.0.0 --notes "Launch"'],
}

/** Saves, then reloads at once, so the running page cannot write its own state back over it. */
async function start(page: Page, shell: Shell) {
  await seed(page, { version: 1, setupDone: true, shell, levels: {} })
  await page.reload()
}

async function play(page: Page, shell: Shell, id: number, size: string) {
  await start(page, shell)
  await page.goto(`/#/level/${id}`)
  await page.reload()
  await shot(page, `${size}-${shell}-${id}-note`)
  await openLevel(page, id)
  for (const command of routes[id](shell)) await run(page, command)
  await shot(page, `${size}-${shell}-${id}-played`)
  await page.getByRole('button', { name: 'Check it' }).click()
  await page.getByRole('button', { name: 'See your stars' }).click()
  await expect(page.getByRole('dialog', { name: 'Level clear' })).toBeVisible()
  expect((await saved(page)).levels[id]).toMatchObject({ passed: true, stars: 3 })
}

for (const shell of SHELLS) for (const id of [9, 10, 11, 12, 13, 14, 15, 16, 17]) {
  test(`Pro level ${id - 8} plays through in ${shell}`, async ({ page }) => play(page, shell, id, 'desk'))
}

test('Pro 6 on GitLab: the host is remembered, the words follow it, and the level plays through with glab', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', host: 'gitlab', levels: {} })
  await page.reload()
  await openLevel(page, 14)
  const host = page.getByRole('button', { name: /Team repository host: GitLab/ })
  await expect(host).toBeVisible()
  await expect(page.getByText('merge requests', { exact: false }).first()).toBeVisible()
  for (const command of ['git push -u origin gift-cards', 'glab mr create --fill --yes', 'glab mr merge --remove-source-branch --yes', 'git switch main', 'git pull', 'git branch -d gift-cards']) await run(page, command)
  await page.getByRole('button', { name: 'Check it' }).click()
  await page.getByRole('button', { name: 'See your stars' }).click()
  await expect(page.getByRole('dialog', { name: 'Level clear' })).toBeVisible()
  expect((await saved(page)).levels[14]).toMatchObject({ passed: true, stars: 3 })
})

test('Pro 8 on GitLab: the words say pipeline, and the level plays through with glab ci', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', host: 'gitlab', levels: {} })
  await page.reload()
  await openLevel(page, 16)
  await expect(page.getByText('pipeline', { exact: false }).first()).toBeVisible()
  for (const command of ['glab ci status', 'glab ci trace test', "echo '<h1>Order</h1>' > order.html", "echo '<p>Bread box  $8.00</p>' >> order.html", "echo '<p>Jam  $4.00</p>' >> order.html", "echo '<p>Total  $12.00</p>' >> order.html", 'git commit -am "Fix the total"', 'git push']) await run(page, command)
  await page.getByRole('button', { name: 'Check it' }).click()
  await page.getByRole('button', { name: 'See your stars' }).click()
  await expect(page.getByRole('dialog', { name: 'Level clear' })).toBeVisible()
  expect((await saved(page)).levels[16]).toMatchObject({ passed: true, stars: 3 })
})

test('Pro 9 on GitLab: the trap, the way back with glab release delete, and the level plays through', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', host: 'gitlab', levels: {} })
  await page.reload()
  await openLevel(page, 17)
  await expect(page.getByText('GitLab', { exact: false }).first()).toBeVisible()
  for (const command of ['glab release create v1.0.0 --notes "x"', 'glab release delete v1.0.0 --yes --with-tag', 'git tag -a v1.0.0 -m "Launch" HEAD~1', 'git push origin v1.0.0', 'glab release create v1.0.0 --notes "Launch"']) await run(page, command)
  await page.getByRole('button', { name: 'Check it' }).click()
  await page.getByRole('button', { name: 'See your stars' }).click()
  await expect(page.getByRole('dialog', { name: 'Level clear' })).toBeVisible()
  expect((await saved(page)).levels[17]).toMatchObject({ passed: true, stars: 3 })
})

test('Pro 6: the other host\'s tool offers one tap to its host, and switching asks once work has begun', async ({ page }) => {
  await start(page, 'gitbash')
  await openLevel(page, 14)
  await run(page, 'glab mr list')
  const tip = page.getByRole('status').filter({ hasText: 'This level is on GitHub. glab works on GitLab.' })
  await expect(tip).toBeVisible()
  await tip.getByRole('button', { name: 'Switch to GitLab' }).click()
  await expect(page.getByRole('button', { name: /Team repository host: GitLab/ })).toBeVisible()
  expect((await saved(page)).host).toBe('gitlab')
  // With a command typed, the whisper asks first.
  await run(page, 'git status')
  await page.getByRole('button', { name: /Team repository host: GitLab/ }).click()
  const ask = page.getByRole('dialog', { name: 'Switch to GitHub?' })
  await expect(ask).toBeVisible()
  await ask.locator('.sticker-btn', { hasText: 'Stay' }).click()
  await expect(ask).toBeHidden()
  await page.getByRole('button', { name: /Team repository host: GitLab/ }).click()
  await page.getByRole('dialog', { name: 'Switch to GitHub?' }).getByRole('button', { name: 'Switch to GitHub' }).click()
  await expect(page.getByRole('button', { name: /Team repository host: GitHub/ })).toBeVisible()
})

test('PowerShell ">" raises the learning point, and Got it puts it away', async ({ page }) => {
  await start(page, 'powershell')
  await openLevel(page, 9)
  await run(page, 'echo ".env" > .gitignore')
  const lesson = page.getByRole('region', { name: 'Learning point' }).or(page.getByRole('alert', { name: 'Learning point' }))
  await expect(lesson).toContainText('UTF-16')
  // It moves: the Enter that raised it must not count as the key that finishes it.
  const moving = await page.evaluate(() => document.getAnimations().map((each) => (each as CSSAnimation).animationName))
  expect(moving).toEqual(expect.arrayContaining(['point-fly', 'point-strike', 'point-type', 'point-nudge']))
  await shot(page, 'desk-lesson')
  await expect(lesson).toContainText('Add-Content .gitignore ".env"')
  // It says which terminal it is about, and the other path is one tap away.
  await expect(lesson.locator('.point-chip')).toHaveText('PowerShell')
  const other = lesson.getByRole('button', { name: 'Other terminals' })
  await expect(other).toHaveAttribute('aria-expanded', 'false')
  await other.click()
  await expect(other).toHaveAttribute('aria-expanded', 'true')
  await expect(lesson.getByRole('button', { name: 'Change terminal' })).toBeVisible()
  await lesson.getByRole('button', { name: 'Got it' }).click()
  await expect(lesson).toBeHidden()
  // Recalled, open, when Mia's note is read again.
  await page.getByRole('button', { name: /Mia|note|Goal/i }).first().click()
  await expect(page.getByRole('dialog').locator('details.point-fold')).toHaveAttribute('open', '')
  await shot(page, 'desk-note-after')
})

test('the set chooser switches the homepage, the Logbook and the level list', async ({ page }) => {
  await seed(page)
  await page.reload()
  const sets = page.getByRole('combobox', { name: 'Level set' })
  await sets.selectOption('pro')
  await expect(page.locator('.lv-grid button')).toHaveCount(9)
  await page.locator('#path').scrollIntoViewIfNeeded()
  await shot(page, 'desk-home-pro')
  await page.getByRole('link', { name: 'Logbook' }).first().click()
  await expect(page.getByRole('combobox', { name: 'Level set' })).toHaveValue('pro')
  const drop = page.getByRole('combobox', { name: 'Level set' }).filter({ visible: true })
  await drop.scrollIntoViewIfNeeded()
  await shot(page, 'desk-set-closed')
  await drop.click()
  await page.waitForTimeout(400)
  await shot(page, 'desk-set-open')
  await page.keyboard.press('Escape')
  await shot(page, 'desk-logbook-pro')
  await openLevel(page, 9)
  await page.getByRole('button', { name: /^Level 1 of 3/ }).or(page.getByRole('button', { name: /Choose a level/ })).first().click()
  await page.waitForTimeout(600)
  await shot(page, 'desk-list-pro')
  await page.getByRole('combobox', { name: 'Level set' }).selectOption('rookie')
  await expect(page.getByRole('dialog').getByRole('button', { name: /Where am I/ })).toBeVisible()
})

const openPicker = (page: Page) => page.getByRole('button', { name: 'Change terminal' }).click()
const picker = (page: Page) => page.getByRole('dialog', { name: 'Which terminal?' })

test('the terminal can be changed from a level, with the setup choices', async ({ page }) => {
  await start(page, 'gitbash')
  await openLevel(page, 9)
  await run(page, 'git status')
  await openPicker(page)
  await expect(picker(page).getByRole('radio', { name: /Git Bash/ })).toBeChecked()
  await expect(picker(page)).toContainText('This level starts again')
  await picker(page).getByRole('radio', { name: /PowerShell/ }).check()
  await picker(page).getByRole('button', { name: 'Cancel' }).last().click()
  expect((await saved(page)).shell).toBe('gitbash')
  await openPicker(page)
  await picker(page).getByRole('radio', { name: /PowerShell/ }).check()
  await page.waitForTimeout(500)
  await shot(page, 'desk-picker')
  await picker(page).getByRole('button', { name: 'Change' }).click()
  // No warning up front: the lesson waits until it bites.
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect((await saved(page)).shell).toBe('powershell')
  await shot(page, 'desk-shell')
})

test('the graph draws the whole history, with the merge and the branches joined up', async ({ page }) => {
  await start(page, 'gitbash')
  await openLevel(page, 9)
  await page.getByRole('tab', { name: 'Graph' }).or(page.getByRole('button', { name: 'Graph' })).first().click()
  await expect(page.locator('.graph li')).toHaveCount(7)
  await expect(page.locator('.graph')).toContainText('First version')
  await page.waitForTimeout(1500)
  await shot(page, 'desk-graph')
  await page.setViewportSize({ width: 375, height: 740 })
  await page.reload()
  await openLevel(page, 9)
  await page.getByRole('button', { name: /picture|graph|branch/i }).first().click()
  await page.getByRole('tab', { name: 'Graph' }).click()
  await page.waitForTimeout(1500)
  await shot(page, 'phone-graph')
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.reload()
  await openLevel(page, 9)
})

test('the two answers in a question are the same width', async ({ page }) => {
  await start(page, 'gitbash')
  await openLevel(page, 9)
  await openPicker(page)
  const widths = await page.locator('.is-ask .lb-confirm .sticker-btn').evaluateAll((buttons) => buttons.map((button) => Math.round(button.getBoundingClientRect().width)))
  expect(widths[0]).toBe(widths[1])
})

test.describe('on a phone, 375 px wide', () => {
  test.use(PHONE)
  for (const id of [9, 10, 11, 12, 13, 14]) {
    test(`Pro level ${id - 8} plays through`, async ({ page }) => play(page, 'powershell', id, 'phone'))
  }

  test('learning point, set chooser and no sideways scroll', async ({ page }) => {
    const fits = async () => {
      const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(scroll).toBeLessThanOrEqual(client)
    }
    await start(page, 'powershell')
    await page.getByRole('combobox', { name: 'Level set' }).selectOption('pro')
    await page.locator('#path').scrollIntoViewIfNeeded()
    await fits()
    await shot(page, 'phone-home-pro')
    await page.goto('/#/logbook')
    await fits()
    await shot(page, 'phone-logbook-pro')
    await openLevel(page, 9)
    await fits()
    await shot(page, 'phone-shell')
    // The strip stays one row, even with the longest shell name.
    const tops = await page.locator('.term-change:visible, .term-bar .strip-button:visible').evaluateAll((all) => all.map((each) => Math.round(each.getBoundingClientRect().top)))
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(10)
    await openPicker(page)
    await fits()
    await page.waitForTimeout(500)
    await shot(page, 'phone-picker')
    await page.keyboard.press('Escape')
    await run(page, 'echo ".env" > .gitignore')
    await expect(page.getByRole('dialog', { name: 'Learning point' })).toContainText('UTF-16')
    await page.waitForTimeout(600)
    await shot(page, 'phone-lesson')
  })
})
