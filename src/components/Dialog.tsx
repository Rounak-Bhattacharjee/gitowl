import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icon'

type Props = { label: string; closeLabel: string; onClose: () => void; children: ReactNode }

/** A card over the level. Closes with the cross, with its own button, or with Esc. */
export function Dialog({ label, closeLabel, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="card"
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // Browsers may close a dialog themselves on a second Esc.
      onClose={onClose}
    >
      <div className="card-body">{children}</div>
      <button type="button" className="icon-button card-close" aria-label={closeLabel} title={closeLabel} onClick={onClose}>
        <Icon name="x" />
      </button>
    </dialog>
  )
}
