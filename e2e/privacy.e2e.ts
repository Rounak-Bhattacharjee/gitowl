import { expect, test } from '@playwright/test'
import { KEY, LEVEL_1, openLevel, PHONE, run, saved, seed } from './helpers'

const PASSED = { version: 1, setupDone: true, xp: 75, streak: 2, theme: 'dark', levels: { 1: { started: true, passed: true, stars: 2, hintsUsed: 1 } } }

test('Privacy and terms: opens from the footer, Back returns, keyboard closes the confirm', async ({ page }) => {
  await seed(page, PASSED)
  await page.goto('/')
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy and terms' }).click()
  await expect(page).toHaveURL(/#\/privacy$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy and terms' })).toBeFocused()
  await expect(page).toHaveTitle(/Privacy and terms/)

  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await page.goForward()

  const clear = page.getByRole('button', { name: 'Clear my data' })
  await clear.focus()
  await page.keyboard.press('Enter')
  const confirm = page.getByRole('dialog', { name: 'Clear all saved data?' })
  await expect(confirm).toBeVisible()
  await expect(confirm.locator('.sticker-btn', { hasText: 'Keep my data' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(confirm).toBeHidden()
  await expect(clear).toBeFocused()
  expect(await saved(page)).toMatchObject({ xp: 75 })
})

test('Clear my data removes the saved item, the theme and the level behind the page, and survives a reload', async ({ page }) => {
  await seed(page, { ...PASSED, setupDone: true })
  await openLevel(page, 1)
  await run(page, LEVEL_1)
  await page.goto('/#/privacy')
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy and terms' })).toBeVisible()
  expect(await saved(page)).not.toBeNull()

  await page.getByRole('button', { name: 'Clear my data' }).click()
  await page.getByRole('dialog', { name: 'Clear all saved data?' }).locator('.sticker-btn', { hasText: 'Clear my data' }).click()
  await expect(page.locator('.float-note')).toHaveText('Cleared.')
  await expect(page.getByRole('status').filter({ hasText: 'Cleared.' })).toHaveCount(1)
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull()
  expect(await page.evaluate(() => localStorage.length)).toBe(0)

  // The level that was running behind the page is gone too: Play starts a fresh game, not the old record.
  await page.reload()
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull()
  await page.goto('/')
  await expect(page.getByRole('contentinfo')).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull()
})

test('the confirm can be cancelled by its button and reloading leaves the data alone', async ({ page }) => {
  await seed(page, PASSED)
  await page.goto('/#/privacy')
  await page.getByRole('button', { name: 'Clear my data' }).click()
  await page.locator('dialog .sticker-btn', { hasText: 'Keep my data' }).click()
  expect(await saved(page)).toMatchObject({ xp: 75 })
  await page.getByRole('button', { name: 'Clear my data' }).click()
  await page.reload()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await saved(page)).toMatchObject({ xp: 75 })
})

test('Import asks before it replaces progress, and keeping it changes nothing', async ({ page }) => {
  await seed(page, PASSED)
  await page.reload()
  await page.goto('/#/logbook')
  const file = { name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 1, xp: 0, levels: {} })) }
  const input = page.locator('input[type=file]')
  const confirm = page.getByRole('dialog', { name: 'Replace your progress?' })

  await input.setInputFiles(file)
  await expect(confirm.locator('.sticker-btn', { hasText: 'Keep my progress' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(confirm).toBeHidden()
  await expect(page.getByRole('button', { name: 'Import progress', exact: true })).toBeFocused()
  expect(await saved(page)).toMatchObject({ xp: 75 })

  // The same file can be picked again, and this time it goes in.
  await input.setInputFiles(file)
  await confirm.getByRole('button', { name: 'Replace progress' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Imported.' })).toBeVisible()
  expect(await saved(page)).toMatchObject({ xp: 0 })
})

test.describe('on a phone, 375 px wide', () => {
  test.use(PHONE)

  test('the menu leads to Privacy and terms and nothing scrolls sideways', async ({ page }) => {
    await seed(page, PASSED)
    await page.goto('/#/learn')
    await page.getByRole('button', { name: 'Menu' }).click()
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Privacy and terms' }).click()
    await expect(page).toHaveURL(/#\/privacy$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy and terms' })).toBeVisible()
    const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
    expect(scroll).toBeLessThanOrEqual(client)
    await page.goBack()
    await expect(page).toHaveURL(/#\/learn$/)
  })
})
