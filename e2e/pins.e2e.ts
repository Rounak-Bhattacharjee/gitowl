import { expect, test, type Page } from '@playwright/test'

const passed = { started: true, passed: true, failedChecks: 0, hintsUsed: 0, stars: 3, goalsMet: 2, goalsTotal: 2, metGoals: [0, 1], startedAt: null, passedAt: null, attempts: 1 }
async function home(page: Page, done: number) {
  const levels = Object.fromEntries(Array.from({ length: done }, (_, at) => [at + 1, passed]))
  const saved = { version: 1, theme: 'light', shell: 'gitbash', host: null, setupDone: true, xp: done * 90, streak: 1, currentLevel: Math.min(done + 1, 17), lastActiveDate: '2027-01-01', levels }
  await page.addInitScript((text) => localStorage.setItem('gitowl.progress', text), JSON.stringify(saved))
  await page.goto('/')
}
const shelf = (page: Page) => page.getByRole('region', { name: 'Pin shelf' })

test('the shelf stays away until a first level is passed', async ({ page }) => {
  await home(page, 0)
  await expect(page.locator('#path')).toBeVisible()
  await expect(shelf(page)).toHaveCount(0)
})

test('winning the first pin does not move the page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await home(page, 7)
  await expect(shelf(page)).toContainText('1 level left until Rookie is yours.')
  await expect(shelf(page).getByText('Click a pin to share it.')).toBeHidden()
  await expect(shelf(page).getByRole('button')).toHaveCount(0)
  await expect(page.locator('.np-bits')).toHaveCount(0)
  const before = (await shelf(page).boundingBox())!.height

  await page.goto('about:blank')
  await home(page, 8)
  await expect(shelf(page).getByText('Click a pin to share it.')).toBeVisible()
  expect((await shelf(page).boundingBox())!.height).toBe(before)
})

test('a won pin turns once under the mouse, a grey one stands still, and a click opens the share window', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await home(page, 10)
  await shelf(page).getByRole('list').scrollIntoViewIfNeeded()
  await expect(shelf(page)).toHaveClass(/is-in/)
  const items = shelf(page).getByRole('listitem')
  await items.nth(1).hover()
  await expect(items.nth(1)).not.toHaveClass(/go/)
  await items.nth(0).hover()
  await expect(items.nth(0)).toHaveClass(/go/)
  await expect(items.nth(0)).not.toHaveClass(/go/)
  await shelf(page).getByRole('button', { name: 'Share Rookie pin' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('the share window opens from the keyboard, and Escape comes back to the pin', async ({ page }) => {
  await home(page, 17)
  await expect(shelf(page).getByRole('button')).toHaveCount(2)
  const pin = shelf(page).getByRole('button', { name: 'Share Pro pin' })
  await pin.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(pin).toBeFocused()
})
