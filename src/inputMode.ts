// Marks the page while it is being used by touch, so styles.css can leave the focus ring off.
// Keyboard users keep it: the first Tab or arrow key brings it back.
export function watchInput(root = document.documentElement) {
  const touch = (on: boolean) => root.toggleAttribute('data-touch', on)
  // Before the first tap, a phone or tablet counts as touch: a level can open its note straight away.
  touch(window.matchMedia('(pointer: coarse)').matches)
  window.addEventListener('pointerdown', (event) => touch(event.pointerType !== 'mouse'), true)
  window.addEventListener('keydown', (event) => (event.key === 'Tab' || event.key.startsWith('Arrow')) && touch(false), true)
}
