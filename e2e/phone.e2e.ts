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

/** The "Not yet" bar has finished growing. */
const footStill = (page: Page) => expect.poll(() => page.locator('.level-foot').evaluate((foot) => foot.getAnimations().length)).toBe(0)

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
        await expect(page.locator('.level-foot.is-wrong')).toBeVisible()
        await footStill(page)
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

test('a long past command starts right after the prompt and wraps from the left, as in a real terminal', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'zsh', levels: {} })
  await page.setViewportSize(PHONE.viewport)
  await openLevel(page, 12)
  const command = 'echo "<p>Hours: 8 to 4</p>" >> index.html'
  await run(page, command)
  const past = page.locator('.again').first()
  const { first, second, edge, before } = await past.evaluate((element) => {
    const rows = [...element.getClientRects()]
    const prompt = document.createRange()
    prompt.selectNodeContents(element.parentElement!)
    prompt.setEndBefore(element)
    const pre = element.closest('pre')!.getBoundingClientRect()
    return { first: rows[0], second: rows[1], edge: pre.left, before: [...prompt.getClientRects()].at(-1)! }
  })
  // On the prompt's own row, straight after it; the next row starts at the edge.
  expect(Math.abs(first.top + first.height / 2 - (before.top + before.height / 2))).toBeLessThan(6)
  expect(Math.abs(first.left - before.right)).toBeLessThanOrEqual(1)
  expect(Math.abs(second.left - edge)).toBeLessThanOrEqual(1)
  // It still goes back on the line, by tap and by keyboard.
  const input = page.getByRole('textbox', { name: 'Command' })
  await input.fill('')
  await past.click()
  await expect(input).toHaveValue(command)
  // A tap leaves the line in use, so the phone's keyboard stays up.
  await expect(input).toBeFocused()
  for (const use of [() => past.press('Enter'), () => past.press(' ')]) {
    await input.fill('')
    await use()
    await expect(input).toHaveValue(command)
  }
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
  // The lit row is a layer of its own; the width token is shared with the graph dots and commit rings: touch turns off focus rings only.
  expect(await page.evaluate(() => document.documentElement.hasAttribute('data-touch'))).toBe(true)
  expect(await lit.evaluate((row) => getComputedStyle(row, '::before').backgroundColor)).not.toBe('rgba(0, 0, 0, 0)')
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

test('the Logbook reached from a level still scrolls, and the level holds still again on return', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: {} })
  await openLevel(page, 2)
  const overflow = () => page.evaluate(() => getComputedStyle(document.documentElement).overflow)
  expect(await overflow()).toBe('hidden')
  await page.locator('.menu-button:visible').click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Logbook' }).click()
  await expect(page.getByRole('heading', { name: 'Logbook', level: 1 })).toBeVisible()
  // The level waits behind the Logbook; its screen lock must not hold the Logbook still (an iPhone finger could not scroll it).
  expect(await overflow()).toBe('visible')
  await page.goBack()
  await expect(page.locator('.level-away')).toHaveCount(0)
  expect(await overflow()).toBe('hidden')
})

test('on a phone the name screen waits for a tap before the keyboard, so both ways on stay in view', async ({ page }) => {
  const passed = { started: true, passed: true, stars: 3 }
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((id) => [id, passed])) })
  await page.reload()
  await page.getByRole('button', { name: 'Share Rookie pin' }).tap()
  const dialog = page.getByRole('dialog', { name: 'Share your Rookie pin' })
  const field = dialog.getByRole('textbox', { name: 'Enter your name' })
  await expect(dialog.getByRole('button', { name: 'Create my post' })).toBeInViewport()
  // A focused field is what opens an iPhone keyboard over both buttons.
  await expect(field).not.toBeFocused()
  await expect(dialog.getByRole('button', { name: 'Continue without a name' })).toBeInViewport()
  await field.tap()
  await expect(field).toBeFocused()
})

test('the level screen follows the visible area even when iPhone slides it after its last report', async ({ page }) => {
  // A stand-in for iOS: the visible area is reported once as the keyboard opens, then slides on without an event.
  await page.addInitScript(() => {
    const view = Object.assign(new EventTarget(), { width: 375, height: 740, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 })
    Object.defineProperty(window, 'visualViewport', { value: view, configurable: true })
    Object.defineProperty(window, 'fakeView', { value: view })
  })
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: {} })
  await openLevel(page, 1)
  await page.getByRole('textbox', { name: 'Command' }).tap()
  await page.evaluate(() => {
    const view = (window as unknown as { fakeView: EventTarget & { height: number; offsetTop: number } }).fakeView
    Object.assign(view, { height: 400, offsetTop: 100 })
    view.dispatchEvent(new Event('resize'))
    setTimeout(() => (view.offsetTop = 220), 150)
  })
  const top = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--app-top'))
  await expect.poll(top).toBe('220px')
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--app-h'))).toBe('400px')
})

test('opening a sheet does not start the keyboard check, so the sheet rises without reading the screen every frame', async ({ page }) => {
  // The same stand-in visual area: it slides without an event, as on iOS. Only a text field taking the focus should
  // start the check; a sheet focusing its button must not.
  await page.addInitScript(() => {
    const view = Object.assign(new EventTarget(), { width: 375, height: 740, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 })
    Object.defineProperty(window, 'visualViewport', { value: view, configurable: true })
    Object.defineProperty(window, 'fakeView', { value: view })
  })
  await seed(page)
  const top = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--app-top'))
  await expect.poll(top).toBe('0px')
  await page.getByRole('button', { name: 'Menu' }).tap()
  await expect(page.locator('dialog[open]')).toBeVisible()
  await page.evaluate(() => ((window as unknown as { fakeView: { offsetTop: number } }).fakeView.offsetTop = 120))
  await page.waitForTimeout(500)
  expect(await top()).toBe('0px')
})

test('as the keyboard closes, the screen takes its full size at once instead of waiting for iOS to report it', async ({ page }) => {
  await page.addInitScript(() => {
    const view = Object.assign(new EventTarget(), { width: 375, height: 740, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 })
    Object.defineProperty(window, 'visualViewport', { value: view, configurable: true })
    Object.defineProperty(window, 'fakeView', { value: view })
  })
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: {} })
  await openLevel(page, 1)
  await page.getByRole('textbox', { name: 'Command' }).tap()
  const resize = (height: number) =>
    page.evaluate((h) => {
      const view = (window as unknown as { fakeView: EventTarget & { height: number } }).fakeView
      view.height = h
      view.dispatchEvent(new Event('resize'))
    }, height)
  const height = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--app-h'))
  await resize(400)
  await expect.poll(height).toBe('400px')
  // The field lets go: iOS still reports the keyboard's height for a moment, but the screen is already full size.
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await expect.poll(height).toBe('')
  await page.waitForTimeout(200)
  expect(await height()).toBe('')
  // Once iOS reports it, the screen follows the visible area again.
  await resize(740)
  await expect.poll(height).toBe('740px')
})

test('a sheet mark left on the level by a reload does not send the player home when the sheet closes', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: {} })
  const note = page.locator('dialog.level-note')
  const start = async () => {
    await expect(note).toHaveAttribute('open', '')
    await note.getByRole('button', { name: 'Start' }).tap()
    await expect(note).toHaveCount(0)
    // Closing steps back a moment later.
    await expect.poll(() => page.evaluate(() => history.state)).toBeNull()
  }
  await page.goto('/#/level/12')
  await start()
  // What Chromium leaves behind when the page reloads just as a sheet opens: the level's own entry carries the mark.
  await page.evaluate(() => history.replaceState({ sheet: 'left-behind' }, ''))
  await page.reload()
  await start()
  await expect(page).toHaveURL(/#\/level\/12$/)
  await expect(page.getByRole('textbox', { name: 'Command' })).toBeVisible()
  // Back still leaves the level.
  await page.goBack()
  await expect(page).not.toHaveURL(/level/)
})

