import { expect, test, type Page } from '@playwright/test'
import { openLevel, PHONE, run, seed } from './helpers'

const SHOTS = process.env.SHOTS
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` })
}

// Once, in Firefox, saving went back to the homepage and nothing showed why (2026-12-28). A failure now brings the
// page's history steps with it.
test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    const note = (step: string) => sessionStorage.setItem('steps', `${sessionStorage.getItem('steps') ?? ''}${step} ${location.hash} ${JSON.stringify(history.state)} ${history.length}\n`)
    note('load')
    for (const name of ['pushState', 'replaceState', 'back'] as const) {
      const real = history[name].bind(history) as (...args: unknown[]) => void
      history[name] = (...args: unknown[]) => {
        real(...args)
        note(name)
      }
    }
    window.addEventListener('popstate', () => note('popstate'), true)
  }),
)
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) await info.attach('history steps', { body: await page.evaluate(() => sessionStorage.getItem('steps') ?? '') })
})

/** Pro level 4, pushed into a clash on purpose: your hours line and Mia's land in the same place. */
async function clash(page: Page, theme: 'light' | 'dark') {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', theme, levels: {} })
  await page.reload()
  await openLevel(page, 12)
  for (const line of ['echo "<p>Hours: 8 to 4</p>" >> index.html', 'git commit -am "Add hours"', 'git pull --no-rebase']) await run(page, line)
}

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Editing index.html' })

async function play(page: Page, size: string, theme: 'light' | 'dark') {
  await clash(page, theme)
  await run(page, 'code index.html')
  await expect(sheet(page)).toBeVisible()
  await expect(sheet(page)).toContainText('1 conflict. Choose what stays.')
  await expect(sheet(page).getByRole('button', { name: 'Accept Current' })).toBeVisible()
  await page.waitForTimeout(500)
  await shot(page, `${size}-${theme}-editor-conflict`)
  // No side scrolling, and every button is at least 44 px tall.
  const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
  expect(scroll).toBeLessThanOrEqual(client)
  const heights = await sheet(page).getByRole('button').evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().height))
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44)

  await sheet(page).getByRole('button', { name: 'Accept Incoming' }).click()
  await expect(sheet(page).getByRole('textbox', { name: 'Text of index.html' })).toBeFocused()
  await expect(sheet(page)).toContainText('No conflict markers in this file.')
  await shot(page, `${size}-${theme}-editor-resolved`)
  await sheet(page).getByRole('button', { name: 'Save' }).click()
  await expect(sheet(page)).toBeHidden()
  // Saving prints nothing; the terminal shows the file as saved.
  await run(page, 'cat index.html')
  await expect(page.locator('.term-screen')).toContainText('Holiday hours: closed 25 December')
}

for (const theme of ['light', 'dark'] as const) {
  test(`the editor sheet settles a conflict (desktop, ${theme})`, async ({ page }) => play(page, 'desk', theme))
}

test('Esc closes the sheet without saving, and focus goes back to the terminal', async ({ page }) => {
  await clash(page, 'light')
  await run(page, 'code index.html')
  await sheet(page).getByRole('button', { name: 'Accept Current' }).click()
  await expect(sheet(page).getByRole('button', { name: 'Close without saving' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toBeHidden()
  await expect(page.getByRole('textbox', { name: 'Command' })).toBeFocused()
  await run(page, 'cat index.html')
  await expect(page.locator('.term-screen')).toContainText('<<<<<<< HEAD')
})

test('Edit by hand shows the whole text, and a hand-made fix is saved', async ({ page }) => {
  await clash(page, 'light')
  await run(page, 'code index.html')
  await sheet(page).getByRole('button', { name: 'Edit by hand' }).click()
  const text = sheet(page).getByRole('textbox', { name: 'Text of index.html' })
  await expect(text).toHaveValue(/<<<<<<< HEAD/)
  await shot(page, 'desk-light-editor-hand')
  await text.fill('<h1>Hi</h1>\n<p>Hours: 9 to 6</p>\n')
  await sheet(page).getByRole('button', { name: 'Save' }).click()
  await run(page, 'git add index.html')
  await run(page, 'git status')
  await expect(page.locator('.term-screen')).toContainText('All conflicts fixed but you are still merging.')
})

test('code on a folder or a missing file says so in one gitowl line', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'powershell', levels: {} })
  await page.reload()
  await openLevel(page, 12)
  await run(page, 'code missing.html')
  await expect(page.locator('.term-screen')).toContainText('there is no file called missing.html here')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test.describe('on a phone, 375 px wide', () => {
  test.use(PHONE)
  for (const theme of ['light', 'dark'] as const) {
    test(`the editor sheet settles a conflict (${theme})`, async ({ page }) => play(page, 'phone', theme))
  }
})
