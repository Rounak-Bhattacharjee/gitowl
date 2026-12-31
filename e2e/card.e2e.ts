import { expect, test, type Page } from '@playwright/test'

const passed = { started: true, passed: true, failedChecks: 0, hintsUsed: 0, stars: 3, goalsMet: 2, goalsTotal: 2, metGoals: [0, 1], startedAt: null, passedAt: null, attempts: 1 }
async function fade(page: Page, done: number) {
  const levels = Object.fromEntries(Array.from({ length: done }, (_, at) => [at + 1, passed]))
  const saved = { version: 1, theme: 'light', shell: 'gitbash', host: null, setupDone: true, xp: 90, streak: 1, currentLevel: done + 1, lastActiveDate: '2027-01-01', levels }
  await page.setViewportSize({ width: 1100, height: 900 })
  await page.addInitScript((text) => localStorage.setItem('gitowl.progress', text), JSON.stringify(saved))
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  return () => page.locator('.is-back > .ticket-body .mini-term').evaluate((code) => parseFloat(getComputedStyle(code, '::after').height))
}

test('code that is longer than the terminal card fades out at its edge', async ({ page }) => {
  const height = await fade(page, 13)
  await expect.poll(height).toBeGreaterThan(20)
})

test('code that fits has no fade over it', async ({ page }) => {
  const height = await fade(page, 1)
  await expect.poll(height).toBe(0)
})
