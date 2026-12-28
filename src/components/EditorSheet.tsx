import { useId, useRef, useState } from 'react'
import { conflictsIn, parse, settle, type Choice, type Conflict } from '../conflicts'
import { strings } from '../strings'
import { Dialog } from './Dialog'

type Props = { name: string; content: string; onSave: (content: string) => void; onClose: () => void }

const CHOICES: readonly { choice: Choice; label: string; note?: string }[] = [
  { choice: 'current', label: strings.editor.acceptCurrent, note: strings.editor.yours },
  { choice: 'incoming', label: strings.editor.acceptIncoming, note: strings.editor.theirs },
  { choice: 'both', label: strings.editor.acceptBoth },
]

/** One conflict, in its place in the file: the same rows as "Which terminal?", one for each side and one for both. */
function Picks({ conflict, at, of, picked, onPick }: { conflict: Conflict; at: number; of: number; picked: Choice | undefined; onPick: (choice: Choice) => void }) {
  const words = strings.editor
  const group = useId()
  const sides = { current: conflict.ours, incoming: conflict.theirs }
  return (
    <div role="radiogroup" aria-label={of > 1 ? words.conflict(at + 1, of) : words.choose}>
      {of > 1 && <p className="editor-count" aria-hidden="true">{words.conflict(at + 1, of)}</p>}
      <div className="setup-list">
        {CHOICES.map(({ choice, label, note }) => (
          <label key={choice} className={`shell-option editor-pick is-${choice}`}>
            <input type="radio" name={group} value={choice} checked={picked === choice} onChange={() => onPick(choice)} />
            <span>
              <b>{label}{note && ` (${note})`}</b>
              {choice !== 'both' && <code>{sides[choice].trimEnd() || words.empty}</code>}
            </span>
          </label>
        ))}
      </div>
    </div>
  )
}

/**
 * The editor `code <file>` opens. Each conflict git left in the file is a pick (Accept Current, Incoming or Both) that can
 * change until Save; "Edit by hand" shows the whole text, starting from the picks. Saving writes the file and prints
 * nothing, as saving in an editor does.
 */
export function EditorSheet({ name, content, onSave, onClose }: Props) {
  const words = strings.editor
  const segments = parse(content)
  const count = conflictsIn(segments)
  const [picks, setPicks] = useState<readonly (Choice | undefined)[]>(() => Array.from({ length: count }))
  // The text typed by hand. With no conflicts there is nothing to pick, so the text itself is the sheet.
  const [typed, setTyped] = useState<string | undefined>(count === 0 ? content : undefined)
  const body = useRef<HTMLDivElement>(null)
  const byHand = typed !== undefined
  const text = typed ?? settle(content, picks)
  const left = picks.filter((pick) => pick === undefined).length
  const waiting = !byHand && left > 0
  const status = () => {
    if (count === 0) return words.none(name)
    if (byHand) return conflictsIn(parse(text)) ? words.markers : words.typing(name)
    return left ? words.some(left, name) : words.ready(name)
  }
  const save = () => {
    // Nothing to save yet: go to the first conflict without a pick.
    if (waiting) body.current?.querySelectorAll('[role="radiogroup"]')[picks.indexOf(undefined)]?.querySelector('input')?.focus()
    else onSave(text)
  }
  let seen = -1
  return (
    <Dialog label={words.label(name)} closeLabel={text === content ? words.close : words.closeUnsaved} onClose={onClose} className="card editor-sheet">
      <h2>{byHand ? words.edit : words.choose}</h2>
      <p role="status">{status()}</p>
      <div ref={body} className="editor-body">
        {byHand ? (
          <textarea
            className="editor-text"
            aria-label={words.text(name)}
            value={text}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            data-autofocus={count === 0 ? '' : undefined}
            onChange={(event) => setTyped(event.target.value)}
          />
        ) : (
          <div className="editor-file">
            {segments.map((segment, index) => {
              if (segment.kind === 'text') return <pre key={index}>{segment.text.replace(/\r?\n$/, '')}</pre>
              const at = ++seen
              return <Picks key={index} conflict={segment} at={at} of={count} picked={picks[at]} onPick={(choice) => setPicks(picks.map((pick, which) => (which === at ? choice : pick)))} />
            })}
          </div>
        )}
      </div>
      <div className="editor-foot">
        <button type="button" className="sticker-btn is-primary" aria-disabled={waiting || undefined} onClick={save}>
          {words.save}
        </button>
        {count > 0 && (
          <button type="button" className="text-link" onClick={() => setTyped(byHand ? undefined : text)}>
            {byHand ? words.choices : words.byHand}
          </button>
        )}
      </div>
    </Dialog>
  )
}
