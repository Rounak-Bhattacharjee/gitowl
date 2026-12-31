import { expect, test, type Page } from '@playwright/test'

const places = (page: Page) => page.locator('.band-track').evaluateAll((all) => all.map((each) => new DOMMatrix(getComputedStyle(each).transform).m41))
/** How far both lines go in a third of a second. */
async function moved(page: Page) {
  const before = await places(page)
  await page.waitForTimeout(350)
  return (await places(page)).map((at, line) => at - before[line])
}

test('the band rolls both ways, and stops for the mouse and for the keyboard button', async ({ page, browserName }) => {
  await page.goto('/')
  const lines = page.locator('.band-lines')
  await lines.scrollIntoViewIfNeeded()
  await expect(lines).not.toHaveAttribute('data-still')
  const [get, type] = await moved(page)
  expect(get).toBeLessThan(0)
  expect(type).toBeGreaterThan(0)

  await lines.hover()
  await expect(lines).toHaveAttribute('data-still', '')
  expect(await moved(page)).toEqual([0, 0])
  await page.mouse.move(2, 2)
  await expect(lines).not.toHaveAttribute('data-still')

  const pause = page.getByRole('button', { name: 'Pause the scrolling words' })
  await expect(pause).toHaveCSS('opacity', '0')
  // Real key presses: only those make the button show itself. Safari reaches buttons with Option and Tab.
  for (let press = 0; press < 40 && !(await pause.evaluate((each) => each === document.activeElement)); press++) await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
  await expect(pause).toHaveCSS('opacity', '1')
  await page.keyboard.press('Enter')
  await expect(pause).toHaveAttribute('aria-pressed', 'true')
  await expect(lines).toHaveAttribute('data-still', '')
})

test('with reduced motion the band stands still and shows every word once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.locator('.band').scrollIntoViewIfNeeded()
  expect(await moved(page)).toEqual([0, 0])
  await expect(page.locator('.band-label:visible')).toHaveCount(16)
  await expect(page.locator('.band-pause')).toBeHidden()
})
