// The share image, drawn on a canvas in the player's browser. Nothing is sent anywhere: the only thing loaded
// is the game's own logo. The name is drawn as text, never read as markup.
import { PIN_BOX, pin } from './badges'
import type { SetId } from './levels'
import { strings } from './strings'

export const POST_SIZE = 1200

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

function drawPin(context: CanvasRenderingContext2D, set: SetId, x: number, y: number, width: number) {
  const art = pin(set, strings.sets.names[set])
  const scale = width / PIN_BOX.width
  context.save()
  context.translate(x, y)
  context.scale(scale, scale)
  for (const shape of art.shapes) {
    const path = new Path2D(shape.d)
    context.save()
    if (shape.at) context.translate(shape.at, shape.at)
    context.fillStyle = context.strokeStyle = token(shape.fill)
    context.fill(path)
    // A hair of the same colour closes the seams between cells when the ticket is tilted.
    context.lineWidth = 0.06
    context.stroke(path)
    context.restore()
  }
  context.restore()
}

/** The headline, wrapped by word and made smaller, from `start`, until it fits its column. */
function wrap(context: CanvasRenderingContext2D, text: string, width: number, height: number, start: number, breakWords = false): { size: number; lines: string[] } {
  const family = token('--font-pixel')
  let size = start
  let lines: string[]
  for (;;) {
    context.font = `${size}px ${family}`
    lines = []
    const words = text.split(' ').flatMap((word) => (breakWords ? pieces(context, word, width) : [word]))
    for (const word of words) {
      const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word
      if (lines.length && context.measureText(joined).width <= width) lines[lines.length - 1] = joined
      else lines.push(word)
    }
    if (size <= 40 || (lines.length * size * LEADING <= height && lines.every((line) => context.measureText(line).width <= width))) break
    size -= 4
  }
  // A name with no spaces can still be wider than its column at the smallest size: start again, breaking it.
  if (!breakWords && lines.some((line) => context.measureText(line).width > width)) return wrap(context, text, width, height, start, true)
  // Even out the lines, as text-wrap: balance does: filled from the last line up, then the narrowest column
  // that still needs no more lines, so no word is left alone at the end.
  if (!breakWords) {
    const fits = (set: string[], w: number) => set.length <= lines.length && set.every((line) => context.measureText(line).width <= w)
    let narrow = width
    if (fits(breakInto(context, text, narrow), narrow)) lines = breakInto(context, text, narrow)
    while (narrow > 8 && fits(breakInto(context, text, narrow - 8), narrow - 8)) {
      narrow -= 8
      lines = breakInto(context, text, narrow)
    }
  }
  return { size, lines }
}

/** Words laid into lines no wider than `width`, at the context's current font, filled from the last line up. */
function breakInto(context: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = []
  for (const word of text.split(' ').reverse()) {
    const joined = lines.length ? `${word} ${lines[0]}` : word
    if (lines.length && context.measureText(joined).width <= width) lines[0] = joined
    else lines.unshift(word)
  }
  return lines
}

/** A word cut into parts that each fit the width, between whole letters. */
function pieces(context: CanvasRenderingContext2D, word: string, width: number) {
  const parts = ['']
  for (const { segment } of new Intl.Segmenter().segment(word)) {
    const last = parts[parts.length - 1]
    if (last && context.measureText(last + segment).width > width) parts.push(segment)
    else parts[parts.length - 1] = last + segment
  }
  return parts
}

// The layout, in pixels of the 1200 square (owner 2026-12-24, after the Duolingo share card: one calm field, big words, the pin, a small logo).
const EDGE = 104
const LEADING = 0.92
const HEAD = { size: 154, width: 557 }
const PIN_WIDTH = 364
const TERM = { top: 763, height: 193, radius: 26, line: 4, shadow: 11, inset: 47, rows: 61 }
const FOOT = 1091

/** A soft sunburst behind the pin, fading out before the edges: the same rays as on the finish screen. */
function rays(context: CanvasRenderingContext2D, x: number, y: number) {
  const band = token('--post-band')
  const reach = 600
  const fade = context.createRadialGradient(x, y, 0, x, y, reach)
  fade.addColorStop(0, band)
  fade.addColorStop(0.3, band)
  fade.addColorStop(1, `${band}00`)
  context.save()
  context.globalAlpha = 0.11
  context.fillStyle = fade
  for (let at = 0; at < 20; at++) {
    const from = (at * Math.PI) / 10
    context.beginPath()
    context.moveTo(x, y)
    context.arc(x, y, reach, from, from + Math.PI / 20)
    context.fill()
  }
  context.restore()
}

