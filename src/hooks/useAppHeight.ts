import { useEffect } from 'react'

/** How long after the keyboard moves the screen keeps checking where the visible area ended up. */
const SETTLE_MS = 1000

/** How often it looks again after that, for as long as a text field has the focus. */
const TYPING_MS = 250

/** Fields that bring up the on-screen keyboard. A button or a sheet taking the focus does not, so it starts no checking. */
const TYPED = 'input:not([type=button], [type=checkbox], [type=radio], [type=submit], [type=reset], [type=range], [type=color], [type=file]), textarea, [contenteditable]:not([contenteditable=false])'

/**
 * Call as a text line takes the focus. iOS slides the whole page up to show a line the keyboard is about to cover, but the
 * level makes room for the keyboard itself, so the slide only cut off its top. For the frame in which iOS looks, the line
 * is out of sight above the screen, and iOS leaves the page where it is.
 */
export function keepPageStill(field: HTMLInputElement) {
  const { value } = field
  field.style.transform = 'translateY(-200vh)'
  requestAnimationFrame(() => {
    field.style.removeProperty('transform')
    redrawCaret(field, value)
    // Once more when the keyboard is up and the level has taken its new height.
    setTimeout(() => redrawCaret(field, value), SLIDE_MS + 100)
  })
}

/**
 * iOS works out where to draw the cursor as the line takes the focus, which is while keepPageStill holds it off the
 * screen, and looks again only when the cursor moves: it stayed invisible until a second tap. So move the cursor and put
 * it straight back. Nothing is painted in between, and no typing event is sent. Not once the player has typed or selected.
 */
function redrawCaret(field: HTMLInputElement, value: string) {
  const at = field.selectionStart
  if (document.activeElement !== field || field.value !== value || at === null || at !== field.selectionEnd) return
  // An empty line has nowhere to move the cursor to, so it holds a space for that moment.
  if (!value) field.value = ' '
  field.setSelectionRange(at ? 0 : 1, at ? 0 : 1)
  if (!value) field.value = ''
  field.setSelectionRange(at, at)
}

/** About how long a phone keyboard takes to slide in or away. */
const SLIDE_MS = 300

/** When the on-screen keyboard last started to close. */
let closedAt = -Infinity

/**
 * Runs once the on-screen keyboard has slid away, or right now if it was not open. For small moments at the edge of the
 * screen that nobody would see while the keyboard is still moving. Returns a way to call it off.
 */
export function afterKeyboard(run: () => void) {
  let frame = 0
  const look = () => {
    const since = performance.now() - closedAt
    const view = window.visualViewport
    // An iPhone says the room is back only once the keyboard has gone. Android gives it back at the start, hence the wait.
    const gone = since >= SLIDE_MS && (!view || view.height >= window.innerHeight - 1)
    if (gone || since >= SETTLE_MS) run()
    else frame = requestAnimationFrame(look)
  }
  look()
  return () => cancelAnimationFrame(frame)
}

/** An iPhone keyboard covers the page without resizing it, so the level takes its height from what is still visible. */
export function useAppHeight() {
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const root = document.documentElement
    let shown = ''
    // Set when focus leaves the last text field: until iOS reports the keyboard gone, the screen already takes its full size.
    let closingUntil = 0
    const fit = () => {
      if (closingUntil) {
        if (view.height < window.innerHeight - 1 && performance.now() < closingUntil) return
        closingUntil = 0
      }
      // Zoomed in, the visible height is the zoom's, not the keyboard's.
      const next = view.scale > 1.01 ? '' : `${view.height}|${view.offsetTop}`
      if (next === shown) return
      shown = next
      if (!next) {
        root.style.removeProperty('--app-h')
        root.style.removeProperty('--app-top')
      } else {
        root.style.setProperty('--app-h', `${view.height}px`)
        // iOS slides the visible area down to show the focused line; the screen follows so nothing jumps.
        root.style.setProperty('--app-top', `${view.offsetTop}px`)
      }
    }
    // iOS keeps sliding the visible area after its last resize or scroll event while the keyboard opens,
    // which left the screen too high: cut off at the top and a gap above the keyboard. So keep checking for a moment.
    let frame = 0
    let until = 0
    const settle = () => {
      fit()
      frame = performance.now() < until ? requestAnimationFrame(settle) : 0
    }
    const watch = () => {
      until = performance.now() + SETTLE_MS
      if (!frame) settle()
    }
    fit()
    const events = ['resize', 'scroll'] as const
    events.forEach((type) => view.addEventListener(type, watch))
    // Focus moving into or out of a text field is when the keyboard comes and goes. Only those: checking every frame
    // whenever a sheet opened and focused its button made each sheet stutter as it rose. Looked at a frame later, so a
    // sheet that hands its first focus straight on (the name field to Create my post) starts nothing either.
    let typing = false
    let look = 0
    // iOS can slide the page once more, long after the keyboard opened, without saying so: the level then stayed cut off
    // at the top. A slow look while typing puts it right, and costs nothing when nothing moved.
    let slow = 0
    const lookAgain = () => {
      // A field taken off the page while it had the focus never says it lost it.
      if (document.activeElement?.matches(TYPED)) fit()
      else closing()
    }
    // The keyboard is going. iOS says so only once it has slid away, so the sheet sat short, then jumped to full size.
    // Take the full size now and let the keyboard slide away over it, as apps do.
    const closing = () => {
      typing = false
      clearInterval(slow)
      closingUntil = performance.now() + SETTLE_MS
      if (window.matchMedia?.('(pointer: coarse)').matches) closedAt = performance.now()
      shown = ''
      root.style.removeProperty('--app-h')
      root.style.removeProperty('--app-top')
      watch()
    }
    const onFocus = () => {
      cancelAnimationFrame(look)
      look = requestAnimationFrame(() => {
        const now = document.activeElement?.matches(TYPED) ?? false
        if (now === typing) return
        if (!now) return closing()
        typing = true
        closingUntil = 0
        clearInterval(slow)
        slow = window.setInterval(lookAgain, TYPING_MS)
        watch()
      })
    }
    // Leaving a text field for anything but another one: full size at once, in the same moment, so a sheet that measures
    // itself straight after (the post card growing out of the name card) measures the full size, not the keyboard's.
    const onLeave = (event: FocusEvent) => {
      const to = event.relatedTarget
      if (typing && event.target instanceof Element && event.target.matches(TYPED) && !(to instanceof Element && to.matches(TYPED))) closing()
      onFocus()
    }
    window.addEventListener('focusin', onFocus)
    window.addEventListener('focusout', onLeave)
    return () => {
      events.forEach((type) => view.removeEventListener(type, watch))
      window.removeEventListener('focusin', onFocus)
      window.removeEventListener('focusout', onLeave)
      cancelAnimationFrame(frame)
      cancelAnimationFrame(look)
      clearInterval(slow)
      root.style.removeProperty('--app-top')
      root.style.removeProperty('--app-h')
    }
  }, [])
}
