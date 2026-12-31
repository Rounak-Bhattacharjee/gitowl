import { expect, test, type Page } from '@playwright/test'

const ending = (page: Page) => page.getByRole('region', { name: 'Then do it for real.' })
const blink = (page: Page) => page.locator('.real-caret').evaluate((caret) => getComputedStyle(caret).animationName)

test('the closing button starts the game, from the keyboard too', async ({ page }) => {
  await page.goto('/')
  const start = ending(page).getByRole('button', { name: 'Start the game' })
  await start.focus()
  await page.keyboard.press('Enter')
  await expect(ending(page)).toHaveCount(0)
  await expect(page).not.toHaveURL(/\/$/)
})

test('the cursor waits until the terminal is on screen, blinks, and again under the mouse', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await expect(page.locator('.real-caret')).toBeAttached()
  expect(await blink(page)).toBe('none')
  const card = page.locator('.real-term')
  await card.scrollIntoViewIfNeeded()
  await expect.poll(() => blink(page)).toBe('caret')
  await card.hover()
  await expect.poll(() => blink(page)).toBe('caret-again')
  await expect(card).not.toHaveCSS('transform', 'none')
})

test('with reduced motion the closing terminal stands still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const card = page.locator('.real-term')
  await card.scrollIntoViewIfNeeded()
  await expect(card).toHaveClass(/is-in/)
  await card.hover()
  expect(await blink(page)).toBe('none')
  await expect(card).toHaveCSS('transform', 'none')
})

for (const width of [320, 390, 820, 1280]) {
  test(`the ending and the footer fit at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    await expect(ending(page)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    for (const link of await page.getByRole('contentinfo').getByRole('link').all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })
}