test('with the keyboard up, the post card grows to its full height and does not snap at the end', async ({ page }) => {
  await page.addInitScript(() => {
    const view = Object.assign(new EventTarget(), { width: 375, height: 740, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 })
    Object.defineProperty(window, 'visualViewport', { value: view, configurable: true })
    Object.defineProperty(window, 'fakeView', { value: view })
    // Note where the card grows to as it starts, so a busy machine that finishes the growth early cannot hide it.
    const animate = Element.prototype.animate
    Element.prototype.animate = function (frames, options) {
      const list = Array.isArray(frames) ? frames : []
      const to = list.at(-1)?.height
      if (this instanceof HTMLDialogElement && to) (window as unknown as { grewTo: number }).grewTo = parseFloat(String(to))
      return animate.call(this, frames, options)
    }
  })
  const passed = { started: true, passed: true, stars: 3 }
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((id) => [id, passed])) })
  await page.reload()
  await page.getByRole('button', { name: 'Share Rookie pin' }).tap()
  const dialog = page.getByRole('dialog', { name: 'Share your Rookie pin' })
  await dialog.locator('.arcade').tap()
  // The keyboard is up: iOS reports a short visible area, and keeps reporting it until the keyboard has gone,
  // a moment after the name field lets go.
  await page.evaluate(() => {
    const view = (window as unknown as { fakeView: EventTarget & { height: number } }).fakeView
    const report = (height: number) => {
      view.height = height
      view.dispatchEvent(new Event('resize'))
    }
    report(360)
    document.addEventListener('focusout', () => setTimeout(report, 400, 740), { once: true })
  })
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--app-h'))).toBe('360px')
  await page.keyboard.type('Jo')
  await page.keyboard.press('Enter')
  await expect(dialog.locator('.post-band')).toBeVisible()
  const to = await page.evaluate(() => (window as unknown as { grewTo?: number }).grewTo ?? 0)
  await expect.poll(() => dialog.evaluate((card) => card.getAnimations().length)).toBe(0)
  const heights = { to, after: await dialog.evaluate((card) => card.getBoundingClientRect().height) }
  expect(heights.to).toBeGreaterThan(0)
  expect(Math.abs(heights.to - heights.after)).toBeLessThanOrEqual(1)
})

test('the share sheet opens straight onto its button, so the name field never folds the pin away and back', async ({ page }) => {
  const passed = { started: true, passed: true, stars: 3 }
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((id) => [id, passed])) })
  await page.reload()
  await page.evaluate(() => {
    const seen: string[] = []
    Object.defineProperty(window, 'focusSeen', { value: seen })
    addEventListener('focusin', (event) => seen.push((event.target as Element).className))
  })
  await page.getByRole('button', { name: 'Share Rookie pin' }).tap()
  const dialog = page.getByRole('dialog', { name: 'Share your Rookie pin' })
  await expect(dialog.getByRole('button', { name: 'Create my post' })).toBeFocused()
  const seen = await page.evaluate(() => (window as unknown as { focusSeen: string[] }).focusSeen)
  expect(seen.some((name) => name.includes('arcade-input'))).toBe(false)
  await expect(dialog.locator('.name-pin')).toBeVisible()
})

test('on Set complete the rays fade out above the title, and nothing that moves sits in a masked box', async ({ page }) => {
  const passed = { started: true, passed: true, stars: 3 }
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: Object.fromEntries([2, 3, 4, 5, 6, 7, 8].map((id) => [id, passed])) })
  await openLevel(page, 1)
  await run(page, LEVEL_1)
  for (const name of ['Check it', 'See your stars', 'See your pin']) await page.getByRole('button', { name }).click()
  const finish = page.getByRole('dialog', { name: 'You completed GitOwl Rookie' })
  await expect(finish).toBeVisible()
  // Measured once the ticket has landed: while it drops in, the title and the rays are not in their places yet.
  await finish.locator('.card-body').first().evaluate((body) => Promise.all(body.getAnimations().map((each) => each.finished)))
  const found = await finish.evaluate((card) => {
    const rays = card.querySelector<HTMLElement>('.finish-rays')!
    const box = rays.getBoundingClientRect()
    const pin = parseFloat(getComputedStyle(rays).getPropertyValue('--pin-w'))
    // The fade ends at half the box plus 0.6 of a pin: that line must be above the title. The box itself must not turn, or the fade turns with it.
    const fadeEnd = box.top + box.height / 2 + pin * 0.6
    const masked = [...card.querySelectorAll<HTMLElement>('*')].filter((el) => getComputedStyle(el).maskImage !== 'none' && [...el.querySelectorAll('*')].some((kid) => kid.getAnimations().length))
    return { fades: getComputedStyle(rays).maskImage.includes('linear-gradient'), turns: getComputedStyle(rays).rotate, clear: fadeEnd <= card.querySelector('.clear-title')!.getBoundingClientRect().top, masked: masked.map((el) => el.className) }
  })
  expect(found).toEqual({ fades: true, turns: 'none', clear: true, masked: [] })
})

test('on the Logbook, with no pin won, the pin shelf keeps an even, section-sized gap above and below', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: { 1: { started: true, passed: true, stars: 3 } } })
  await page.goto('/#/logbook')
  await expect(page.getByRole('heading', { name: 'Logbook', level: 1 })).toBeVisible()
  const gaps = await page.evaluate(() => {
    const y = (sel: string, edge: 'top' | 'bottom') => document.querySelector(sel)!.getBoundingClientRect()[edge]
    const pinsEnd = Math.max(...[...document.querySelectorAll('.np .np-state')].map((el) => el.getBoundingClientRect().bottom))
    return { above: y('.np header', 'top') - y('.lb-levels', 'bottom'), below: y('.lb-safe', 'top') - pinsEnd }
  })
  // The shelf's padding is room for confetti, and there is none yet: it was 160 px of empty paper on each side.
  expect(gaps.below).toBeLessThanOrEqual(100)
  expect(Math.abs(gaps.above - gaps.below)).toBeLessThanOrEqual(8)
})

test('on a phone "Show it off" opens on its yellow band, and the image is as wide as the buttons', async ({ page }) => {
  await page.addInitScript(() => Object.assign(navigator, { canShare: () => true, share: async () => {} }))
  const passed = { started: true, passed: true, stars: 3 }
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((id) => [id, passed])) })
  await page.reload()
  await page.getByRole('button', { name: 'Share Rookie pin' }).tap()
  const dialog = page.getByRole('dialog', { name: 'Share your Rookie pin' })
  await dialog.getByRole('button', { name: 'Continue without a name' }).tap()
  await expect(dialog.getByRole('button', { name: 'Share', exact: true })).toBeVisible()
  const look = await dialog.evaluate((card) => {
    const width = (sel: string) => Math.round(card.querySelector(sel)!.getBoundingClientRect().width)
    return {
      // A white strip above the band was the grab handle's own background.
      grab: getComputedStyle(card.querySelector('.grab')!).backgroundColor === getComputedStyle(card.querySelector('.post-band')!).backgroundColor,
      image: width('.post-image'),
      button: width('.post-actions .sticker-btn'),
    }
  })
  expect(look.grab).toBe(true)
  expect(look.image).toBe(look.button)
})

