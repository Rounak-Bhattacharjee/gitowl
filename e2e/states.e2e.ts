import { expect, test } from '@playwright/test'
import { PHONE } from './helpers'

const shot = (name: string) => (process.env.SHOTS ? { path: `${process.env.SHOTS}/${name}.png`, fullPage: true } : undefined)

test('a level that does not exist says so, and leads home', async ({ page }) => {
  await page.goto('/#/level/999')
  await expect(page.getByRole('heading', { name: 'Wrong folder.' })).toBeVisible()
  if (shot('missing-desktop')) await page.screenshot(shot('missing-desktop'))
  await page.getByRole('link', { name: 'Back to home' }).click()
  await expect(page.getByRole('heading', { name: 'Learn git by fixing it.' })).toBeVisible()
})

test('an unknown path gets the same screen, and its links leave the path', async ({ page }) => {
  await page.goto('/404.html')
  await expect(page.getByRole('heading', { name: 'Wrong folder.' })).toBeVisible()
  await page.getByRole('link', { name: 'See the levels' }).click()
  await expect(page).toHaveURL(/\/#path$/)
  await expect(page.getByRole('heading', { name: 'Your path' })).toBeVisible()
})

test('not found fits narrow screens', async ({ page }) => {
  for (const width of [320, 375, 768]) {
    await page.setViewportSize({ width, height: 740 })
    await page.goto('/#/nope')
    await expect(page.getByRole('heading', { name: 'Wrong folder.' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    if (shot(`missing-${width}`)) await page.screenshot(shot(`missing-${width}`))
  }
})

test('a crash shows a way out, not a blank page', async ({ page }) => {
  // The homepage formats its numbers while drawing; break that.
  await page.addInitScript(() => {
    Intl.NumberFormat = function () { throw new Error('forced') } as never
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Merge conflict.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reload the page' })).toBeVisible()
  if (shot('crash')) await page.screenshot(shot('crash'))
})

test.describe('on a phone, when the app never arrives', () => {
  test.use(PHONE)

  test('it says loading, then offers a reload', async ({ page }) => {
    await page.route('**/assets/*.js', (route) => route.abort())
    await page.goto('/')
    await expect(page.getByText('Loading GitOwl')).toBeVisible()
    if (shot('boot-loading')) await page.screenshot(shot('boot-loading'))
    // The second screen is timed by CSS, so wait it out.
    await expect(page.getByRole('link', { name: 'Reload the page' })).toBeVisible({ timeout: 20_000 })
    if (shot('boot-stuck')) await page.screenshot(shot('boot-stuck'))
  })
})

test('the Logbook says when the browser is not saving', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new Error('blocked') }
  })
  await page.goto('/#/logbook')
  await expect(page.getByText('This browser isn’t saving your progress', { exact: false })).toBeVisible()
})
