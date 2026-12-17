import { useEffect, useRef, useState } from 'react'
import { accept, conflictsIn, parse, type Choice, type Conflict } from '../conflicts'
import { strings } from '../strings'
import { Dialog } from './Dialog'

type Props = { name: string; content: string; onSave: (content: string) => void; onClose: () => void }

/** Git writes a commit id in full; the player reads seven characters of it. */
const shown = (label: string) => (/^[0-9a-f]{40}$/.test(label) ? label.slice(0, 7) : label)

const CHOICES: readonly { choice: Choice; label: string }[] = [
  { choice: 'current', label: strings.editor.acceptCurrent },
  { choice: 'incoming', label: strings.editor.acceptIncoming },
  { choice: 'both', label: strings.editor.acceptBoth },
]

function Side({ kind, title, note, label, text }: { kind: 'current' | 'incoming'; title: string; note?: string; label: string; text: string }) {
  return (
    <div className={`editor-side is-${kind}`}>
      <p className="editor-side-head">
        <b>{title}</b>
        {(note || label) && <span>{[note, label && shown(label)].filter(Boolean).join(' · ')}</span>}
      </p>
      <pre>{text || strings.editor.empty}</pre>
    </div>
  )
}

function Choices({ conflict, at, of, onChoose }: { conflict: Conflict; at: number; of: number; onChoose: (choice: Choice) => void }) {
  const words = strings.editor
  return (
    <section className="editor-conflict" aria-label={words.conflict(at + 1, of)}>
      {of > 1 && <h3>{words.conflict(at + 1, of)}</h3>}
      <Side kind="current" title={words.current} note={words.currentNote} label={conflict.oursLabel} text={conflict.ours} />
      <Side kind="incoming" title={words.incoming} label={conflict.theirsLabel} text={conflict.theirs} />
      <div className="editor-choices">
        {CHOICES.map(({ choice, label }) => (
          <button key={choice} type="button" className="sticker-btn" onClick={() => onChoose(choice)}>
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}

/**
 * The editor `code <file>` opens. Each conflict git left in the file is a choice (Accept Current, Incoming or Both);
 * "Edit by hand" shows the whole text. Saving writes the file and prints nothing, as saving in an editor does.
 */
export function EditorSheet({ name, content, onSave, onClose }: Props) {
  const words = strings.editor
  const [text, setText] = useState(content)
  const [byHand, setByHand] = useState(false)
  // A choice removes the buttons that were pressed; focus goes on to the next choice, or to the text.
  const [chose, setChose] = useState(0)
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (chose) body.current?.querySelector<HTMLElement>('.editor-conflict button, textarea')?.focus()
  }, [chose])
  const segments = parse(text)
  const count = conflictsIn(segments)
  const dirty = text !== content
  // With no conflicts there is nothing to choose, so the text itself is the sheet.
  const typing = byHand || count === 0
  let seen = -1
  return (
    <Dialog label={words.label(name)} closeLabel={dirty ? words.closeUnsaved : words.close} onClose={onClose} className="card editor-sheet">
      <div className="editor-head">
        <h2>{name}</h2>
        <p role="status">{count === 0 ? words.none : words.some(count)}</p>
      </div>
      <div ref={body} className="editor-body">
      {typing ? (
        <textarea
          className="editor-text"
          aria-label={words.text(name)}
          value={text}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          data-autofocus={count === 0 ? '' : undefined}
          onChange={(event) => setText(event.target.value)}
        />
      ) : (
        <div className="editor-doc">
          {segments.map((segment, index) =>
            segment.kind === 'text' ? (
              <pre key={index} className="editor-plain">{segment.text}</pre>
            ) : (
              <Choices key={index} conflict={segment} at={++seen} of={count} onChoose={((at) => (choice: Choice) => (setText(accept(text, at, choice)), setChose((turn) => turn + 1)))(seen)} />
            ),
          )}
        </div>
      )}
      </div>
      <div className="editor-foot">
        <button type="button" className="sticker-btn is-primary" onClick={() => onSave(text)}>
          {words.save}
        </button>
        {count > 0 && (
          <button type="button" className="sticker-btn" aria-pressed={byHand} onClick={() => setByHand(!byHand)}>
            {byHand ? words.choices : words.byHand}
          </button>
        )}
      </div>
    </Dialog>
  )
}
