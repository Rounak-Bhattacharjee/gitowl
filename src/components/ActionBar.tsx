import { strings } from '../strings'

type Props = { hintsLeft: number; note: string; onHint: () => void; onCheck: () => void; onReset: () => void }

export function ActionBar({ hintsLeft, note, onHint, onCheck, onReset }: Props) {
  const text = strings.actions
  return (
    <div className="actions">
      <button type="button" className="button secondary" onClick={onHint} disabled={!hintsLeft}>
        {hintsLeft ? text.hint(hintsLeft) : text.noHints}
      </button>
      <p role="status">{note}</p>
      <button type="button" className="text-button" onClick={onReset}>
        {text.reset}
      </button>
      <button type="button" className="button" onClick={onCheck}>
        {text.check}
      </button>
    </div>
  )
}
