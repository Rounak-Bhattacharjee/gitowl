import { expect, test, type Page } from '@playwright/test'
import { openLevel, PHONE, run, seed } from './helpers'

test.use(PHONE)

/** Fully on screen, and not clipped by the card around it. */
async function inView(page: Page, selector: string) {
  const hidden = await page.locator(selector).first().evaluate((element) => {
    const box = element.getBoundingClientRect()
    let bottom = innerHeight
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      if (getComputedStyle(parent).overflowY !== 'visible') bottom = Math.min(bottom, parent.getBoundingClientRect().bottom)
    }
    return Math.round(box.bottom - bottom)
  })
  expect(hidden, `${selector} is cut off`).toBeLessThanOrEqual(0)
}

for (const [width, height] of [[320, 568], [375, 553]] as const) {
  for (const shell of ['gitbash', 'powershell'] as const) {
    test.describe(() => {
    // Set up front: resizing a page that is already open can hang in Firefox.
    test.use({ viewport: { width, height } })
    test(`Hint, Check it and the goal stay on screen at ${width}x${height} in ${shell}`, async ({ page }) => {
      await seed(page, { version: 1, setupDone: true, shell, levels: {} })
      await page.reload()
      // Level 2 has the most words; 14 has a two-line title and goal.
      for (const id of [2, 14]) {
        await openLevel(page, id)
        await inView(page, '.level-foot .check')
        await inView(page, '.level-task')
        await inView(page, '.prompt')
        // A failed check makes the foot taller.
        await page.getByRole('button', { name: 'Check it' }).click()
        await inView(page, '.level-foot .button')
        await inView(page, '.prompt')
      }
    })
    })
  }
}

test.describe('narrow phone', () => {
  test.use({ viewport: { width: 320, height: 568 } })
  test('the shell buttons hold their names', async ({ page }) => {
    await seed(page, null)
    await page.goto('/#/setup/terminal')
    await page.getByRole('button', { name: 'Start setup' }).click()
    const spill = await page.locator('.setup-seg label').evaluateAll((labels) => labels.map((label) => label.scrollWidth - label.clientWidth))
    expect(Math.max(...spill)).toBeLessThanOrEqual(0)
  })
})

test('a past command is at least 24px to tap, and a hint keeps gift-cards whole', async ({ page }) => {
  await seed(page)
  await page.reload()
  await openLevel(page, 14)
  await run(page, 'git status')
  // Typing hides the foot on a touch screen.
  await page.getByRole('textbox', { name: 'Command' }).blur()
  expect((await page.locator('.again').first().boundingBox())!.height).toBeGreaterThanOrEqual(24)
  await page.getByRole('button', { name: /^Hint/ }).click()
  const hint = page.getByRole('dialog')
  await expect(hint).toContainText('gift-cards')
  await expect(hint.locator('code', { hasText: /^-cards$/ })).toHaveCount(0)
})
