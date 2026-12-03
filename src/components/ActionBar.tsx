import { strings } from '../strings'

export function ActionBar({ note, onPress }: { note: string; onPress: (name: string) => void }) {
  const text = strings.actions
  return (
    <div className="actions">
      <button type="button" className="button secondary" onClick={() => onPress(text.hintName)}>
        {text.hint(3)}
      </button>
      <p role="status">{note}</p>
      <button type="button" className="button" onClick={() => onPress(text.check)}>
        {text.check}
      </button>
    </div>
  )
}