test('on a phone the share sheet puts its cross where every other sheet does, level with "Show it off"', async ({ page }) => {
  await page.addInitScript(() => Object.assign(navigator, { canShare: () => true, share: async () => {} }))
  const passed = { started: true, passed: true, stars: 3 }
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((id) => [id, passed])) })
  await page.reload()
  // How far the cross sits below the sheet's top, and how far its middle is from the title's.
  const place = () => page.locator('dialog[open]').evaluate((dialog) => {
    const top = dialog.querySelector('.grab')!.getBoundingClientRect().top
    const cross = dialog.querySelector('.card-close')!.getBoundingClientRect()
    const band = dialog.querySelector('.post-band')
    let off: number | undefined
    if (band) {
      const range = document.createRange()
      range.selectNodeContents(band)
      const words = range.getBoundingClientRect()
      off = Math.abs(words.top + words.height / 2 - (cross.top + cross.height / 2))
    }
    return { below: Math.round(cross.top - top), off }
  })
  await page.goto('/#/logbook')
  await page.getByRole('button', { name: 'Write feedback' }).tap()
  const usual = (await place()).below
  await page.locator('dialog[open] .card-close').tap()
  await page.goto('/')
  await page.getByRole('button', { name: 'Share Rookie pin' }).tap()
  const dialog = page.getByRole('dialog', { name: 'Share your Rookie pin' })
  expect((await place()).below).toBe(usual)
  await dialog.getByRole('button', { name: 'Continue without a name' }).tap()
  await expect(dialog.getByRole('button', { name: 'Share', exact: true })).toBeVisible()
  const post = await place()
  expect(post.below).toBe(usual)
  expect(post.off).toBeLessThanOrEqual(2)
})

test('on a phone a menu link that jumps down the page keeps the header, and reading down still tucks it away', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: {} })
  await page.reload()
  const dock = page.locator('.head-dock')
  await page.getByRole('button', { name: 'Menu' }).tap()
  // Notes the bar hiding even for one frame.
  await dock.evaluate((bar) => new MutationObserver(() => { if (bar.hasAttribute('data-away')) bar.dataset.wasAway = '' }).observe(bar, { attributes: true, attributeFilter: ['data-away'] }))
  await page.locator('dialog[open]').getByRole('link', { name: 'Levels', exact: true }).tap()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(400)
  // The jump was not reading: the bar never hid, not even for the moment before the menu button took focus back.
  await page.waitForTimeout(300)
  expect(await dock.evaluate((bar) => bar.hasAttribute('data-was-away'))).toBe(false)
  for (let step = 0; step < 6; step++) {
    await page.evaluate(() => scrollBy(0, 60))
    await page.waitForTimeout(50)
  }
  await expect(dock).toHaveAttribute('data-away', 'true')
  // And it really goes: in Safari the menu button still holds the focus the closed menu gave back.
  await expect.poll(async () => { const box = (await dock.locator('.home-bar').boundingBox())!; return box.y + box.height }).toBeLessThanOrEqual(1)
})

test('on a phone, while a name is typed, the pin steps aside and both buttons fit above the keyboard', async ({ page }) => {
  const passed = { started: true, passed: true, stars: 3 }
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((id) => [id, passed])) })
  await page.reload()
  await page.getByRole('button', { name: 'Share Rookie pin' }).tap()
  const dialog = page.getByRole('dialog', { name: 'Share your Rookie pin' })
  await expect(dialog.locator('.name-pin')).toBeVisible()
  // As on an iPhone 13 with its keyboard up: 360 px of the screen still shows.
  await page.evaluate(() => document.documentElement.style.setProperty('--app-h', '360px'))
  await dialog.locator('.arcade').tap()
  if (!(await page.evaluate(() => document.documentElement.hasAttribute('data-touch')))) return
  await expect(dialog.locator('.name-pin')).toBeHidden()
  await expect(dialog.locator('.pin-confetti')).toHaveCount(1)
  for (const name of ['Create my post', 'Continue without a name']) {
    const box = (await dialog.getByRole('button', { name }).boundingBox())!
    expect(box.y + box.height).toBeLessThanOrEqual(360)
  }
  // The slots grow with the name: one to start, then each letter and the next slot, so no row of empty dashes.
  await expect(dialog.locator('.name-slots i')).toHaveCount(1)
  await page.keyboard.type('Jo')
  await expect(dialog.locator('.name-slots i')).toHaveCount(3)
  await expect(dialog.locator('.name-slots i.is-next')).toHaveCount(1)
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  // At most eight: room for most first names.
  await page.keyboard.type('Christopher')
  await expect(dialog.locator('.arcade-input')).toHaveValue('Christop')
  await expect(dialog.locator('.name-slots i')).toHaveCount(8)
  await expect(dialog.locator('.name-slots i.is-next')).toHaveCount(0)
  // It folds away rather than vanishing.
  expect(await dialog.locator('.name-pin').evaluate((el) => getComputedStyle(el).transitionProperty)).toContain('grid-template-rows')
  // One tap with the keyboard still up goes on to the post: pressing the button leaves the focus in the field, so the
  // pin and the keyboard stay put and nothing moves under the finger before it lifts (owner's iPhone, 2026-12-24).
  const create = (await dialog.getByRole('button', { name: 'Create my post' }).boundingBox())!
  await page.mouse.move(create.x + create.width / 2, create.y + create.height / 2)
  await page.mouse.down()
  // A test mouse turns touch mode off as it presses; a finger would not, so put it back before letting go.
  await page.evaluate(() => document.documentElement.setAttribute('data-touch', ''))
  await expect(dialog.locator('.arcade-input')).toBeFocused()
  await expect(dialog.locator('.name-pin')).toBeHidden()
  await page.mouse.up()
  await expect(dialog.locator('.post-band')).toBeVisible()
})

test('on a phone, while feedback is typed, Send stays on the sheet\'s bottom edge above the keyboard', async ({ page }) => {
  const passed = { started: true, passed: true, stars: 3 }
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((id) => [id, passed])) })
  await page.goto('/#/logbook')
  await page.getByRole('button', { name: 'Write feedback' }).tap()
  const dialog = page.getByRole('dialog', { name: 'How did it go?' })
  // As on an iPhone 13 with its keyboard up: 360 px of the screen still shows.
  await page.evaluate(() => document.documentElement.style.setProperty('--app-h', '360px'))
  await dialog.locator('textarea').tap()
  await page.keyboard.type('I expected diff to show')
  const send = dialog.getByRole('link', { name: /Send on GitHub/ })
  const sheet = (await dialog.boundingBox())!
  const box = (await send.boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(360)
  expect(box.y + box.height).toBeLessThanOrEqual(sheet.y + sheet.height)
  // What it covers scrolls under it, and the lines below it can still be reached.
  await dialog.getByRole('button', { name: 'Copy it' }).scrollIntoViewIfNeeded()
  const copy = (await dialog.getByRole('button', { name: 'Copy it' }).boundingBox())!
  const after = (await send.boundingBox())!
  expect(copy.y).toBeGreaterThanOrEqual(after.y + after.height - 1)
  expect(copy.y + copy.height).toBeLessThanOrEqual(360)
})

