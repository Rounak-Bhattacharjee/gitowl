import { expect, test } from '@playwright/test'

test('the new words open from Mia’s note and fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  for (const [path, term] of [['#/level/8', 'Upstream'], ['#/level/12', 'Rebase']]) {
    await page.goto(`/${path}`)
    const note = page.locator('dialog.level-note')
    await expect(note.getByText(term, { exact: true })).toBeHidden()
    await note.getByRole('heading', { name: /^New words/ }).click()
    await expect(note.getByText(term, { exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  }
})
