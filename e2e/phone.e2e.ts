import { expect, test, type Page } from '@playwright/test'
import { LEVEL_1, openLevel, PHONE, run, seed } from './helpers'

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

test('a tap shows no focus ring, and Tab brings it back', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: {} })
  await page.goto('/#/level/1')
  const start = page.getByRole('dialog').getByRole('button', { name: 'Start' })
  await expect(start).toBeFocused()
  const ring = () => page.evaluate(() => getComputedStyle(document.activeElement!).outlineWidth)
  expect(await ring()).toBe('0px')
  await page.keyboard.press('Tab')
  await expect.poll(ring).not.toBe('0px')
})

test('on touch the hint still lights its row in the picture, and the graph keeps its rings', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: {} })
  await openLevel(page, 1)
  await page.locator('.hint-button:visible').first().tap()
  await page.getByRole('button', { name: /Show in Picture/ }).tap()
  const lit = page.locator('.is-focus').first()
  await expect(lit).toBeVisible()
  // The width token is shared with the lit row, graph dots and commit rings: touch turns off focus rings only.
  expect(await page.evaluate(() => document.documentElement.hasAttribute('data-touch'))).toBe(true)
  expect(await lit.evaluate((row) => getComputedStyle(row).outlineWidth)).not.toBe('0px')
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--focus-width').trim())).not.toBe('0px')
})

test('the theme can be changed in the menu after moving from a level to the Logbook', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', theme: 'light', levels: {} })
  await openLevel(page, 4)
  const menu = page.getByRole('dialog', { name: 'Menu' })
  await page.locator('.menu-button:visible').click()
  await menu.getByRole('link', { name: 'Logbook' }).click()
  // Until the Logbook is drawn, the level's own Menu button is still the one on screen; it then hides behind the Logbook.
  await expect(page.getByRole('heading', { name: 'Logbook', level: 1 })).toBeVisible()
  await page.locator('.menu-button:visible').click()
  await menu.locator('.menu-theme').click()
  await menu.getByRole('button', { name: /close/i }).click()
  await expect(menu).toBeHidden()
  // Stepping back takes a moment to land: give it that moment before saying where we are.
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(/#\/logbook\/4$/)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('with the keyboard up, the input line and the words stay on screen', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'zsh', levels: {} })
  await page.setViewportSize(PHONE.viewport)
  for (const id of [1, 5, 12]) {
    await openLevel(page, id)
    const typing = page.locator('.words.is-typing')
    await page.locator('.term-input').focus()
    // Only a browser that reports a finger as its pointer lays the level out for typing.
    if (!(await page.evaluate(() => matchMedia('(pointer: coarse)').matches))) return
    await expect(typing).toBeVisible()
    // As on an iPhone: the page keeps its height and only the visible part shrinks.
    await page.evaluate(() => document.documentElement.style.setProperty('--app-h', '340px'))
    for (const selector of ['.prompt', '.words', '.term-run']) await inView(page, selector)
  }
})

test('nothing that moves on the Level clear ticket sits inside a masked box', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: {} })
  await openLevel(page, 1)
  await run(page, LEVEL_1)
  await page.getByRole('button', { name: 'Check it' }).click()
  await page.getByRole('button', { name: 'See your stars' }).click()
  const ticket = page.locator('dialog[open].stage-clear')
  await expect(ticket).toBeVisible()
  // iPhone leaves a masked box blank while anything inside it animates under the ticket's shadow filter.
  const masked = await ticket.evaluate((dialog) =>
    [...dialog.querySelectorAll('*')]
      .filter((box) => ['mask-image', '-webkit-mask-image'].some((name) => !['none', ''].includes(getComputedStyle(box).getPropertyValue(name))))
      .filter((box) => [...box.querySelectorAll('*')].some((part) => getComputedStyle(part).animationName !== 'none'))
      .map((box) => box.className),
  )
  expect(masked).toEqual([])
})

test('on a phone the two buttons of a confirm sheet stack, each on one line', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: { 1: { started: true } } })
  await page.goto('/#/logbook')
  await page.getByRole('button', { name: 'Erase progress' }).click()
  const buttons = page.getByRole('dialog').locator('.lb-confirm .sticker-btn')
  await expect(buttons).toHaveCount(2)
  const boxes = await buttons.evaluateAll((all) => all.map((button) => {
    const range = document.createRange()
    range.selectNodeContents(button)
    const box = button.getBoundingClientRect()
    return { left: Math.round(box.left), top: Math.round(box.top), lines: new Set([...range.getClientRects()].filter((rect) => rect.width > 1).map((rect) => Math.round(rect.top))).size }
  }))
  expect(boxes[0].left).toBe(boxes[1].left)
  expect(boxes[1].top).toBeGreaterThan(boxes[0].top)
  for (const box of boxes) expect(box.lines).toBe(1)
})
