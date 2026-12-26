/** A CSS time in milliseconds. The build shortens `460ms` to `.46s`, so both units turn up. */
export const milliseconds = (time: string) => (parseFloat(time) || 0) * (time.trim().endsWith('ms') ? 1 : 1000)

/** How far the finger, or a slide still running, has moved a sheet down. */
export const pulled = (sheet: Element) => parseFloat(getComputedStyle(sheet).translate.split(' ')[1]) || 0

/** The duration and easing tokens as animation options. The durations are 0 under reduced motion. */
export function timing(duration: '--d-quick' | '--d-base', easing: '--ease-out' | '--ease-pop' = '--ease-out') {
  const style = getComputedStyle(document.documentElement)
  return { duration: milliseconds(style.getPropertyValue(duration)), easing: style.getPropertyValue(easing).trim() || 'ease-out' }
}

/** Slides a sheet down and off the screen, from wherever the finger left it. */
export const slideAway = (sheet: Element, from: number) =>
  sheet.animate([{ translate: `0 ${from}px` }, { translate: '0 100%' }], { ...timing('--d-quick'), fill: 'forwards' })

/**
 * Lets a closing card leave instead of vanishing. Call it as the card is about to be taken off the page.
 * The app has already moved on: what leaves is the old element, out of reach of taps, keys and screen readers.
 */
export function leave(card: HTMLElement, slides: boolean) {
  const { duration, easing } = timing('--d-quick')
  if (!duration || !card.animate) return
  const from = pulled(card)
  const { height } = card.getBoundingClientRect()
  const scrolled = [card, ...card.querySelectorAll('.card-body')].map((element) => [element, element.scrollTop] as const)
  queueMicrotask(() => {
    // Still there: React only rehearsed the closing (StrictMode, in development).
    if (card.isConnected) return
    const veil = document.createElement('div')
    veil.className = 'leaving-veil'
    card.classList.add('is-leaving')
    card.removeAttribute('open')
    card.inert = true
    card.ariaHidden = 'true'
    // Its own height, whatever the keyboard or a folded part does meanwhile.
    card.style.height = `${height}px`
    // Not where it was: a header or a card that moves would hold it inside itself, or cover it.
    document.body.append(veil, card)
    for (const [element, top] of scrolled) element.scrollTop = top
    const fade = [{ opacity: 1 }, { opacity: 0 }]
    veil.animate(fade, { duration, easing, fill: 'forwards' })
    const going = slides ? slideAway(card, from) : card.animate(fade, { duration, easing, fill: 'forwards' })
    going.onfinish = going.oncancel = () => {
      veil.remove()
      card.remove()
    }
  })
}
