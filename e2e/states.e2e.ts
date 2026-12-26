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

test.describe('the loading sticker', () => {
  test.beforeEach(({ page }) => page.route('**/assets/*.js', (route) => route.abort()))

  for (const [width, height] of [[320, 568], [390, 844], [820, 1180], [1280, 800]]) {
    for (const theme of ['light', 'dark'] as const) {
      test(`is whole and centred at ${width}, ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
        await page.goto('/')
        const sticker = page.locator('.boot-flip')
        await expect(sticker).toBeVisible()
        const box = (await sticker.boundingBox())!
        // The page area: desktop browsers keep room for the scrollbar beside it.
        const room = await page.evaluate(() => document.getElementById('root')!.getBoundingClientRect().width)
        expect(Math.abs(box.x + box.width / 2 - room / 2)).toBeLessThanOrEqual(1)
        expect(Math.abs(box.y + box.height / 2 - height / 2)).toBeLessThanOrEqual(height * 0.02)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
        // Reduced motion: a still sticker with the first picture on it.
        expect(await sticker.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
        expect(await sticker.evaluate((el) => [...el.querySelectorAll('.boot-face')].map((face) => getComputedStyle(face).opacity))).toEqual(['1', '0', '0', '0', '0'])
        expect(await sticker.locator('img').evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth))).toBeGreaterThan(0)
        if (shot(`boot-${width}-${theme}`)) await page.screenshot(shot(`boot-${width}-${theme}`))
      })
    }
  }

  test('starts on a picture that is already in the page, then shows one at a time, moving only transform and opacity', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    await expect(page.locator('.boot-flip')).toBeVisible()
    const seen = await page.locator('.boot-flip').evaluate((el) => {
      const moves = el.getAnimations({ subtree: true })
      const props = new Set(moves.flatMap((move) => (move.effect as KeyframeEffect).getKeyframes().flatMap((frame) => Object.keys(frame))))
      const faces = [...el.querySelectorAll('.boot-face')]
      // Middle of each turn.
      const shown = [0, 1, 2, 3, 4, 5].map((turn) => {
        for (const move of moves) { move.pause(); move.currentTime = 800 * turn + 400 }
        return faces.flatMap((face, i) => (getComputedStyle(face).opacity === '1' ? [i] : []))
      })
      return { shown, props: [...props].filter((name) => !['offset', 'computedOffset', 'easing', 'composite'].includes(name)).sort() }
    })
    expect(seen.shown).toEqual([[0], [1], [2], [3], [4], [0]])
    expect(seen.props).toEqual(['opacity', 'transform'])
  })
})

test.describe('while the game’s styles are still on their way', () => {
  for (const theme of ['light', 'dark'] as const)
    test(`the sticker shows, in ${theme}, and the game waits for them`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme })
      await page.setViewportSize({ width: 320, height: 568 })
      let open = () => {}
      const gate = new Promise<void>((done) => { open = done })
      await page.route('**/assets/*.css', async (route) => {
        await gate
        await route.continue()
      })
      await page.goto('/', { waitUntil: 'commit' })
      const sticker = page.locator('.boot-flip')
      await expect(sticker).toBeVisible()
      const box = (await sticker.boundingBox())!
      expect(box.width).toBe(112)
      expect(Math.abs(box.x + box.width / 2 - (await page.evaluate(() => document.getElementById('root')!.getBoundingClientRect().width)) / 2)).toBeLessThanOrEqual(1)
      await expect(page.locator('body')).toHaveCSS('background-color', theme === 'dark' ? 'rgb(15, 13, 12)' : 'rgb(251, 246, 240)')
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
      // Long enough for the game's code to have arrived: it must not draw a page without styles.
      await page.waitForTimeout(800)
      await expect(sticker).toBeVisible()
      await expect(page.locator('h1')).toHaveCount(0)
      open()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--s-6').trim())).toBe('32px')
    })

  test('and never come, it still offers a readable reload', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.route('**/assets/*.css', (route) => route.abort())
    await page.goto('/')
    await expect(page.locator('.boot-flip')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Reload the page' })).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.boot-flip')).toBeHidden()
    await expect(page.locator('.boot-stuck')).toHaveCSS('text-align', 'center')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    if (shot('boot-plain')) await page.screenshot(shot('boot-plain'))
  })
})

test('a slow visit fades the page in over the loading sticker', async ({ page }) => {
  await page.route('**/assets/main-*.js', async (route) => {
    await new Promise((done) => setTimeout(done, 1200))
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'commit' })
  await expect(page.locator('.boot-flip')).toBeVisible()
  await expect(page.locator('#root.is-arriving')).toBeAttached()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('.boot')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.getElementById('root')!).opacity)).toBe('1')
})

test('the Logbook says when the browser is not saving', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new Error('blocked') }
  })
  await page.goto('/#/logbook')
  await expect(page.getByText('This browser isn’t saving your progress', { exact: false })).toBeVisible()
})
