import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { complete } from '../engine/complete'
import { profiles } from '../engine/profiles'
import { cancel, clearScreen, historyDown, historyUp, promptLines, setInput, type Session } from '../engine/session'
import type { Line } from '../engine/types'
import { strings } from '../strings'

export function Row({ line }: { line: Line }) {
  return line.map((segment, index) =>
    typeof segment === 'string' ? (
      segment
    ) : (
      <span key={index} className={`tone-${segment[0]}`}>
        {segment[1]}
      </span>
    ),
  )
}

type Props = {
  session: Session
  /** What the last command printed, announced to screen readers. */
  said: string
  chips: readonly string[]
  /** The folder as the player reads it, for the title strip. */
  where: string
  /** Full screen and reset buttons. */
  tools?: ReactNode
  runLabel?: string
  /** The open hint, shown in place of the shortcuts. */
  hint?: ReactNode
  /** Changes whenever the terminal should take focus back, such as after a hint or a reset. */
  focusKey?: number
  onSession: (session: Session) => void
  onEnter: () => void
}

export function Terminal({ session, said, chips, where, tools, hint, focusKey, runLabel, onSession, onEnter }: Props) {
  const heading = useId()
  const screen = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  const frame = useRef<HTMLElement>(null)
  const chipButtons = useRef<(HTMLButtonElement | null)[]>([])
  // The toolbox is one Tab stop; this is the chip that holds it.
  const [currentChip, setCurrentChip] = useState(0)
  const chipAt = Math.min(currentChip, Math.max(chips.length - 1, 0))
  const [choices, setChoices] = useState<string[]>([])
  const text = strings.terminal
  const prompt = promptLines(session, '')
  // Everything printed so far; the last prompt line is the one being typed on, so it sits beside the input.
  const lines = [...session.scrollback, ...prompt]
  const waiting = lines.pop()!

  // Like a real terminal, stay on the latest line.
  useEffect(() => {
    const element = screen.current
    if (element) element.scrollTop = element.scrollHeight
  }, [session.scrollback, choices, hint])

  // Ready to type, like a real terminal window. Not on touch screens, where focus would pop up the keyboard over the story.
  useEffect(() => {
    if (focusKey !== undefined && window.matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true })
  }, [focusKey])

  // Put the caret where Tab completion or a chip left it.
  useEffect(() => {
    if (caret.current === null || !input.current) return
    input.current.setSelectionRange(caret.current, caret.current)
    caret.current = null
  })

  const type = (next: Session, at?: number) => {
    caret.current = at ?? next.input.length
    setChoices([])
    onSession(next)
  }

  const submit = () => {
    setChoices([])
    onEnter()
  }

  const finish = (at: number) => {
    const result = complete(session.shell, session.input, at)
    if (result.choices.length) setChoices(result.choices)
    else type(setInput(session, result.input), result.cursor)
  }

  const keys = [
    { label: strings.keys.tab, run: () => finish(input.current?.selectionStart ?? session.input.length) },
    { label: '↑', name: strings.keys.up, run: () => type(historyUp(session)) },
    { label: '↓', name: strings.keys.down, run: () => type(historyDown(session)) },
    { label: strings.keys.stop, run: () => type(cancel(session)) },
    { label: strings.keys.clear, run: () => onSession(clearScreen(session)) },
  ]

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const field = event.currentTarget
    const ctrl = event.ctrlKey || event.metaKey
    if (event.key === 'Enter') {
      event.preventDefault()
      submit()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      type(historyUp(session))
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      type(historyDown(session))
    } else if (event.key === 'Tab' && !event.shiftKey && !ctrl && !event.altKey && session.input.trim()) {
      // Tab completes; on an empty line it moves focus as usual, so keyboard players are never trapped.
      event.preventDefault()
      finish(field.selectionStart ?? session.input.length)
    } else if (event.key === 'Tab' && !event.shiftKey && !ctrl && !event.altKey && !hint && chips.length) {
      // On an empty line Tab steps into the command toolbox below.
      event.preventDefault()
      chipButtons.current[chipAt]?.focus()
    } else if (ctrl && event.key.toLowerCase() === 'l') {
      event.preventDefault()
      onSession(clearScreen(session))
    } else if (ctrl && event.key.toLowerCase() === 'c' && field.selectionStart === field.selectionEnd) {
      // With text selected, Ctrl+C copies as usual.
      event.preventDefault()
      type(cancel(session))
    }
  }

  const insert = (command: string) => {
    // An address goes after what is already typed; a command replaces the line.
    const typed = session.input.trimEnd()
    const line = command.includes('://') && typed ? `${typed} ${command}` : command
    // Chips with empty quotes put the caret between them, ready for the message.
    const quotes = line.indexOf('""')
    const at = quotes >= 0 ? quotes + 1 : line.length
    type(setInput(session, line), at)
    input.current?.focus()
  }

  const moveChip = (to: number) => {
    const next = (to + chips.length) % chips.length
    setCurrentChip(next)
    chipButtons.current[next]?.focus()
  }

  // Arrow keys move inside the toolbox; Tab leaves the terminal forwards, so focus never loops back to the line.
  const onChipKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      moveChip(index + (event.key === 'ArrowRight' ? 1 : -1))
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      moveChip(event.key === 'Home' ? 0 : chips.length - 1)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      input.current?.focus()
    } else if (event.key === 'Tab' && !event.shiftKey) {
      const after = nextFocusable(frame.current)
      if (after) {
        event.preventDefault()
        after.focus()
      }
    }
  }

  return (
    <section ref={frame} className="term" aria-labelledby={heading}>
      <h2 id={heading} className="sr-only">
        {text.heading}
      </h2>
      <div className="term-bar">
        <b>{profiles[session.shell.shell].label}</b>
        <span className="term-path">{where}</span>
        {tools}
      </div>
      <div
        ref={screen}
        className="term-screen"
        // Clicking anywhere in the terminal types into it, unless the player is selecting text to copy.
        onClick={() => {
          if (!window.getSelection()?.toString()) input.current?.focus()
        }}
      >
        <pre aria-label={text.outputLabel}>
          {lines.map((line, row) => (
            <span key={row}>
              <Row line={line} />
              {row < lines.length - 1 && '\n'}
            </span>
          ))}
          {choices.length > 0 && <span className="term-choices">{'\n' + choices.join('  ')}</span>}
        </pre>
      </div>
      {hint}
      <div className="prompt" onClick={() => input.current?.focus()}>
        <b aria-hidden="true">
          <Row line={waiting} />
        </b>
        <input
          ref={input}
          className="term-input"
          aria-label={text.inputLabel}
          value={session.input}
          onChange={(event) => type(setInput(session, event.target.value), event.target.selectionStart ?? undefined)}
          onKeyDown={onKeyDown}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          placeholder={text.placeholder}
        />
        {runLabel ? (
          <button className="term-run" type="button" onClick={submit}>
            {runLabel}
          </button>
        ) : <kbd aria-hidden="true">{text.enter}</kbd>}
      </div>
      {!hint && chips.length > 0 && (
        <div className="chips" role="toolbar" aria-label={text.chipsLabel}>
          <span aria-hidden="true">{text.try}</span>
          {/* One row that scrolls sideways, so the terminal keeps its height however many commands a level has. */}
          <div className="chip-row">
          {chips.map((command, index) => {
            // A repository address is shown by its host: in full it took a row of its own. Clicking still types all of it.
            const host = command.includes('://') ? new URL(command).host : undefined
            const [name, ...rest] = (host ? text.addressChip(host) : command.trim()).split(' ')
            return (
              <button
                type="button"
                className="chip hit"
                key={command}
                title={host ? command : undefined}
                aria-label={host ? `${text.addressChip(host)}: ${command}` : undefined}
                ref={(element) => {
                  chipButtons.current[index] = element
                }}
                tabIndex={index === chipAt ? 0 : -1}
                onClick={() => {
                  setCurrentChip(index)
                  insert(command)
                }}
                onKeyDown={(event) => onChipKey(event, index)}
              >
                {name}
                {rest.length > 0 && <span className="chip-arg"> {rest.join(' ')}</span>}
              </button>
            )
          })}
          </div>
          {/* Tab only steps in here from an empty line; with text typed it completes. Hidden, not removed, so nothing shifts. */}
          <kbd className={session.input.trim() ? 'chips-keys is-off' : 'chips-keys'} aria-hidden="true">
            {text.chipsKeys}
          </kbd>
        </div>
      )}
      <div className="term-keys" role="group" aria-label={strings.keys.label}>
        {keys.map((key) => (
          // Keeping focus on the line keeps the keyboard up.
          <button type="button" key={key.label} aria-label={key.name} onPointerDown={(event) => event.preventDefault()} onClick={key.run}>
            {key.label}
          </button>
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {choices.length ? text.choices(choices) : said}
      </p>
    </section>
  )
}

/** The first thing after the terminal that Tab would reach. */
function nextFocusable(frame: HTMLElement | null): HTMLElement | undefined {
  if (!frame) return undefined
  const all = document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]')
  return [...all].find(
    (element) =>
      element.tabIndex >= 0 &&
      !element.hasAttribute('disabled') &&
      !frame.contains(element) &&
      element.getClientRects().length > 0 &&
      frame.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
  )
}
