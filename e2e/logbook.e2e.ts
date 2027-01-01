import { expect, test, type Page } from '@playwright/test'

const record = (passed: boolean, failedChecks = 0) => ({ started: true, passed, failedChecks, hintsUsed: 0, stars: passed ? 2 : 0, goalsMet: passed ? 2 : 1, goalsTotal: 2, metGoals: passed ? [0, 1] : [0], startedAt: null, passedAt: null, attempts: 1 })
/** Three levels done, the fourth begun. */
async function begun(page: Page, theme = 'light', more: object = {}) {
  const saved = { version: 1, theme, shell: 'gitbash', host: null, setupDone: true, xp: 280, streak: 3, currentLevel: 4, lastActiveDate: '2026-12-31', levels: { 1: record(true), 2: record(true), 3: record(true), 4: record(false, 2) }, ...more }
  await page.addInitScript((text) => localStorage.getItem('gitowl.progress') ?? localStorage.setItem('gitowl.progress', text), JSON.stringify(saved))
  await page.goto('/#/logbook')
}

test('a row says how the level went, and opens and closes', async ({ page }) => {
  await begun(page)
  const rows = page.locator('.lb-lv')
  await expect(rows).toHaveCount(8)
  await expect(rows.nth(0).locator('.lc-star.is-on')).toHaveCount(2)
  await expect(rows.nth(0).locator('.lb-tag')).toHaveText('Done')
  await expect(rows.nth(3).locator('.lb-tag')).toHaveText('In progress')
  await expect(rows.nth(4).locator('.lb-tag')).toHaveCount(0)
  await expect(rows.nth(4).getByRole('button')).toHaveAccessibleName(/not started/i)
  // The level to play next is open; its button goes there.
  await expect(rows.nth(3).getByRole('link')).toHaveAttribute('href', '#/level/4')
  const first = rows.nth(0).getByRole('button')
  await first.focus()
  await page.keyboard.press('Enter')
  await expect(first).toHaveAttribute('aria-expanded', 'true')
  await expect(rows.nth(0).getByRole('link')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(rows.nth(0).getByRole('link')).toBeHidden()
})

test('do it for real is one folded line on finished levels only, and its tick is kept until progress is erased', async ({ page }) => {
  await begun(page)
  await expect(page.locator('.lb-fold')).toHaveCount(3)
  await page.locator('.lb-toggle').nth(1).click()
  const fold = page.locator('.lb-lv').nth(1).locator('.lb-fold')
  const line = fold.locator('summary')
  const tick = fold.getByRole('checkbox', { name: 'I did this on my own computer' })
  await expect(line).toHaveText('Do it for real')
  await expect(fold.locator('ol')).toBeHidden()
  await line.focus()
  await page.keyboard.press('Enter')
  await expect(fold.locator('li').first()).toBeVisible()
  await tick.check()
  await expect(line).toHaveText('Done for real')
  await expect(fold.locator('ol')).toBeVisible()
  await page.reload()
  await page.locator('.lb-toggle').nth(1).click()
  await expect(line).toHaveText('Done for real')
  await expect(page.locator('.lb-stats .stat-cell')).toHaveCount(3)
  await line.click()
  await tick.uncheck()
  await expect(line).toHaveText('Do it for real')
  await tick.check()
  await page.getByRole('button', { name: 'Erase progress' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /erase/i }).last().click()
  await expect(page.locator('.lb-fold')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('gitowl.progress') ?? '')).not.toContain('"doneForReal":true')
})

test('do it for real shows the steps of the terminal and host the player uses', async ({ page }) => {
  await begun(page, 'light', { shell: 'powershell', host: 'gitlab', levels: { 2: record(true), 14: record(true) } })
  await expect(page.locator('.lb-fold')).toContainText('New-Item')
  await page.getByRole('main').getByRole('combobox').selectOption('pro')
  await expect(page.locator('.lb-fold')).toContainText('glab')
  await expect(page.locator('.lb-fold')).not.toContainText('gh pr')
})

test('the set picker shows the Pro levels and back', async ({ page }) => {
  await begun(page)
  const picker = page.getByRole('main').getByRole('combobox')
  await picker.selectOption('pro')
  await expect(page.locator('.lb-lv')).toHaveCount(9)
  await expect(page.locator('.lb-stats')).toContainText('0 of 9')
  await picker.selectOption('rookie')
  await expect(page.locator('.lb-stats')).toContainText('3 of 8')
})

test('the progress box has its picture on a wide screen only; on the phone everything shares one left edge', async ({ page }) => {
  await begun(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.locator('.lb-safe-art')).toBeVisible()
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(page.locator('.lb-safe-art')).toBeHidden()
  }
  await page.setViewportSize({ width: 390, height: 844 })
  const left = await page.locator('.lb-safe').evaluate((box) => ['h2', 'p', '.sticker-btn'].map((part) => Math.round(box.querySelector(part)!.getBoundingClientRect().left)))
  expect(new Set(left).size).toBe(1)
})

test('the windows that open from the progress box keep their own edge, not the blue of the box', async ({ page }) => {
  await begun(page)
  await page.getByRole('button', { name: 'Erase progress' }).click()
  const edges = await page.evaluate(() => [document.querySelector('dialog')!, document.documentElement].map((el) => getComputedStyle(el).getPropertyValue('--sticker-line').trim()))
  expect(edges[0]).toBe(edges[1])
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).toHaveCount(0)
  await expect(page.locator('.lb-stats')).toContainText('3 of 8')
})

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`the Logbook fits a ${width} px screen with every row open, light and dark`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await begun(page, width === 390 || width === 1440 ? 'dark' : 'light')
    for (const set of ['rookie', 'pro']) {
      await page.getByRole('main').getByRole('combobox').selectOption(set)
      for (const row of await page.locator('.lb-toggle[aria-expanded="false"]').all().then((all) => all.reverse())) await row.click()
      for (const line of await page.locator('.lb-fold:not([open]) summary').all().then((all) => all.reverse())) await line.click()
      const found = await page.evaluate(() => ({
        side: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        small: [...document.querySelectorAll('.lb-toggle, .lb-panel a, .lb-fold summary, .lb-did, .lb-safe button')].filter((el) => el.getBoundingClientRect().height < 44).length,
        cut: [...document.querySelectorAll('.lb-main *, .lb-status *, .lb-fold *')].filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline').length,
      }))
      expect(found).toEqual({ side: expect.any(Number), small: 0, cut: 0 })
      expect(found.side).toBeLessThanOrEqual(0)
    }
  })
}