/** The whole post: on the game's dark ink, the name line beside the set's pin, the push that proves it, the logo in the corner. */
export function drawPost(canvas: HTMLCanvasElement, set: SetId, name: string, logo?: HTMLImageElement) {
  canvas.width = POST_SIZE
  canvas.height = POST_SIZE
  const context = canvas.getContext('2d')
  if (!context) return
  const words = strings.badge.post[set]
  const text = (value: string, atX: number, atY: number, font: string, colour: string, align: CanvasTextAlign = 'left', baseline: CanvasTextBaseline = 'top') => {
    context.font = font
    context.fillStyle = colour
    context.textAlign = align
    context.textBaseline = baseline
    context.fillText(value, atX, atY)
  }
  const box = (atX: number, atY: number, w: number, h: number, r: number, colour: string) => {
    context.beginPath()
    context.roundRect(atX, atY, w, h, r)
    context.fillStyle = colour
    context.fill()
  }

  context.fillStyle = token('--post-bg')
  context.fillRect(0, 0, POST_SIZE, POST_SIZE)

  // The words, top left. The isolate marks keep a right-to-left name from reordering the sentence around it.
  const kickFont = `700 38px ${token('--font-body')}`
  const subFont = `600 36px ${token('--font-body')}`
  const headTop = EDGE + 67
  const room = TERM.top - 60 - 66 - headTop
  const { size, lines } = wrap(context, name ? words.named(`\u2068${name}\u2069`) : words.unnamed, HEAD.width, room, HEAD.size)
  const subTop = headTop + lines.length * size * LEADING + 30
  const bottom = subTop + 36

  // The pin, right, centred on the words, with the burst behind it.
  const pinHeight = (PIN_WIDTH * PIN_BOX.height) / PIN_BOX.width
  const pinX = POST_SIZE - EDGE - PIN_WIDTH
  const pinY = (EDGE + bottom) / 2 - pinHeight / 2
  rays(context, pinX + PIN_WIDTH / 2, pinY + pinHeight / 2)
  drawPin(context, set, pinX, pinY, PIN_WIDTH)

  text(strings.badge.complete, EDGE, EDGE, kickFont, token('--post-band'))
  lines.forEach((line, at) => text(line, EDGE, headTop + at * size * LEADING, `${size}px ${token('--font-pixel')}`, token('--post-paper')))
  text(words.sub, EDGE, subTop, subFont, token('--post-dot'))

  // The terminal, in the site's outlined box with its hard offset shadow.
  const termWidth = POST_SIZE - EDGE * 2 - TERM.shadow
  box(EDGE + TERM.shadow, TERM.top + TERM.shadow, termWidth, TERM.height, TERM.radius, token('--post-term-shadow'))
  box(EDGE, TERM.top, termWidth, TERM.height, TERM.radius, token('--post-term-line'))
  box(EDGE + TERM.line, TERM.top + TERM.line, termWidth - TERM.line * 2, TERM.height - TERM.line * 2, TERM.radius - TERM.line, token('--post-term'))
  const mono = `500 36px ${token('--font-mono')}`
  const first = TERM.top + TERM.height / 2 - TERM.rows / 2
  // The branch name, the command's last word, is picked out.
  const [command, result] = words.terminal
  const before = command.slice(0, command.lastIndexOf(' ') + 1)
  context.font = mono
  const branchAt = EDGE + TERM.inset + context.measureText(before).width
  text(before, EDGE + TERM.inset, first, mono, token('--post-term-text'), 'left', 'middle')
  text(command.slice(before.length), branchAt, first, mono, token('--post-blue'), 'left', 'middle')
  text(result, EDGE + TERM.inset, first + TERM.rows, mono, token('--post-ok'), 'left', 'middle')

  // The foot: the logo alone, small in the corner (owner 2026-12-24: no level count, no address).
  if (logo?.naturalWidth) {
    const logoHeight = 56
    const logoWidth = (logoHeight * logo.naturalWidth) / logo.naturalHeight
    context.drawImage(logo, EDGE, FOOT - logoHeight / 2, logoWidth, logoHeight)
  }
}

/** The fonts and the logo the image uses. Each may fail alone: the image is then drawn with what there is. */
export async function loadArt(): Promise<HTMLImageElement | undefined> {
  const logo = new Image()
  logo.src = '/logo-dark.svg'
  await Promise.all([
    logo.decode().catch(() => {}),
    document.fonts?.load(`154px ${token('--font-pixel')}`).catch(() => {}),
    document.fonts?.load(`600 36px ${token('--font-body')}`).catch(() => {}),
    document.fonts?.load(`700 38px ${token('--font-body')}`).catch(() => {}),
    document.fonts?.load(`500 36px ${token('--font-mono')}`).catch(() => {}),
  ])
  return logo
}

export const toBlob = (canvas: HTMLCanvasElement) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
