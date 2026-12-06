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
  const [choices, setChoices] = useState<string[]>([])
  const text = strings.terminal
  const prompt = promptLines(session, '')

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
      const result = complete(session.shell, session.input, field.selectionStart ?? session.input.length)
      if (result.choices.length) setChoices(result.choices)
      else type(setInput(session, result.input), result.cursor)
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
    // Chips with empty quotes put the caret between them, ready for the message.
    const quotes = command.indexOf('""')
    const at = quotes >= 0 ? quotes + 1 : command.length
    type(setInput(session, command), at)
    input.current?.focus()
  }

  return (
    <section className="term" aria-labelledby={heading}>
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
          {[...session.scrollback, ...prompt].map((line, row, all) => (
            <span key={row}>
              <Row line={line} />
              {row < all.length - 1 && '\n'}
            </span>
          ))}
          {choices.length > 0 && <span className="term-choices">{'\n' + choices.join('  ')}</span>}
        </pre>
      </div>
      {hint || (chips.length > 0 && (
        <div className="chips" role="group" aria-label={text.chipsLabel}>
          <span aria-hidden="true">{text.try}</span>
          {chips.map((command) => (
            <button type="button" className="chip hit" key={command} onClick={() => insert(command)}>
              {command.trim()}
            </button>
          ))}
        </div>
      ))}
      <div className="prompt">
        <b aria-hidden="true">{text.symbols[session.shell.shell]}</b>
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
      <p className="sr-only" aria-live="polite">
        {choices.length ? text.choices(choices) : said}
      </p>
    </section>
  )
}