test.describe('an iPhone keyboard over the terminal', () => {
  type View = EventTarget & { height: number; offsetTop: number }
  const move = (page: Page, to: { height?: number; offsetTop?: number }, tell = true) =>
    page.evaluate(([next, say]) => {
      const view = (window as unknown as { fakeView: View }).fakeView
      Object.assign(view, next)
      if (say) view.dispatchEvent(new Event('resize'))
    }, [to, tell] as const)

  test.beforeEach(async ({ page }) => {
    // Stand-ins for an iPhone 13: a finger as the pointer, and a keyboard that shrinks only the visible area.
    await page.addInitScript(() => {
      const real = window.matchMedia.bind(window)
      window.matchMedia = (query) => real(query === '(pointer: coarse)' ? 'all' : query)
      const view = Object.assign(new EventTarget(), { width: 375, height: 740, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 })
      Object.defineProperty(window, 'visualViewport', { value: view, configurable: true })
      Object.defineProperty(window, 'fakeView', { value: view })
    })
  })

  /** The level fills exactly what the keyboard leaves free: nothing cut off at the top, no gap below, the line in view. */
  const fits = async (page: Page, height: number, offsetTop: number, where: string) => {
    const place = () => page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      return { top: Math.round(box('.app').top), bottom: Math.round(box('.app').bottom) }
    })
    await expect.poll(place, { message: where }).toEqual({ top: offsetTop, bottom: offsetTop + height })
    const line = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      const words = [...document.querySelectorAll('.words .word')].map((word) => word.getBoundingClientRect())
      return { bar: box('.phone-top').top, card: box('.setup-frame').bottom, line: [box('.prompt').top, box('.prompt').bottom], input: box('.term-input').top, words: Math.min(...words.map((word) => word.bottom)) }
    })
    expect(line.bar, `${where}: top bar`).toBeGreaterThanOrEqual(offsetTop)
    expect(line.input, `${where}: typing line back in its place`).toBeGreaterThanOrEqual(line.line[0])
    expect(line.line[1], `${where}: typing line`).toBeLessThanOrEqual(line.card)
    expect(line.words, `${where}: words`).toBeLessThanOrEqual(line.card)
    expect(line.card, `${where}: card`).toBeLessThanOrEqual(offsetTop + height)
    // The card reaches down to the keyboard, apart from its margin.
    expect(offsetTop + height - line.card, `${where}: gap above the keyboard`).toBeLessThanOrEqual(24)
  }

  for (const set of [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12], [13, 14, 15, 16, 17]])
    test(`levels ${set[0]} to ${set.at(-1)} fit above it, also when iOS slides the page late`, async ({ page }) => {
      test.setTimeout(90_000)
      await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: {} })
      for (const id of set) {
        await openLevel(page, id)
        await page.getByRole('textbox', { name: 'Command' }).tap()
        await expect(page.locator('.words.is-typing')).toBeVisible()
        await move(page, { height: 388 })
        await fits(page, 388, 0, `level ${id}`)
        // Well after the last event, and without one.
        await page.waitForTimeout(1200)
        await move(page, { offsetTop: 75 }, false)
        await fits(page, 388, 75, `level ${id}, late slide`)
      }
    })

  test('the GitHub step of setup fits above it, also when iOS slides the page late', async ({ page }) => {
    await seed(page, null)
    await page.goto('/#/setup/github')
    await page.reload()
    await page.locator('.term-input').tap()
    await move(page, { height: 388 })
    await fits(page, 388, 0, 'setup')
    await page.waitForTimeout(1200)
    await move(page, { offsetTop: 75 }, false)
    await fits(page, 388, 75, 'setup, late slide')
  })

  test('the typing line hides from iOS for one frame as it takes the focus, by tap and by the keyboard button', async ({ page }) => {
    await page.addInitScript(() => {
      const seen = window as unknown as { atFocus: number[] }
      seen.atFocus = []
      window.addEventListener('focusin', (event) => {
        const field = event.target as HTMLElement
        // After the app's own handler, still in the same moment.
        if (field.matches('.term-input')) queueMicrotask(() => seen.atFocus.push(field.getBoundingClientRect().bottom))
      })
    })
    await seed(page)
    await openLevel(page, 1)
    const input = page.getByRole('textbox', { name: 'Command' })
    const atFocus = () => page.evaluate(() => (window as unknown as { atFocus: number[] }).atFocus)
    await input.tap()
    await expect.poll(async () => (await atFocus()).length).toBe(1)
    await expect.poll(() => input.evaluate((field) => field.style.transform)).toBe('')
    await input.blur()
    await page.getByRole('button', { name: 'Keyboard' }).tap()
    await expect.poll(async () => (await atFocus()).length).toBe(2)
    expect((await atFocus()).every((bottom) => bottom < 0)).toBe(true)
    // Typing works as before.
    await run(page, 'pwd')
    await expect(page.locator('.term-screen')).toContainText('pwd')
  })

  test('nothing moves the cursor while the keyboard opens, or iOS slides the page after all', async ({ page }) => {
    await page.addInitScript(() => {
      const seen = Object.assign(window as unknown as { moves: number[] }, { moves: [] })
      const move = HTMLInputElement.prototype.setSelectionRange
      HTMLInputElement.prototype.setSelectionRange = function (...range) {
        // While the line is held off the screen iOS does not look; after that it does.
        if (this.matches('.term-input') && document.activeElement === this && !this.style.transform) seen.moves.push(range[0] ?? 0)
        return move.apply(this, range)
      }
    })
    await seed(page)
    await openLevel(page, 3)
    const input = page.getByRole('textbox', { name: 'Command' })
    const moves = () => page.evaluate(() => (window as unknown as { moves: number[] }).moves)
    await input.tap()
    await page.waitForTimeout(700)
    expect(await moves(), 'tap on the line').toEqual([])
    await input.fill('git commit -m ')
    await input.blur()
    await page.evaluate(() => { Object.assign(window, { moves: [] }) })
    await page.getByRole('button', { name: 'Keyboard' }).tap()
    await page.waitForTimeout(700)
    expect(await moves(), 'keyboard button').toEqual([])
    // The word that asks for a message opens the keyboard too, with the cursor between its quotes.
    await input.blur()
    await page.evaluate(() => { Object.assign(window, { moves: [] }) })
    await page.locator('.word').first().tap()
    await expect(input).toBeFocused()
    await page.waitForTimeout(700)
    expect(await moves(), 'message word').toEqual([])
    expect(await input.evaluate((field: HTMLInputElement) => field.value.length - field.selectionStart!)).toBe(1)
  })

  test('a finger drags a long command sideways, on one line, and a tap still places the cursor', async ({ page }) => {
    await seed(page)
    await openLevel(page, 12)
    const input = page.getByRole('textbox', { name: 'Command' })
    const height = (await input.boundingBox())!.height
    await input.tap()
    await move(page, { height: 388 })
    const command = 'echo "<p>Hours: 8 to 4</p>" >> index.html'
    await page.keyboard.type(command, { delay: 5 })
    const left = () => input.evaluate((field) => field.scrollLeft)
    await expect.poll(left).toBeGreaterThan(50)
    // Still one row, with the hidden start faded.
    expect((await input.boundingBox())!.height).toBe(height)
    await expect(input).toHaveAttribute('data-cut', 'start')
    /** A finger from one place to another, in small steps. Says whether the lift was left to become a tap. */
    const drag = (by: number, wait = 0) => input.evaluate(async (field, { by, wait }) => {
      const box = field.getBoundingClientRect()
      const at = (x: number) => ({ identifier: 1, clientX: x, clientY: box.top + 20 })
      const send = (type: string, x: number) => {
        const event = new Event(type, { bubbles: true, cancelable: true })
        Object.assign(event, { touches: type === 'touchend' ? [] : [at(x)] })
        return field.dispatchEvent(event)
      }
      const from = box.left + 40
      send('touchstart', from)
      await new Promise((done) => setTimeout(done, wait))
      for (let step = 1; step <= 10; step++) send('touchmove', from + (by * step) / 10)
      return send('touchend', from + by)
    }, { by, wait })
    const cursor = () => input.evaluate((field: HTMLInputElement) => field.selectionStart)
    expect(await drag(600)).toBe(false)
    expect(await left()).toBe(0)
    await expect(input).toHaveAttribute('data-cut', 'end')
    expect(await cursor()).toBe(command.length)
    // The drawn cursor is out of view with its place in the text.
    await expect(page.locator('.line-caret')).toBeHidden()
    expect(await drag(-60)).toBe(false)
    expect(await left()).toBeGreaterThan(40)
    await expect(input).toHaveAttribute('data-cut', 'start end')
    // A small slip is a tap; a finger that rests first is left to the phone.
    const before = await left()
    expect(await drag(4)).toBe(true)
    expect(await drag(100, 400)).toBe(true)
    expect(await left()).toBe(before)
    // A tap near the start puts the cursor there, and the text changes there.
    await drag(600)
    const box = (await input.boundingBox())!
    await page.touchscreen.tap(box.x + 12, box.y + box.height / 2)
    expect(await cursor()).toBeLessThan(5)
    // A short command has nothing to drag and no fade.
    await input.fill('pwd')
    await expect(input).toHaveAttribute('data-cut', '')
    expect(await drag(100)).toBe(true)
  })

  test('the game draws the cursor where the next letter goes', async ({ page }) => {
    await seed(page)
    await openLevel(page, 1)
    const input = page.getByRole('textbox', { name: 'Command' })
    const cursor = page.locator('.line-caret')
    await expect(cursor).toHaveCount(0)
    /** How far the drawn cursor is from the real place, in pixels, measured with the same text in a plain box. */
    const off = () => page.evaluate(() => {
      const field = document.querySelector<HTMLInputElement>('.term-input')!
      const mark = document.querySelector('.line-caret')!.getBoundingClientRect()
      const line = field.getBoundingClientRect()
      const copy = Object.assign(document.createElement('span'), { textContent: field.value.slice(0, field.selectionStart!) })
      const { fontFamily, fontSize, fontWeight, fontVariantLigatures } = getComputedStyle(field)
      Object.assign(copy.style, { position: 'fixed', whiteSpace: 'pre', fontFamily, fontSize, fontWeight, fontVariantLigatures })
      document.body.append(copy)
      const x = line.left + copy.getBoundingClientRect().width - field.scrollLeft
      copy.remove()
      return { across: Math.abs(mark.left - Math.min(x, line.right - mark.width)), inLine: mark.top >= line.top && mark.bottom <= line.bottom }
    })
    const right = async (where: string) => {
      await expect(cursor, where).toBeVisible()
      await expect.poll(async () => (await off()).across, { message: where }).toBeLessThanOrEqual(2)
      expect((await off()).inLine, where).toBe(true)
    }
    await input.tap()
    await right('empty line')
    // The phone's own cursor is off, so there are never two.
    expect(await input.evaluate((field) => getComputedStyle(field).caretColor)).toMatch(/, 0\)$|transparent/)
    await page.keyboard.type('git log')
    await right('after typing')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await right('moved back')
    await page.keyboard.press('End')
    await page.keyboard.type(' --oneline --graph --all --decorate --stat', { delay: 5 })
    await right('longer than the line')
    await move(page, { height: 388, offsetTop: 75 })
    await right('page moved')
    // Selected text shows its own highlight.
    await input.evaluate((field: HTMLInputElement) => field.setSelectionRange(0, 3))
    await expect(cursor).toBeHidden()
    await page.getByRole('button', { name: 'Clear the line' }).tap()
    await right('cleared')
    await input.blur()
    await expect(cursor).toHaveCount(0)
  })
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

