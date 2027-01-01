import { expect, test, type Page } from '@playwright/test'
import { seed } from './helpers'

/** How much of a picture is outline ink. That is its darkest colour; the sides are never that dark. */
async function inkOf(page: Page, reader: Page, piece: string) {
  const shot = await page.locator(piece).first().screenshot()
  return reader.evaluate(async (data) => {
    const picture = new Image()
    picture.src = data
    await picture.decode()
    const canvas = document.createElement('canvas')
    canvas.width = picture.width
    canvas.height = picture.height
    const pen = canvas.getContext('2d')!
    pen.drawImage(picture, 0, 0)
    const dots = pen.getImageData(0, 0, canvas.width, canvas.height).data
    let dark = 0
    for (let at = 0; at < dots.length; at += 4) if (Math.max(dots[at], dots[at + 1], dots[at + 2]) < 60) dark++
    return dark / (dots.length / 4)
  }, `data:image/png;base64,${shot.toString('base64')}`)
}

// Sizes cannot tell whether a picture is really drawn: Firefox once painted the sides of every thick picture over its face.
test('the thick pictures show their face, not only their sides', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await seed(page, { version: 1, theme: 'light', setupDone: true, levels: {} })
  const reader = await context.newPage()
  for (const [route, piece] of [['', '.value-piece'], ['', '.lc .thick'], ['#/learn', '.how-card .thick'], ['#/logbook', '.safe-piece'], ['#/privacy', '.faq-piece'], ['#/nope', '.state-piece']]) {
    await page.goto('/' + route)
    await page.reload()
    // Looked at until the page has faded in.
    await expect.poll(() => inkOf(page, reader, piece), { message: `${piece} on ${route || 'the homepage'}` }).toBeGreaterThan(0.005)
  }
})
