import { useEffect, useRef, type ReactNode } from 'react'
import { isNarrow, useBackClose } from '../hooks/useBackClose'
import { useSwipeDown } from '../hooks/useSwipeDown'
import { Icon } from './Icon'

type Props = { label: string; closeLabel: string; onClose: () => void; children: ReactNode; className?: string; /** Back closes it too. Android already does this for any dialog; this covers iPhone. */ back?: boolean }

/** A card over the level, a sheet on a phone. Closes with the cross, with its own button, with Esc, a tap outside or a drag down. */
export function Dialog({ label, closeLabel, onClose, children, className = 'card', back = false }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const leave = useBackClose(back, onClose)
  const close = back ? leave : onClose
  const swipe = useSwipeDown(close)
  useEffect(() => {
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal()
      // showModal focuses the first control; a card can name its main action instead.
      dialog.current.querySelector<HTMLElement>('[data-autofocus]')?.focus()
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
