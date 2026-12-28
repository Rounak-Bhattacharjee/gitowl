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

const pick = (page: Page, name: 'Current' | 'Incoming' | 'Both') => sheet(page).getByRole('radio', { name: new RegExp(`^Accept ${name}`) })
const save = (page: Page) => sheet(page).getByRole('button', { name: 'Save', exact: true })
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Editing index.html' })

async function play(page: Page, size: string, theme: 'light' | 'dark') {
  await clash(page, theme)
  await run(page, 'code index.html')
  await expect(sheet(page)).toBeVisible()
  await expect(sheet(page).getByRole('heading', { name: 'Choose what stays' })).toBeVisible()
  await expect(sheet(page)).toContainText('1 conflict in index.html.')
  await expect(pick(page, 'Current')).toBeVisible()
  // As wide as every other sheet: edge to edge on a phone.
  if (size === 'phone') expect((await sheet(page).boundingBox())!.width).toBe(page.viewportSize()!.width)
  // Nothing is picked yet, so there is nothing to save.
  await expect(save(page)).toHaveAttribute('aria-disabled', 'true')
  await page.waitForTimeout(500)
  await shot(page, `${size}-${theme}-editor-conflict`)
  // No side scrolling, and every button is at least 44 px tall.
  const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
  expect(scroll).toBeLessThanOrEqual(client)
  const heights = await sheet(page).locator('button, label').evaluateAll((targets) => targets.map((target) => target.getBoundingClientRect().height))
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44)
  // Edit by hand sits under Save, centred on it.
  const [button, link] = await Promise.all([save(page).boundingBox(), sheet(page).getByRole('button', { name: 'Edit by hand' }).boundingBox()])
  expect(link!.y).toBeGreaterThanOrEqual(button!.y + button!.height)
  expect(Math.abs(link!.x + link!.width / 2 - (button!.x + button!.width / 2))).toBeLessThan(2)

  // A pick can change, and never closes the sheet.
  await pick(page, 'Current').check()
  await expect(sheet(page)).toContainText('index.html is ready to save.')
  await pick(page, 'Incoming').check()
  await expect(pick(page, 'Current')).not.toBeChecked()
  await expect(sheet(page)).toBeVisible()
  await expect(save(page)).not.toHaveAttribute('aria-disabled')
  await shot(page, `${size}-${theme}-editor-picked`)
  await save(page).click()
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
  await pick(page, 'Current').check()
  await expect(sheet(page).getByRole('button', { name: 'Close without saving' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toBeHidden()
  await expect(page.getByRole('textbox', { name: 'Command' })).toBeFocused()
  await run(page, 'cat index.html')
  await expect(page.locator('.term-screen')).toContainText('<<<<<<< HEAD')
})

test('by keyboard: Save with nothing picked goes to the choices, and arrows change the pick', async ({ page }) => {
  await clash(page, 'light')
  await run(page, 'code index.html')
  await save(page).focus()
  await page.keyboard.press('Enter')
  await expect(sheet(page)).toBeVisible()
  await expect(pick(page, 'Current')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(pick(page, 'Current')).toBeChecked()
  await page.keyboard.press('ArrowDown')
  await expect(pick(page, 'Incoming')).toBeChecked()
  await expect(sheet(page)).toBeVisible()
})

test('Edit by hand starts from the pick, and Back to choices keeps it', async ({ page }) => {
  await clash(page, 'light')
  await run(page, 'code index.html')
  await pick(page, 'Current').check()
  await sheet(page).getByRole('button', { name: 'Edit by hand' }).click()
  const text = sheet(page).getByRole('textbox', { name: 'Text of index.html' })
  await expect(text).toHaveValue(/Hours: 8 to 4/)
  await expect(text).not.toHaveValue(/<<<<<<<|Holiday/)
  await sheet(page).getByRole('button', { name: 'Back to choices' }).click()
  await expect(pick(page, 'Current')).toBeChecked()
})

test('with two conflicts, Save waits for both picks', async ({ page }) => {
  await clash(page, 'light')
  const clashed = (mine: string, theirs: string) => ['<<<<<<< HEAD', mine, '=======', theirs, '>>>>>>> other']
  const file = ['top', ...clashed('one', 'uno'), 'middle', ...clashed('two', 'dos')]
  await run(page, 'code index.html')
  await sheet(page).getByRole('button', { name: 'Edit by hand' }).click()
  await sheet(page).getByRole('textbox', { name: 'Text of index.html' }).fill(`${file.join('\n')}\n`)
  await expect(sheet(page)).toContainText('Remove the marker lines')
  await save(page).click()
  await run(page, 'code index.html')
  await expect(sheet(page)).toContainText('2 conflicts in index.html.')
  const first = sheet(page).getByRole('radiogroup', { name: 'Conflict 1 of 2' })
  const second = sheet(page).getByRole('radiogroup', { name: 'Conflict 2 of 2' })
  await first.getByRole('radio', { name: /^Accept Incoming/ }).check()
  await expect(sheet(page)).toContainText('1 conflict in index.html.')
  // Playwright waits for a waiting Save to wake up; a player just presses it.
  await save(page).click({ force: true })
  await expect(second.getByRole('radio', { name: /^Accept Current/ })).toBeFocused()
  await second.getByRole('radio', { name: /^Accept Both/ }).check()
  await shot(page, 'desk-light-editor-two')
  await save(page).click()
  await expect(sheet(page)).toBeHidden()
  await run(page, 'cat index.html')
  await expect(page.locator('.term-screen')).toContainText(/top\s*uno\s*middle\s*two\s*dos/)
})

test('Edit by hand shows the whole text, and a hand-made fix is saved', async ({ page }) => {
  await clash(page, 'light')
  await run(page, 'code index.html')
  await sheet(page).getByRole('button', { name: 'Edit by hand' }).click()
  const text = sheet(page).getByRole('textbox', { name: 'Text of index.html' })
  await expect(text).toHaveValue(/<<<<<<< HEAD/)
  await shot(page, 'desk-light-editor-hand')
  await text.fill('<h1>Hi</h1>\n<p>Hours: 9 to 6</p>\n')
  await save(page).click()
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
