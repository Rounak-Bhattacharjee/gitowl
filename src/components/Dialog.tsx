import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { isNarrow, useBackClose } from '../hooks/useBackClose'
import { useSwipeDown } from '../hooks/useSwipeDown'
import { leave } from '../sheetMotion'
import { Icon } from './Icon'

type Props = { label: string; closeLabel: string; onClose: () => void; children: ReactNode; className?: string }

/** A card over the level, a sheet on a phone. Closes with the cross, with its own button, with Esc, Back (phone and tablet), a tap outside or a drag down. */
export function Dialog({ label, closeLabel, onClose, children, className = 'card' }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<Element | null>(null)
  const close = useBackClose(true, onClose)
  const swipe = useSwipeDown(close)
  // However it closes, by a button, Back or a drag: a sheet slides away, the Level clear ticket and desktop cards fade.
  useLayoutEffect(() => {
    const card = dialog.current
    return () => {
      if (card) leave(card, isNarrow() && !card.classList.contains('stage-clear'))
    }
  }, [])
  useEffect(() => {
    if (dialog.current && !dialog.current.open) {
      opener.current = document.activeElement
      // Named up front, so the dialog focuses it as it opens. Left to showModal, the first control took the focus for a
      // moment first; on the share sheet that was the name field, which folded the pin and unfolded it again.
      const named = dialog.current.querySelector<HTMLElement>('[data-autofocus]')
      if (named) named.autofocus = true
      dialog.current.showModal()
      // showModal focuses the first control; a card can name its main action instead.
      dialog.current.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }
    // Focus goes back to what opened the sheet, unless the screen already put it somewhere else.
    return () => {
      const from = opener.current
      requestAnimationFrame(() => {
        const now = document.activeElement
        if ((!now || now === document.body) && from instanceof HTMLElement && from.isConnected) from.focus({ preventScroll: true })
      })
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      className={className}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      // Browsers may close a dialog themselves on a second Esc.
      onClose={onClose}
      // On a phone a tap above the sheet closes it. The backdrop counts as the dialog, so check where the tap landed.
      onClick={(event) => {
        if (event.target === dialog.current && isNarrow() && event.clientY < dialog.current.getBoundingClientRect().top) close()
      }}
    >
      <div className="grab" aria-hidden="true" {...swipe} />
      <div className="card-body">{children}</div>
      <button type="button" className="icon-button card-close" aria-label={closeLabel} title={closeLabel} onClick={close}>
        <Icon name="x" />
      </button>
    </dialog>
  )
}
