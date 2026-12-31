import { expect, test, type Page } from '@playwright/test'

const record = (passed: boolean) => ({ started: true, passed, failedChecks: 0, hintsUsed: 0, stars: passed ? 2 : 0, goalsMet: passed ? 2 : 1, goalsTotal: 2, metGoals: passed ? [0, 1] : [0], startedAt: null, passedAt: null, attempts: 1 })
/** Three levels done, the fourth begun. */
async function begun(page: Page) {
  const saved = { version: 1, theme: 'light', shell: 'gitbash', host: null, setupDone: true, xp: 280, streak: 3, currentLevel: 4, lastActiveDate: '2026-12-31', levels: { 1: record(true), 2: record(true), 3: record(true), 4: record(false) } }
  await page.addInitScript((text) => localStorage.setItem('gitowl.progress', text), JSON.stringify(saved))
  await page.goto('/')
}

test('each level card says how far you are, in words and on its sticker', async ({ page }) => {
  await begun(page)
  const cards = page.locator('.lv-grid button')
  await expect(cards).toHaveCount(8)
  await expect(cards.nth(1)).toHaveAccessibleName(/^Level 2, Tidy up, done, 2 of 3 stars$/)
  await expect(cards.nth(1).locator('.lc-star.is-on')).toHaveCount(2)
  await expect(cards.nth(3)).toHaveAttribute('aria-current', 'step')
  await expect(cards.nth(3).locator('.lc-tag')).toHaveText('Next')
  await expect(cards.nth(3).locator('.lc-foot')).toHaveText('In progress, 1 of 2 goals')
  await expect(cards.nth(4).locator('.lc-tag')).toHaveCount(0)
})

test('the set picker shows Pro and back, with Master still closed', async ({ page }) => {
  await begun(page)
  const path = page.locator('#path')
  const picker = path.getByRole('combobox')
  await picker.selectOption('pro')
  await expect(path.locator('.lv-grid button')).toHaveCount(9)
  await expect(path.locator('.stats')).toContainText('0 of 9')
  await expect(path.locator('option', { hasText: 'Master' })).toBeDisabled()
  await picker.selectOption('rookie')
  await expect(path.locator('.stats')).toContainText('3 of 8')
})

test('a card opens its level from the keyboard', async ({ page }) => {
  await begun(page)
  await page.locator('.lv-grid button').nth(3).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/level\/4$/)
})

for (const width of [320, 390, 768, 1440]) {
  test(`Your path fits a ${width} px screen, Rookie and Pro`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await begun(page)
    for (const set of ['rookie', 'pro']) {
      await page.locator('#path').getByRole('combobox').selectOption(set)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    }
  })
}
