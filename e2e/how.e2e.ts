import { expect, test, type Page } from '@playwright/test'

const how = (page: Page) => page.getByRole('region', { name: 'How it works' })
const tab = (page: Page, name: RegExp) => how(page).getByRole('tab', { name })

test('picking a card shows its example, and the page does not move', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await expect(how(page).getByRole('tabpanel')).toHaveCount(1)
  await expect(how(page).getByRole('tabpanel')).toContainText('git stauts')
  const before = (await how(page).boundingBox())!.height
  for (const [name, shown] of [[/break things/, 'HEAD is now at'], [/see why/, 'newsletter'], [/never be stuck/, 'git branch'], [/mistype/, 'git stauts']] as const) {
    await tab(page, name).click()
    await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
    await expect(how(page).getByRole('tabpanel')).toHaveCount(1)
    await expect(how(page).getByRole('tabpanel')).toContainText(shown)
    expect((await how(page).boundingBox())!.height).toBeCloseTo(before, 1)
  }
})

test('the four cards work with the arrow keys, Home and End', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await tab(page, /mistype/).focus()
  for (const [key, name] of [['ArrowRight', /break things/], ['End', /never be stuck/], ['ArrowRight', /mistype/], ['ArrowLeft', /never be stuck/], ['Home', /mistype/]] as const) {
    await page.keyboard.press(key)
    await expect(tab(page, name)).toBeFocused()
    await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
  }
})

test('on a phone the rows open and close, and nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/')
  const rows = how(page).locator('details')
  await expect(rows).toHaveCount(4)
  for (const at of [1, 2, 3]) {
    await rows.nth(at).locator('summary').click()
    await expect(rows.nth(at)).toHaveAttribute('open', '')
    expect((await rows.nth(at).locator('summary').boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
  await rows.nth(0).locator('summary').click()
  await expect(rows.nth(0)).not.toHaveAttribute('open', '')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('the graph draws itself each time its card is picked, and stands still with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  const running = () => page.locator('.how-stage .graph').evaluate((graph) => graph.getAnimations({ subtree: true }).filter((each) => (each as CSSAnimation).animationName === 'line-draw').length)
  for (const round of [1, 2]) {
    await tab(page, /mistype/).click()
    expect(await running(), `round ${round}, hidden`).toBe(0)
    await tab(page, /see why/).click()
    expect(await running(), `round ${round}, picked`).toBeGreaterThan(0)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await tab(page, /mistype/).click()
  await tab(page, /see why/).click()
  const line = page.locator('.how-stage .graph path').first()
  await expect(line).toHaveCSS('animation-duration', '0s')
})
