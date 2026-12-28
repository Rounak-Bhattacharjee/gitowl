import { useState } from 'react'
import type { ShellId } from '../engine/types'
import { strings } from '../strings'
import { Dialog } from './Dialog'

const SHELLS: readonly ShellId[] = ['gitbash', 'powershell', 'zsh']

type Props = {
  current: ShellId
  /** A command has been run, so changing loses work. */
  started: boolean
  onPick: (shell: ShellId) => void
  onClose: () => void
}

/** "Which terminal?" from inside a level: the same three rows as setup, so the choice is made one way everywhere. */
export function ShellPicker({ current, started, onPick, onClose }: Props) {
  const [picked, setPicked] = useState(current)
  const setup = strings.starter
  const text = strings.terminal
  return (
    <Dialog label={setup.terminal} closeLabel={text.pickNo} onClose={onClose} className="card is-ask">
      <h2>{setup.terminal}</h2>
      <p>{started ? `${text.pickAsk} ${text.pickRestart}` : text.pickAsk}</p>
      <fieldset className="shell-options">
        <legend className="sr-only">{setup.shellLabel}</legend>
        <div className="setup-list">
          {SHELLS.map((id) => (
            <label className="shell-option" key={id}>
              <input type="radio" name="level-shell" value={id} data-autofocus={id === picked || undefined} checked={id === picked} onChange={() => setPicked(id)} />
              <span><b>{setup.shellOptions[id].name}</b><small>{setup.shellOptions[id].detail}</small></span>
              <code aria-hidden="true">{text.symbols[id]}</code>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="card-actions lb-confirm">
        <button type="button" className="sticker-btn is-primary" onClick={onClose}>{text.pickNo}</button>
        <button type="button" className="sticker-btn" onClick={() => (picked === current ? onClose() : onPick(picked))}>{text.pickYes}</button>
      </div>
    </Dialog>
  )
}