test('opening the laptop steps on the Level clear ticket keeps Next level on screen and shows the steps', async ({ page }) => {
  await seed(page)
  await openLevel(page, 1)
  await run(page, LEVEL_1)
  await page.getByRole('button', { name: 'Check it' }).click()
  await page.getByRole('button', { name: 'See your stars' }).click()
  const card = page.getByRole('dialog', { name: 'Level clear' })
  const steps = card.locator('.clear-real summary')
  await steps.click()
  await expect(card.locator('.clear-real details')).toHaveAttribute('open', '')
  const next = card.getByRole('button', { name: 'Next level' })
  const onScreen = (selector: string) =>
    card.locator(selector).first().evaluate((element) => {
      const box = element.getBoundingClientRect()
      return box.top >= 0 && box.bottom <= innerHeight
    })
  // The tapped row comes up into view instead of sliding under the buttons.
  await expect.poll(() => onScreen('.clear-real summary')).toBe(true)
  await expect.poll(() => onScreen('.clear-actions .button')).toBe(true)
  // And the buttons stay put wherever the text is scrolled to.
  for (const to of ['middle', 'end'] as const) {
    await card.evaluate((dialog, at) => dialog.scrollTo(0, at === 'end' ? dialog.scrollHeight : dialog.scrollHeight / 2), to)
    await expect.poll(() => onScreen('.clear-actions .button')).toBe(true)
  }
  await expect(next).toBeVisible()
})

