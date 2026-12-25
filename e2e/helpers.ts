import { expect, type Page } from '@playwright/test'

export const KEY = 'gitowl.progress'
export const PHONE = { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true }

/** Saves progress in the browser before the page under test loads. Pass nothing to start with empty storage. */
export async function seed(page: Page, saved: object | string | null = { version: 1, setupDone: true, levels: {} }) {
  await page.goto('/')
  await page.evaluate(([key, value]) => (value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value)), [KEY, saved === null ? null : typeof saved === 'string' ? saved : JSON.stringify(saved)] as const)
  // At once, so the page that was already running cannot write its own state back over the seed.
  await page.reload()
}

export const saved = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), KEY)

/** Opens a level and puts Mia's note away if it opened by itself. */
export async function openLevel(page: Page, id: number) {
  await page.goto(`/#/level/${id}`)
  await page.reload()
  // The reload can return before the app has drawn, and the note only exists once it has.
  await page.locator('.term-input').waitFor()
  // The note is in the page from the first draw but opens a moment later: checking only for an open one could miss it,
  // and then it opened over whatever the test tapped next.
  const note = page.locator('dialog.level-note')
  if (await note.count()) {
    await expect(note).toHaveAttribute('open', '')
    await note.getByRole('button', { name: 'Start' }).click()
    await expect(note).toHaveCount(0)
  }
  await expect(page.getByRole('textbox', { name: 'Command' })).toBeVisible()
}

export async function run(page: Page, command: string) {
  const input = page.getByRole('textbox', { name: 'Command' })
  await input.fill(command)
  await input.press('Enter')
}

/** The commands that solve level 1 in Git Bash. */
export const LEVEL_1 = 'cd projects/juniper-bakery/docs'
