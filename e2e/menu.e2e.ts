import { expect, test, type Page } from '@playwright/test'

/** The colour of the first menu row's words and of the row itself, while it is held down. */
async function pressed(page: Page, hash: string, name: string) {
  await page.goto('about:blank')
  await page.goto(`/${hash}`)
  await page.locator('.menu-button:visible').click()
  const row = page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name })
  await row.hover()
  await page.mouse.down()
  const colours = () => row.evaluate((link) => [getComputedStyle(link).color, getComputedStyle(link).backgroundColor])
  await expect.poll(async () => (await colours())[0]).toBe('rgb(255, 255, 255)')
  // Let the short colour change finish.
  await page.waitForTimeout(250)
  const found = await colours()
  await page.mouse.move(1, 1)
  await page.mouse.up()
  return found
}

test('a pressed menu row has the same readable colours on the homepage as on the other pages', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await pressed(page, '#/', 'Logbook')).toEqual(await pressed(page, '#/learn', 'Logbook'))
})