test.describe('pressing', () => {
  // Firefox's phone emulation never marks a held button as pressed, so this is a phone-sized window with touch only.
  test.use({ isMobile: false })
  test('controls with no raised edge show a wash while they are pressed, and lose it on release', async ({ page }) => {
    const wash = (selector: string) => page.locator(selector).first().evaluate((element) => getComputedStyle(element).backgroundImage)
    const press = async (selector: string) => {
      const control = page.locator(selector).first()
      await control.scrollIntoViewIfNeeded()
      expect(await wash(selector), `${selector} at rest`).toBe('none')
      const box = (await control.boundingBox())!
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      // Polled: Firefox marks the control as pressed a moment after the button goes down.
      await expect.poll(() => wash(selector), `${selector} pressed`).toContain('linear-gradient')
      await page.mouse.up()
      await expect.poll(() => wash(selector), `${selector} let go`).toBe('none')
    }
    await seed(page)
    // 14 has the host switch as well.
    await openLevel(page, 14)
    await run(page, 'git status')
    await page.getByRole('textbox', { name: 'Command' }).blur()
    // Only the press is under test: nothing opens on release.
    await page.evaluate(() => addEventListener('click', (event) => (event.preventDefault(), event.stopImmediatePropagation()), true))
    for (const selector of ['.phone-back', '.level-open', '.host-whisper', '.mission-open', '.term-change', '.goal-picture', '.strip-button:not(.goal-picture)', '.keys-switch', '.term-run', '.word', '.again']) await press(selector)
    // A coloured row darkens its own colour instead.
    await page.goto('/#/learn')
    const row = page.locator('main summary').nth(1)
    const colour = () => row.evaluate((element) => getComputedStyle(element).backgroundColor)
    await row.scrollIntoViewIfNeeded()
    const rest = await colour()
    const box = (await row.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await expect.poll(colour, 'row pressed').not.toBe(rest)
    await page.mouse.up()
    await expect.poll(colour, 'row let go').toBe(rest)
  })
})

test.describe('sheets', () => {
  const offset = (page: Page, selector: string) => page.locator(selector).evaluate((sheet) => parseFloat(getComputedStyle(sheet).translate.split(' ')[1]) || 0)
  /** One finger on a handle. Sent as events: only Chromium can drag a real touch. */
  const finger = (page: Page, handle: string) => {
    const send = (type: string, y: number) =>
      page.locator(handle).evaluate((element, [type, y]) => {
        // A made-up pointer cannot be captured.
        element.setPointerCapture = () => {}
        element.dispatchEvent(new PointerEvent(type as string, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: 100, clientY: y as number }))
      }, [type, y] as const)
    return { down: (y: number) => send('pointerdown', y), move: (y: number) => send('pointermove', y), up: (y: number) => send('pointerup', y) }
  }
  /** Keeps the leaving copies seen, and stretches the motion so it can be caught half way. */
  const watch = async (page: Page, quick = '600ms') => {
    await page.addStyleTag({ content: `:root { --d-quick: ${quick} !important; }` })
    await page.evaluate(() => {
      const seen = ((window as unknown as { left: string[] }).left = [] as string[])
      new MutationObserver((changes) => changes.forEach((change) => change.addedNodes.forEach((node) => {
        if (node instanceof HTMLElement && node.matches('.is-leaving')) seen.push(node.className)
      }))).observe(document.body, { childList: true, subtree: true })
    })
  }
  const left = (page: Page) => page.evaluate(() => (window as unknown as { left: string[] }).left.length)

  test('a sheet follows the finger, goes back from a small pull and slides away after a long one', async ({ page }) => {
    await seed(page)
    await watch(page)
    await page.getByRole('button', { name: 'Menu' }).tap()
    const touch = finger(page, 'dialog[open] .grab')
    await expect.poll(() => offset(page, 'dialog[open]')).toBe(0)
    await touch.down(300)
    await touch.move(340)
    expect(await offset(page, 'dialog[open]')).toBe(40)
    // Never above its place.
    await touch.move(200)
    expect(await offset(page, 'dialog[open]')).toBe(0)
    await touch.move(330)
    // Held still, so this is no flick.
    await page.waitForTimeout(200)
    await touch.up(330)
    await expect.poll(() => offset(page, 'dialog[open]')).toBe(0)
    await expect(page.locator('dialog[open]')).toHaveCount(1)

    await touch.down(300)
    await touch.move(420)
    await page.waitForTimeout(200)
    await touch.up(420)
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    // It leaves from the bottom of the screen, above everything, not from inside the header that holds the menu.
    const copy = page.locator('.is-leaving')
    await expect(copy).toHaveCount(1)
    expect(await copy.evaluate((sheet) => sheet.parentElement === document.body && sheet.getBoundingClientRect().bottom >= innerHeight)).toBe(true)
    await expect.poll(() => left(page)).toBe(1)
    // The copy is cleared away, the menu button has the focus and the page answers again.
    await expect(page.locator('.is-leaving, .leaving-veil')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Menu' })).toBeFocused()
    await page.getByRole('button', { name: 'Menu' }).tap()
    await expect(page.locator('dialog[open]')).toHaveCount(1)
    await expect.poll(() => offset(page, 'dialog[open]')).toBe(0)
  })

  test('the picture sheet follows the finger and slides away, and opens again at once', async ({ page }) => {
    await seed(page)
    await openLevel(page, 14)
    await watch(page)
    const open = page.locator('.goal-picture')
    await open.tap()
    await expect(page.locator('.picture')).toBeVisible()
    await page.waitForTimeout(400)
    const touch = finger(page, '.picture-head')
    await touch.down(200)
    await touch.move(300)
    expect(await offset(page, '.picture')).toBe(100)
    await page.waitForTimeout(200)
    await touch.up(300)
    await expect(page.locator('.work[data-leaving]')).toHaveCount(1)
    await expect(page.locator('.picture')).toBeHidden()
    await open.tap()
    await expect(page.locator('.work.show-picture .picture')).toBeVisible()
    await expect.poll(() => offset(page, '.picture')).toBe(0)
  })

  test('with reduced motion a closed sheet is gone at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await seed(page)
    await watch(page, '0ms')
    await page.getByRole('button', { name: 'Menu' }).tap()
    await page.locator('dialog[open] .card-close').tap()
    await expect(page.locator('dialog')).toHaveCount(0)
    expect(await left(page)).toBe(0)
  })
})

test.describe('the last goal, met with an iPhone keyboard open', () => {
  type View = EventTarget & { height: number }
  const FULL = 740
  const KEYBOARD = 352

  test.beforeEach(({ page }) =>
    page.addInitScript((height) => {
      const real = window.matchMedia.bind(window)
      window.matchMedia = (query) => real(query === '(pointer: coarse)' ? 'all' : query)
      const view = Object.assign(new EventTarget(), { width: 375, height, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 })
      Object.defineProperty(window, 'visualViewport', { value: view, configurable: true })
      Object.defineProperty(window, 'fakeView', { value: view })
      const seen = Object.assign(window as unknown as { jumps: number }, { jumps: 0 })
      document.addEventListener('animationstart', (event) => { if (event.animationName === 'check-jump') seen.jumps++ })
    }, FULL),
  )

  const resize = (page: Page, height: number) =>
    page.evaluate((to) => {
      const view = (window as unknown as { fakeView: View }).fakeView
      view.height = to
      view.dispatchEvent(new Event('resize'))
    }, height)
  const jumps = (page: Page) => page.evaluate(() => (window as unknown as { jumps: number }).jumps)
  /** How big the tick is drawn: 0 while it waits. */
  const tick = (page: Page) => page.locator('.level-goals .goal-box .icon').first().evaluate((icon) => Number(getComputedStyle(icon).scale === 'none' ? 1 : getComputedStyle(icon).scale))

  const solve = async (page: Page) => {
    await seed(page)
    await openLevel(page, 1)
    await page.getByRole('textbox', { name: 'Command' }).tap()
    await expect(page.locator('.words.is-typing')).toBeVisible()
    await resize(page, FULL - KEYBOARD)
    await run(page, LEVEL_1)
    await expect(page.locator('.level-foot.is-ready')).toBeVisible()
  }

  test('the tick and Check it wait until the keyboard has gone, then move once', async ({ page }) => {
    await solve(page)
    // Still sliding: the box is there and empty, the button is still.
    await page.waitForTimeout(450)
    expect(await tick(page)).toBe(0)
    expect(await jumps(page)).toBe(0)
    await resize(page, FULL)
    await expect.poll(() => jumps(page)).toBe(1)
    await expect.poll(() => tick(page)).toBe(1)
    await expect(page.locator('.check-sparks')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    // Away and back again: nothing plays twice.
    await page.getByRole('textbox', { name: 'Command' }).tap()
    await expect(page.locator('.level-foot')).toBeHidden()
    await page.getByRole('textbox', { name: 'Command' }).blur()
    await expect(page.locator('.level-foot')).toBeVisible()
    await page.waitForTimeout(400)
    expect(await jumps(page)).toBe(1)
  })

  test('they still come when the phone never says the keyboard has gone', async ({ page }) => {
    await solve(page)
    await expect.poll(() => jumps(page), { timeout: 3000 }).toBe(1)
    await expect.poll(() => tick(page)).toBe(1)
  })

  test('Check it works straight away, without waiting', async ({ page }) => {
    await solve(page)
    await page.getByRole('button', { name: 'Check it' }).tap()
    await expect(page.locator('.clear-card, .level-foot.is-correct').first()).toBeVisible()
  })

  test('with reduced motion nothing jumps, and the tick is there at the end', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await solve(page)
    await resize(page, FULL)
    await page.waitForTimeout(500)
    expect(await tick(page)).toBe(1)
    expect(await page.locator('.level-foot .check').evaluate((button) => button.getAnimations({ subtree: true }).filter((move) => Number(move.effect!.getComputedTiming().activeDuration) > 0).length)).toBe(0)
  })
})

