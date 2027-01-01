import { expect, test, type Page } from '@playwright/test'

const DESK = { width: 1280, height: 900 }
const PHONE = { width: 390, height: 844 }
async function learn(page: Page, size = DESK, theme = 'light', hash = '#/learn') {
  await page.setViewportSize(size)
  await page.addInitScript((text) => localStorage.getItem('gitowl.progress') ?? localStorage.setItem('gitowl.progress', text), JSON.stringify({ version: 1, theme, shell: 'gitbash', setupDone: true, levels: {} }))
  await page.goto(`/${hash}`)
}
const tab = (page: Page, name: RegExp) => page.getByRole('tab', { name })

test('the terminal answers each command, and git saves a change step by step', async ({ page }) => {
  await learn(page)
  await page.getByRole('button', { name: 'Run pwd' }).click()
  await expect(page.getByRole('tabpanel')).toContainText('/c/Users/you')
  await expect(page.getByRole('tabpanel')).toContainText('That is the folder this terminal stands in')
  await tab(page, /What is git/).click()
  for (const [button, answer] of [['Change the bakery hours', 'The file changed'], ['Save a commit', 'That commit is a snapshot'], ['See the history', 'Every commit is listed'], ['Start over', 'Change the file, save it']]) {
    await page.getByRole('button', { name: button }).click()
    await expect(page.getByRole('tabpanel')).toContainText(answer)
  }
  // Going back keeps what was run.
  await tab(page, /What is a terminal/).click()
  await expect(page.getByRole('tabpanel')).toContainText('/c/Users/you')
})

test('the three cards work with the arrow keys, Home and End', async ({ page }) => {
  await learn(page)
  // The page puts focus on its title when it opens; a card focused before that would lose it again.
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await tab(page, /What is a terminal/).focus()
  for (const [key, name] of [['ArrowRight', /What is git/], ['End', /Set up/], ['ArrowRight', /What is a terminal/], ['ArrowLeft', /Set up/], ['Home', /What is a terminal/]] as const) {
    await page.keyboard.press(key)
    await expect(tab(page, name)).toBeFocused()
    await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
  }
})

test('setup follows the picked system and counts the ticked steps', async ({ page }) => {
  await learn(page)
  await tab(page, /Set up/).click()
  const panel = page.getByRole('tabpanel')
  await panel.getByRole('combobox').selectOption('mac')
  await expect(panel).toContainText('xcode-select --install')
  await panel.getByRole('combobox').selectOption('linux')
  await expect(panel).toContainText('sudo dnf install git')
  for (const at of [0, 1, 2]) await panel.getByRole('checkbox').nth(at).check()
  await expect(panel).toContainText('All three done')
  await panel.getByRole('checkbox').nth(1).uncheck()
  await expect(panel).toContainText('2 of 3 done')
})

test('one answer is open at a time, and the "?" address lands on the questions', async ({ page }) => {
  await learn(page, DESK, 'light', '#/learn/faq')
  await expect(page.locator('#learn-faq')).toBeFocused()
  await expect(page.locator('#learn-faq')).toBeInViewport()
  const rows = page.locator('.faq-q')
  await rows.nth(0).click()
  await rows.nth(2).click()
  await expect(rows.nth(0)).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('.faq-a:visible')).toHaveCount(1)
  await rows.nth(2).click()
  await expect(page.locator('.faq-a:visible')).toHaveCount(0)
})

test('the last button starts the game', async ({ page }) => {
  await learn(page)
  await page.getByRole('button', { name: 'Play GitOwl' }).click()
  await expect(page).toHaveURL(/#\/level\/1$/)
})

test('on the phone every step starts on the same left edge', async ({ page }) => {
  await learn(page, PHONE)
  const row = page.locator('.how-acc').nth(2)
  await row.locator('summary').click()
  const left = await row.evaluate((step) => ['.how-caption', '.pick select', '.learn-steps h3', '.cmd', '.learn-done input', '.lb-note .icon'].map((part) => Math.round(step.querySelector(part)!.getBoundingClientRect().left)))
  expect(Math.max(...left) - Math.min(...left)).toBeLessThanOrEqual(3)
})

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`What the what! fits a ${width} px screen in every state, light and dark`, async ({ page }) => {
    await learn(page, { width, height: 800 }, width === 390 || width === 1440 ? 'dark' : 'light')
    const phone = width <= 640
    for (const at of [0, 1, 2]) {
      if (!phone) await page.getByRole('tab').nth(at).click()
      else if (at) await page.locator('.how-acc > summary').nth(at).click()
      await page.locator('.faq-q').nth(at).click()
      const found = await page.evaluate(() => ({
        side: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
        small: [...document.querySelectorAll('main :is(button, select, summary, label.learn-done, a)')].filter((el) => el.getClientRects().length && el.getBoundingClientRect().height < 44).map((el) => el.textContent),
        cut: [...document.querySelectorAll('.card-text *, .faq-q span, .how-side *')].filter((el) => el.getClientRects().length && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline' && !el.closest('.pic-box, .thick, .sr-only')).map((el) => el.className),
      }))
      expect(found).toEqual({ side: 0, small: [], cut: [] })
    }
  })
}
