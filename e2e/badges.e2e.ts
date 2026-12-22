import { expect, test, type Page } from '@playwright/test'
import { KEY, LEVEL_1, openLevel, PHONE, run, saved, seed } from './helpers'

const SHOTS = process.env.SHOTS
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, animations: 'disabled' })
}

const passed = { started: true, passed: true, stars: 3 }
const done = (...ids: number[]) => Object.fromEntries(ids.map((id) => [id, passed]))
const ROOKIE = [1, 2, 3, 4, 5, 6, 7, 8]
const PRO = [9, 10, 11, 12, 13, 14, 15, 16, 17]

async function start(page: Page, levels: object) {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels })
  await page.reload()
}

const NAME = 'Zqxwv'

/** Everything the page asked for, and everything it kept, so a typed name can be looked for in both. */
const watch = (page: Page) => {
  const requests: string[] = []
  page.on('request', (request) => requests.push(`${request.url()} ${request.postData() ?? ''}`))
  return requests
}
const kept = (page: Page) => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, document.cookie, history.state]))

test('the last Rookie level leads to the pin, the post and then Pro', async ({ page }) => {
  await start(page, done(2, 3, 4, 5, 6, 7, 8))
  await openLevel(page, 1)
  await run(page, LEVEL_1)
  await page.getByRole('button', { name: 'Check it' }).click()
  await page.getByRole('button', { name: 'See your stars' }).click()
  await page.getByRole('button', { name: 'See your pin' }).click()
  const finish = page.getByRole('dialog', { name: 'You completed GitOwl Rookie' })
  await expect(finish).toBeVisible()
  await shot(page, 'finish-rookie')
  await finish.getByRole('button', { name: 'Start the next set' }).click()
  await expect(page).toHaveURL(/#\/level\/9$/)
  await expect(page.getByRole('dialog').getByText('Absolute beginner?')).toHaveCount(0)
})

test('a typed name is drawn on the image and never kept or sent', async ({ page, context, browserName }) => {
  // Only Chromium lets a test grant and read the clipboard.
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const requests = watch(page)
  await start(page, done(...ROOKIE))
  await page.getByRole('button', { name: 'Share Rookie pin' }).click()
  const dialog = page.getByRole('dialog', { name: 'Share your Rookie pin' })
  await shot(page, 'name')
  await dialog.getByRole('textbox', { name: 'Enter your name' }).fill(`${NAME} 🎉<img>`)
  await expect(dialog.getByRole('textbox')).toHaveValue(`${NAME} img`)
  await dialog.getByRole('textbox').fill(NAME)
  await dialog.getByRole('button', { name: 'Create my post' }).click()
  await expect(dialog.getByRole('img', { name: `${NAME} ships with git. Learning git by fixing it` })).toBeVisible()
  await shot(page, 'post')

  const file = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Download image' }).click()
  const download = await file
  expect(download.suggestedFilename()).toBe('gitowl-rookie-post.png')
  if (SHOTS) await download.saveAs(`${SHOTS}/image.png`)

  // No share sheet in the test browser: the image is all there is, with no Share button and no caption.
  await expect(dialog.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0)
  await expect(dialog.getByRole('textbox', { name: 'Caption' })).toHaveCount(0)

  expect(await kept(page)).not.toContain(NAME)
  expect(requests.join('\n')).not.toContain(NAME)
  expect(requests.filter((url) => !/^(http:\/\/localhost:4173|blob:|data:)/.test(url))).toEqual([])

  // Closed and opened again: the name is gone.
  await dialog.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Share Rookie pin' }).click()
  await expect(page.getByRole('dialog').getByRole('textbox')).toHaveValue('')
})

test('where the device can share, there is a caption and Share hands both over', async ({ page, context, browserName }) => {
  // Only Chromium lets a test grant and read the clipboard.
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.addInitScript(() => {
    Object.assign(navigator, {
      canShare: () => true,
      share: async (data: ShareData) => {
        document.documentElement.dataset.shared = `${data.files?.[0].name} ${data.text}`
      },
    })
  })
  await start(page, done(...ROOKIE))
  await page.getByRole('button', { name: 'Share Rookie pin' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Continue without a name' }).click()
  await expect(dialog.getByRole('button', { name: 'Download image' })).toBeVisible()

  // Typing rings the box round the caption and its copy button, not the text field inside it.
  await dialog.getByRole('textbox', { name: 'Caption' }).click()
  await expect(dialog.locator('.post-caption')).toHaveCSS('outline-style', 'solid')
  await expect(dialog.getByRole('textbox', { name: 'Caption' })).toHaveCSS('outline-style', 'none')
  await shot(page, 'post-caption-focus')

  await dialog.getByRole('button', { name: 'Copy caption' }).click()
  await expect(dialog.getByRole('status')).toHaveText('Caption copied.')
  if (browserName === 'chromium') {
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied.split(/\r?\n/)).toEqual([expect.stringContaining('I’m not an engineer'), expect.stringMatching(/^http:\/\/localhost:4173\/$/)])
  }

  await dialog.getByRole('button', { name: 'Share', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-shared', /^gitowl-rookie-post\.png I’m not an engineer/)
})

test('the Logbook holds both pins, and the header none', async ({ page }) => {
  await start(page, done(...ROOKIE, ...PRO))
  await page.goto('/#/logbook')
  await expect(page.getByRole('list', { name: 'Pin shelf' }).getByRole('button')).toHaveCount(2)
  await expect(page.locator('header .pin')).toHaveCount(0)
  await expect(page.getByText('Rookie and Pro are yours. Master is on the way.')).toBeVisible()
  await expect(page.getByText('Click a pin to share it.')).toBeVisible()
  await shot(page, 'logbook')
  await page.goto('/#/')
  await page.getByRole('list', { name: 'Pin shelf' }).scrollIntoViewIfNeeded()
  await shot(page, 'home-shelf')
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await shot(page, 'home-shelf-dark')
  await page.getByRole('button', { name: 'Share Pro pin' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Continue without a name' }).click()
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible()
  await shot(page, 'post-pro-dark')
})

test('the shelf stays away until a first level is passed', async ({ page }) => {
  const shelf = page.getByRole('list', { name: 'Pin shelf' })
  await start(page, { 1: { started: true } })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(shelf).toHaveCount(0)
  await page.goto('/#/logbook')
  await expect(page.getByRole('heading', { level: 1, name: 'Logbook' })).toBeVisible()
  await expect(shelf).toHaveCount(0)
  await start(page, done(1))
  await expect(shelf).toBeVisible()
  await expect(page.getByText('7 levels left until Rookie is yours.')).toBeVisible()
  await expect(page.getByText('a pin to share it.')).toHaveCount(0)
  await expect(page.locator('.pin-confetti')).toHaveCount(0)
  await page.goto('/#/')
  await expect(shelf).toBeVisible()
})

test('nothing to share before a set is finished, or with broken saved data', async ({ page }) => {
  await start(page, done(1, 2, 3))
  await expect(page.getByRole('list', { name: 'Pin shelf' }).getByRole('button')).toHaveCount(0)
  await page.evaluate((key) => localStorage.setItem(key, '{broken'), KEY)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Pin shelf' }).getByRole('button')).toHaveCount(0)
})

test('Pro 1 points an absolute beginner to Rookie, until Rookie is done', async ({ page }) => {
  await start(page, {})
  // No reload after this: Mia's note opens by itself only on the first visit.
  await page.goto('/#/level/9')
  await expect(page.getByRole('dialog').getByText('Absolute beginner?')).toBeVisible()
  await shot(page, 'beginner')
  await page.getByRole('link', { name: 'Start with Rookie' }).click()
  await expect(page).toHaveURL(/#\/level\/1$/)
  await expect.poll(async () => (await saved(page)).currentLevel).toBe(1)
})

test.describe('phone', () => {
  test.use(PHONE)
  test('the post creator fits 375 px', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await start(page, done(...ROOKIE))
    await shot(page, 'phone-home')
    await expect(page.getByText('Rookie is yours. 9 levels to go for Pro.')).toBeVisible()
    await expect(page.getByText('Tap a pin to share it.')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.getByRole('button', { name: 'Share Rookie pin' }).click()
    await shot(page, 'phone-name')
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Continue without a name' }).click()
    await expect(dialog.getByRole('img', { name: 'Shipping with git. Learning git by fixing it' })).toBeVisible()
    await shot(page, 'phone-post')
    expect(await dialog.evaluate((element) => element.querySelector('.card-body')!.scrollWidth <= element.clientWidth)).toBe(true)
    for (const button of await dialog.locator('button:visible').all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })
})