test.describe('the goal tick', () => {
  /** Counts the pops. Set before the app loads, so none is missed. */
  const count = (page: Page) => page.addInitScript(() => {
    const seen = window as unknown as { pops: { ms: number; shown: boolean }[] }
    seen.pops = []
    const animate = Element.prototype.animate
    Element.prototype.animate = function (frames, options) {
      if (typeof options === 'object' && options.id === 'tick-pop') seen.pops.push({ ms: options.duration as number, shown: this.getBoundingClientRect().width > 0 || !!(this.parentElement as HTMLElement).offsetWidth })
      return animate.call(this, frames, options)
    }
  })
  const pops = (page: Page) => page.evaluate(() => (window as unknown as { pops: { ms: number; shown: boolean }[] }).pops)

  test('on a phone it pops once, as the last goal closes the keyboard', async ({ page }) => {
    await count(page)
    // Says a finger is the pointer, as a phone does: only then does typing put the goals away.
    await page.addInitScript(() => {
      const real = window.matchMedia.bind(window)
      window.matchMedia = (query) => real(query === '(pointer: coarse)' ? 'all' : query)
    })
    await seed(page)
    await openLevel(page, 1)
    const input = page.getByRole('textbox', { name: 'Command' })
    const goal = page.locator('.level-goals .goal-box')
    await input.tap()
    await expect(goal).toBeHidden()
    expect(await pops(page)).toEqual([])
    await run(page, LEVEL_1)
    await expect(goal.locator('.icon')).toBeVisible()
    await expect.poll(() => pops(page)).toEqual([{ ms: 260, shown: true }])
    // Away and back again: the tick is simply there.
    await input.tap()
    await expect(goal).toBeHidden()
    await input.blur()
    await expect(goal).toBeVisible()
    await page.waitForTimeout(300)
    expect(await pops(page)).toHaveLength(1)
  })

  test('met in full screen, it waits until the goals are back', async ({ page }) => {
    await count(page)
    await seed(page)
    await openLevel(page, 1)
    const full = page.locator('.strip-button[aria-pressed]')
    const goal = page.locator('.level-goals .goal-box')
    await full.tap()
    await run(page, LEVEL_1)
    await expect(page.locator('.app.is-full')).toHaveCount(1)
    await expect(goal).toBeHidden()
    expect(await pops(page)).toEqual([])
    for (let round = 0; round < 2; round++) {
      await full.tap()
      await expect(goal).toBeVisible()
      await expect.poll(() => pops(page)).toEqual([{ ms: 260, shown: true }])
      await full.tap()
      await expect(goal).toBeHidden()
    }
  })

  test('with reduced motion it is simply there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await count(page)
    await seed(page)
    await openLevel(page, 1)
    await run(page, LEVEL_1)
    await page.getByRole('textbox', { name: 'Command' }).blur()
    await expect(page.locator('.level-goals .is-met .goal-box .icon')).toBeVisible()
    expect((await pops(page)).every(({ ms }) => ms === 0)).toBe(true)
  })

  test.describe('desktop', () => {
    test.use({ viewport: { width: 1300, height: 800 }, isMobile: false, hasTouch: false })
    test('it pops once, at once', async ({ page }) => {
      await count(page)
      await seed(page)
      await openLevel(page, 1)
      await run(page, LEVEL_1)
      await expect(page.locator('.goal-strip.is-met .goal-mark .icon')).toBeVisible()
      expect(await pops(page)).toEqual([{ ms: 260, shown: true }])
    })
  })
})

test.describe('the "Not yet" bar', () => {
  /** Notes every growth of the bar, and where the command line and the bar are as it starts. Set before the app loads. */
  const watch = (page: Page) => page.addInitScript(() => {
    const seen = window as unknown as { grown: { ms: number; line: number }[] }
    seen.grown = []
    const animate = Element.prototype.animate
    Element.prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options)
      if (typeof options === 'object' && options.id === 'foot-grow') {
        // Under reduced motion it is already over: this is then the final place.
        seen.grown.push({ ms: options.duration as number, line: document.querySelector('.prompt')!.getBoundingClientRect().bottom })
      }
      return animation
    }
  })
  const grown = (page: Page) => page.evaluate(() => (window as unknown as { grown: { ms: number; line: number }[] }).grown)
  const lineEnd = (page: Page) => page.locator('.prompt').evaluate((prompt) => prompt.getBoundingClientRect().bottom)
  const check = (page: Page) => page.getByRole('button', { name: 'Check it' }).tap()
  const back = (page: Page) => page.getByRole('button', { name: 'Back to terminal' })

  // Level 2 has two rows of words that fold to one as the bar comes; level 6 has one row.
  for (const id of [2, 6]) {
    test(`grows from where the command line was, on each failed check, in level ${id}`, async ({ page }) => {
      await watch(page)
      await seed(page)
      await openLevel(page, id)
      const before = await lineEnd(page)
      for (let round = 1; round <= 2; round++) {
        await check(page)
        await expect(back(page)).toBeFocused()
        await footStill(page)
        const all = await grown(page)
        expect(all).toHaveLength(round)
        expect(all[round - 1].ms).toBe(260)
        expect(Math.abs(all[round - 1].line - before)).toBeLessThan(1)
        // It did have somewhere to go, and nothing is cut off at the end.
        expect(await lineEnd(page)).toBeLessThan(before - 1)
        await inView(page, '.level-foot .wrong')
        expect(await page.locator('.level-foot').evaluate((foot) => foot.scrollHeight - foot.clientHeight)).toBeLessThanOrEqual(0)
        await back(page).tap()
        await expect(page.getByRole('button', { name: 'Check it' })).toBeVisible()
        expect(Math.abs((await lineEnd(page)) - before)).toBeLessThan(1)
      }
    })
  }

  test('with reduced motion it is simply there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await watch(page)
    await seed(page)
    await openLevel(page, 6)
    await check(page)
    await expect(back(page)).toBeFocused()
    const all = await grown(page)
    expect(all).toEqual([{ ms: 0, line: await lineEnd(page) }])
  })
})

