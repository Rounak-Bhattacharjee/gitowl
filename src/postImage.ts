// The share image, drawn on a canvas in the player's browser. Nothing is sent anywhere: the only thing loaded
// is the game's own logo. The name is drawn as text, never read as markup.
import { PIN_BOX, pin } from './badges'
import type { SetId } from './levels'
import { inSet, levels } from './levels'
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

/** The headline, wrapped by word and made smaller until it fits its column. */
function wrap(context: CanvasRenderingContext2D, text: string, width: number, height: number, breakWords = false): { size: number; lines: string[] } {
  const family = token('--font-pixel')
  let size = 108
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
    if (size <= 40 || (lines.length * size * 0.95 <= height && lines.every((line) => context.measureText(line).width <= width))) break
    size -= 4
  }
  // A name with no spaces can still be wider than its column at the smallest size: start again, breaking it.
  if (!breakWords && lines.some((line) => context.measureText(line).width > width)) return wrap(context, text, width, height, true)
  return { size, lines }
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

const TICKET = { x: 160, y: 156, width: 880, height: 780, radius: 30 }

// Pixel confetti above and beside the ticket, thickest at the top: x, y, size and colour. Fixed, so the same pin always makes the same image.
const CONFETTI: readonly (readonly [number, number, number, string])[] = [
  [214, 70, 22, '--post-berry'], [300, 112, 12, '--post-band'], [420, 58, 16, '--post-blue'], [566, 96, 12, '--post-ok'],
  [700, 52, 22, '--post-band'], [836, 104, 12, '--post-berry'], [956, 64, 16, '--post-ok'], [1086, 130, 22, '--post-blue'],
  [86, 150, 16, '--post-band'], [60, 296, 22, '--post-ok'], [104, 452, 12, '--post-blue'], [1104, 300, 12, '--post-band'],
  [1072, 468, 20, '--post-berry'], [74, 668, 14, '--post-berry'], [1116, 690, 14, '--post-ok'], [98, 872, 12, '--post-band'],
]

/** Soft rays from behind the ticket, the same ones that turn behind the pin on screen. */
function rays(context: CanvasRenderingContext2D, x: number, y: number) {
  context.save()
  context.globalAlpha = 0.07
  context.fillStyle = token('--post-band')
  for (let at = 0; at < 18; at++) {
    const from = (at * Math.PI) / 9
    context.beginPath()
    context.moveTo(x, y)
    context.arc(x, y, POST_SIZE, from, from + Math.PI / 18)
    context.fill()
  }
  context.restore()
}