test.describe('cards and hints on desktop', () => {
  test.use({ viewport: { width: 1300, height: 800 }, isMobile: false, hasTouch: false })
  /** Every entry motion that starts on the card or hint itself, by name and length. */
  const watch = (page: Page) => page.addInitScript(() => {
    const seen = window as unknown as { entries: string[] }
    seen.entries = []
    addEventListener('animationstart', (event) => {
      const box = event.target as HTMLElement
      // The dark layer behind a card reports its fade on the card as well.
      if (box.matches('.card, .tip') && !event.pseudoElement && event.animationName !== 'veil-in') seen.entries.push(`${event.animationName} ${getComputedStyle(box).animationDuration}`)
    }, true)
  })
  const entries = (page: Page) => page.evaluate(() => (window as unknown as { entries: string[] }).entries)

  test('notes and ask cards rise in, and a hint arrives once', async ({ page }) => {
    await watch(page)
    await seed(page)
    await openLevel(page, 6)
    // The note may have opened by itself first.
    await page.evaluate(() => ((window as unknown as { entries: string[] }).entries.length = 0))
    await page.getByRole('button', { name: 'Mia’s note' }).click()
    await expect.poll(() => entries(page)).toEqual(['level-rise 0.26s'])
    await page.locator('dialog[open] .card-close').click()
    await expect(page.locator('dialog')).toHaveCount(0)
    await page.locator('.term-change').click()
    await expect.poll(() => entries(page)).toEqual(['level-rise 0.26s', 'level-rise 0.26s'])
    await page.locator('dialog[open] .card-close').click()
    await expect(page.locator('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: /^Hint/ }).click()
    await expect.poll(() => entries(page)).toEqual(['level-rise 0.26s', 'level-rise 0.26s', 'arrive 0.26s'])
    await page.getByRole('button', { name: 'Next hint' }).click()
    await expect(page.getByText('Hint 2 of 3')).toBeVisible()
    await page.waitForTimeout(300)
    expect(await entries(page)).toHaveLength(3)
  })

  test('with reduced motion they are simply there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await watch(page)
    await seed(page)
    await openLevel(page, 6)
    await page.getByRole('button', { name: 'Mia’s note' }).click()
    await page.locator('dialog[open] .card-close').click()
    await page.getByRole('button', { name: /^Hint/ }).click()
    await expect(page.locator('.tip')).toBeVisible()
    expect((await entries(page)).filter((entry) => !entry.endsWith(' 0s'))).toEqual([])
  })
})

// A button's result line can sit under the screen's bottom edge on a phone; it scrolls just into view (owner's iPhone, 2026-12-28).
test.describe('on a phone, a button\'s short result line comes into view', () => {
  const passed = { started: true, passed: true, stars: 3 }
  const done = { version: 1, setupDone: true, shell: 'gitbash', levels: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((id) => [id, passed])) }
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} }, configurable: true }))
    await seed(page, done)
    await page.goto('/#/logbook')
  })
  // Scrolled only until the button shows, near the bottom of the screen.
  const justShowing = (page: Page, name: string) => page.getByRole('button', { name }).evaluate((button) => scrollBy(0, button.getBoundingClientRect().bottom - innerHeight + 8))

  test('Copy it in the feedback sheet', async ({ page }) => {
    await page.getByRole('button', { name: 'Write feedback' }).tap()
    const dialog = page.getByRole('dialog', { name: 'How did it go?' })
    const copy = dialog.getByRole('button', { name: 'Copy it' })
    await copy.evaluate((button) => button.scrollIntoView({ block: 'end' }))
    await copy.tap()
    await expect(dialog.getByRole('status').filter({ hasText: 'Copied.' })).toHaveText('Copied.')
    await expect.poll(() => dialog.locator('.lb-message').evaluate((line) => line.getBoundingClientRect().bottom <= innerHeight)).toBe(true)
    await inView(page, 'dialog .lb-message')
  })

  test('Export progress', async ({ page }) => {
    await justShowing(page, 'Export progress')
    await page.getByRole('button', { name: 'Export progress' }).tap()
    await expect(page.locator('main .lb-safe').getByRole('status')).toHaveText('Saved.')
    await expect.poll(() => page.locator('main .lb-safe .lb-message').evaluate((line) => line.getBoundingClientRect().bottom <= innerHeight)).toBe(true)
  })

  test('Import progress, wrong file', async ({ page }) => {
    await justShowing(page, 'Import progress')
    await page.locator('main .lb-safe input[type=file]').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from('[]') })
    await expect(page.locator('main .lb-safe').getByRole('status')).toHaveText('Not a GitOwl file. Nothing changed.')
    await expect.poll(() => page.locator('main .lb-safe .lb-message').evaluate((line) => line.getBoundingClientRect().bottom <= innerHeight)).toBe(true)
  })

  test('with the keyboard up, the first tap on Copy it or Send keeps the text box focused, so it is not lost', async ({ page }) => {
    await page.getByRole('button', { name: 'Write feedback' }).tap()
    const dialog = page.getByRole('dialog', { name: 'How did it go?' })
    const field = dialog.locator('textarea')
    await field.tap()
    const press = async (control: ReturnType<typeof dialog.getByRole>) => {
      await control.scrollIntoViewIfNeeded()
      const box = (await control.boundingBox())!
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await expect(field).toBeFocused()
    }
    await press(dialog.getByRole('button', { name: 'Copy it' }))
    await page.mouse.up()
    await expect(dialog.getByRole('status').filter({ hasText: 'Copied.' })).toHaveText('Copied.')
    await field.focus()
    // Pressed only: letting go would open GitHub.
    await press(dialog.getByRole('link', { name: /Send on GitHub/ }))
  })

  test('a line already on screen moves nothing', async ({ page }) => {
    await page.locator('main .lb-safe').evaluate((card) => card.scrollIntoView({ block: 'center' }))
    const before = await page.evaluate(() => Math.round(scrollY))
    await page.getByRole('button', { name: 'Export progress' }).tap()
    await expect(page.locator('main .lb-safe').getByRole('status')).toHaveText('Saved.')
    await page.waitForTimeout(400)
    expect(await page.evaluate(() => Math.round(scrollY))).toBe(before)
  })
})

// Import and Erase change how much of the Logbook sits above the progress box; the box stays where it was on screen (owner's iPhone, 2026-12-28).
test.describe('on a phone, the progress box stays put when Import or Erase changes the page', () => {
  const passed = { started: true, passed: true, stars: 3 }
  const done = { version: 1, setupDone: true, shell: 'gitbash', levels: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((id) => [id, passed])) }
  const boxTop = (page: Page) => page.locator('main .lb-safe').evaluate((box) => Math.round(box.getBoundingClientRect().top))
  const toMiddle = (page: Page) => page.locator('main .lb-safe').evaluate((box) => box.scrollIntoView({ block: 'center' }))

  test('importing into an empty game', async ({ page }) => {
    await seed(page, null)
    await page.goto('/#/logbook')
    await toMiddle(page)
    const before = await boxTop(page)
    await page.locator('main .lb-safe input[type=file]').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(done)) })
    await expect(page.locator('main .lb-safe').getByRole('status')).toHaveText('Imported.')
    await page.waitForTimeout(400)
    expect(Math.abs((await boxTop(page)) - before)).toBeLessThanOrEqual(2)
  })

  test('erasing a played game', async ({ page }) => {
    await seed(page, done)
    await page.goto('/#/logbook')
    await toMiddle(page)
    const before = await boxTop(page)
    await page.getByRole('button', { name: 'Erase progress' }).tap()
    await page.getByRole('dialog', { name: 'Erase all progress?' }).getByRole('button', { name: 'Erase progress' }).tap()
    await expect(page.locator('main .lb-safe').getByRole('status')).toHaveText('Erased.')
    await page.waitForTimeout(400)
    expect(Math.abs((await boxTop(page)) - before)).toBeLessThanOrEqual(2)
  })
})

// Both setup steps, in the look of the homepage: the round marks start where the title starts, at every size.
for (const [width, height] of [[320, 640], [390, 844], [844, 390], [820, 1100], [1100, 800], [1440, 900]]) {
  test.describe(`setup at ${width} by ${height}`, () => {
    test.use(width > 1024 ? { viewport: { width, height }, isMobile: false, hasTouch: false } : { viewport: { width, height } })

    test('the marks start under the title, nothing cut, light and dark', async ({ page }) => {
      for (const theme of ['light', 'dark']) {
        await seed(page, { version: 1, theme, setupDone: true, levels: {} })
        for (const step of ['terminal', 'github']) {
          await page.goto(`/#/setup/${step}`)
          await page.reload()
          if (step === 'terminal') await page.keyboard.press('Escape')
          await expect(page.locator('.setup-top, .setup-head h1').first()).toBeVisible()
          const found = await page.evaluate(() => {
            const shown = (el: Element) => el.getClientRects().length > 0 && !el.closest('.sr-only')
            const title = document.querySelector('.setup-top, .setup-head h1')!
            const start = title.getBoundingClientRect().left + parseFloat(getComputedStyle(title).paddingLeft)
            const marks = [...document.querySelectorAll('.auth-mark, .shell-option input')].filter(shown).map((el) => Math.abs(el.getBoundingClientRect().left - start) < 0.6)
            const terminal = document.querySelector('.panes > .term')
            const look = terminal && getComputedStyle(terminal)
            return {
              side: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
              cut: [...document.querySelectorAll('.setup-view *, .setup-head *, .setup-task *, .setup-foot *')].filter((el) => shown(el) && getComputedStyle(el).display !== 'inline' && el.scrollWidth > el.clientWidth + 1).length,
              lined: marks.every(Boolean),
              // A black shadow under a black box needs a lighter edge between them.
              apart: !look || !look.boxShadow.startsWith(look.borderTopColor),
            }
          })
          expect(found, `${step}, ${theme}`).toEqual({ side: 0, cut: 0, lined: true, apart: true })
        }
      }
    })
  })
}