/** The whole post: a tilted ticket like the one at the end of a level, on the game's dark ink, signed in the corner. */
export function drawPost(canvas: HTMLCanvasElement, set: SetId, name: string, logo?: HTMLImageElement) {
  canvas.width = POST_SIZE
  canvas.height = POST_SIZE
  const context = canvas.getContext('2d')
  if (!context) return
  const words = strings.badge.post[set]
  const ink = token('--pin-ink')
  const { x, y, width, height, radius } = TICKET
  const centre = x + width / 2
  const count = inSet(levels, set).length
  const text = (value: string, atX: number, atY: number, font: string, colour: string, align: CanvasTextAlign = 'left') => {
    context.font = font
    context.fillStyle = colour
    context.textAlign = align
    context.fillText(value, atX, atY)
  }
  const shape = (atX: number, atY: number, w: number, h: number, r: number, colour: string) => {
    context.beginPath()
    context.roundRect(atX, atY, w, h, r)
    context.fillStyle = colour
    context.fill()
  }

  context.fillStyle = token('--post-bg')
  context.fillRect(0, 0, POST_SIZE, POST_SIZE)
  rays(context, centre, y + height / 2)
  for (const [atX, atY, size, colour] of CONFETTI) {
    context.fillStyle = token(colour)
    context.fillRect(atX, atY, size, size)
  }
  // Small, in the bottom corner, lined up with the ticket's right edge.
  if (logo?.naturalWidth) {
    const logoWidth = 176
    const logoHeight = (logoWidth * logo.naturalHeight) / logo.naturalWidth
    context.drawImage(logo, x + width - logoWidth, 1072 - logoHeight / 2, logoWidth, logoHeight)
  }

  context.save()
  context.translate(centre, y + height / 2)
  context.rotate((-1.5 * Math.PI) / 180)
  context.translate(-centre, -y - height / 2)
  shape(x + 14, y + 14, width, height, radius, token('--post-shadow'))
  shape(x, y, width, height, radius, token('--post-paper'))

  context.save()
  context.beginPath()
  context.roundRect(x, y, width, height, radius)
  context.clip()
  context.fillStyle = token('--post-band')
  context.fillRect(x, y, width, 100)
  context.fillStyle = ink
  context.fillRect(x, y + 100, width, 5)
  context.fillStyle = token('--post-dot')
  for (let dotY = y + 130; dotY < y + 540; dotY += 30) for (let dotX = x + 26; dotX < x + width; dotX += 30) context.fillRect(dotX, dotY, 3, 3)
  context.restore()

  const bold = `700 30px ${token('--font-body')}`
  text(strings.badge.complete, x + 48, y + 62, bold, token('--post-on-band'))
  text(strings.badge.levels(count), x + width - 48, y + 62, bold, token('--post-on-band'), 'right')

  drawPin(context, set, x + width - 48 - 310, y + 150, 310)

  // The headline and the line under it, centred as one block beside the pin.
  // The isolate marks keep a right-to-left name from reordering the sentence around it.
  const { size, lines } = wrap(context, name ? words.named(`\u2068${name}\u2069`) : words.unnamed, 430, 270)
  const top = y + 330 - (lines.length * size * 0.95 + 66) / 2
  lines.forEach((line, at) => text(line, x + 48, top + size * 0.72 + at * size * 0.95, `${size}px ${token('--font-pixel')}`, token('--post-text')))
  text(words.sub, x + 48, top + lines.length * size * 0.95 + 52, `600 32px ${token('--font-body')}`, token('--post-soft'))

  context.strokeStyle = token('--post-dot')
  context.lineWidth = 5
  context.setLineDash([16, 12])
  context.beginPath()
  context.moveTo(x + 44, y + 556)
  context.lineTo(x + width - 44, y + 556)
  context.stroke()
  context.setLineDash([])
  // The bites either side of the tear line, as on the ticket at the end of a level.
  for (const atX of [x, x + width]) {
    context.beginPath()
    context.arc(atX, y + 556, 22, 0, Math.PI * 2)
    context.fillStyle = token('--post-bg')
    context.fill()
  }

  shape(x + 36, y + 592, width - 72, 152, 18, token('--post-term'))
  const mono = `500 29px ${token('--font-mono')}`
  // The branch name, the command's last word, is picked out.
  const [command, result] = words.terminal
  const before = command.slice(0, command.lastIndexOf(' ') + 1)
  context.font = mono
  const branchAt = x + 72 + context.measureText(before).width
  text(before, x + 72, y + 656, mono, token('--post-term-text'))
  text(command.slice(before.length), branchAt, y + 656, mono, token('--post-blue'))
  text(result, x + 72, y + 710, mono, token('--post-ok'))
  context.restore()
}

/** The fonts and the logo the image uses. Each may fail alone: the image is then drawn with what there is. */
export async function loadArt(): Promise<HTMLImageElement | undefined> {
  const logo = new Image()
  logo.src = '/logo-dark.svg'
  await Promise.all([
    logo.decode().catch(() => {}),
    document.fonts?.load(`96px ${token('--font-pixel')}`).catch(() => {}),
    document.fonts?.load(`600 32px ${token('--font-body')}`).catch(() => {}),
    document.fonts?.load(`700 30px ${token('--font-body')}`).catch(() => {}),
    document.fonts?.load(`500 29px ${token('--font-mono')}`).catch(() => {}),
  ])
  return logo
}

export const toBlob = (canvas: HTMLCanvasElement) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
