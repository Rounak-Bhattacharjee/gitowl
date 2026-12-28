import { useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type FocusEvent, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { complete } from '../engine/complete'
import { profiles } from '../engine/profiles'
import { setColumns } from '../engine/table'
import { lineText } from '../engine/shell'
import { explain } from '../engine/suggest'
import { addWord, dropWord, MESSAGE, nextWords } from '../engine/words'
import { cancel, clearScreen, historyDown, historyUp, promptLines, setInput, type Session } from '../engine/session'
import type { Line } from '../engine/types'
import { strings } from '../strings'
import { keepPageStill } from '../hooks/useAppHeight'
import { LineCaret, type LineField } from './LineCaret'
import { Icon } from './Icon'

/**
 * On a phone the command line is as tall as its command: a finger cannot scroll a one-line box sideways, so the start of a
 * long command could not be seen or changed. Past one line the text takes the full width and the buttons go below it.
 */
function fitLine(field: LineField, screen: HTMLElement | null) {
  const prompt = field.parentElement
  if (!prompt) return
  const [top, height] = [screen?.scrollTop ?? 0, screen?.clientHeight ?? 0]
  field.style.blockSize = ''
  prompt.removeAttribute('data-long')
  if (field.scrollHeight > field.clientHeight + 1) {
    prompt.setAttribute('data-long', '')
    field.style.blockSize = `${field.scrollHeight}px`
  }
  // The line grows upwards: the newest output stays just above it.
  if (screen && screen.clientHeight !== height) screen.scrollTop = top + height - screen.clientHeight
}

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
  /** In a level: a "Change" link beside the shell's name in the title strip. */
  onChangeShell?: () => void
  /** Beside the shell's name: the host switch, in the levels that depend on one. */
  extra?: ReactNode
  /** A line under the title strip with something to do about it: the other host's tool was typed. */
  notice?: ReactNode
  /** Phone and tablet: words are tapped to build the line; the keyboard is for free text. */
  phone?: boolean
  /** Setup: each chip is a whole command. */
  whole?: boolean
}

export function Terminal({ session, said, chips, where, tools, hint, focusKey, runLabel, onSession, onEnter, onChangeShell, extra, notice, phone, whole }: Props) {
  const heading = useId()
  const screen = useRef<HTMLDivElement>(null)
  const input = useRef<LineField>(null)
  const caret = useRef<number | null>(null)
  const frame = useRef<HTMLElement>(null)
  const chipButtons = useRef<(HTMLButtonElement | null)[]>([])
  // The toolbox is one Tab stop; this is the chip that holds it.
  const [currentChip, setCurrentChip] = useState(0)
  const chipAt = Math.min(currentChip, Math.max(chips.length - 1, 0))
  const [choices, setChoices] = useState<string[]>([])
  const text = strings.terminal
  // The on-screen keyboard is up: the words become one row of suggestions.
  const [typing, setTyping] = useState(false)
  // The keyboard was opened for a message, so it closes again after Run.
  const forMessage = useRef(false)
  const prompt = promptLines(session, '')
  // Everything printed so far; the last prompt line is the one being typed on, so it sits beside the input.
  const lines = [...session.scrollback, ...prompt]
  const waiting = lines.pop()!
  // A phone's input line keeps only the prompt's symbol, so the typed command has room; the folder moves to the line above.
  const symbol = text.symbols[session.shell.shell]
  const asked = (line: Line) => {
    const last = line[line.length - 1]
    return line.length > 1 && session.history.includes(Array.isArray(last) ? last[1] : last)
  }
  // Where the last command's answer starts and ends, so every screen can point at it.
  const from = lines.map(asked).lastIndexOf(true)
  const to = lines.length - (prompt.length - 1)
  if (phone && lineText(waiting).trim() !== symbol) lines.push([['path', where]])

  // Like a real terminal, stay on the latest line.
  useEffect(() => {
    const element = screen.current
    if (!element) return
    // A marked answer shows from its first line, under the command that asked for it. Tab choices sit at the end.
    const answer = choices.length ? null : element.querySelector('.term-latest')
    element.scrollTop = answer
      ? element.scrollTop + answer.getBoundingClientRect().top - element.getBoundingClientRect().top - parseFloat(getComputedStyle(answer).lineHeight)
      : element.scrollHeight
  }, [session.scrollback, choices, hint])

  // Like a real terminal, tell the commands how many characters fit across a row, so gh can size its tables.
  useEffect(() => {
    const element = screen.current
    const pre = element?.querySelector('pre')
    if (!element || !pre || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const style = getComputedStyle(pre)
      const probe = document.createElement('span')
      probe.textContent = '0'.repeat(50)
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre'
      pre.append(probe)
      const char = probe.getBoundingClientRect().width / 50
      probe.remove()
      const room = pre.clientWidth - parseFloat(style.paddingInlineStart) - parseFloat(style.paddingInlineEnd)
      if (char > 0 && room > 0) setColumns(Math.floor(room / char))
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(element)
    return () => watch.disconnect()
  }, [])

  // Ready to type, like a real terminal window. Not on touch screens, where focus would pop up the keyboard over the story.
  useEffect(() => {
    if (focusKey !== undefined && window.matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true })
  }, [focusKey])

  // Before the caret is placed and drawn, so both see the line at its real size.
  useLayoutEffect(() => {
    if (phone && input.current) fitLine(input.current, screen.current)
  }, [phone, session.input, typing])

  // The screen turns, or the fonts arrive.
  useEffect(() => {
    const prompt = input.current?.parentElement
    if (!phone || !prompt || typeof ResizeObserver === 'undefined') return
    let width = prompt.clientWidth
    const watch = new ResizeObserver(() => {
      if (prompt.clientWidth === width || !input.current) return
      width = prompt.clientWidth
      fitLine(input.current, screen.current)
    })
    watch.observe(prompt)
    return () => watch.disconnect()
  }, [phone])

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
    // An empty Run in setup would pull blank prompts into the marked answer.
    if (whole && !session.input.trim()) return
    setChoices([])
    onEnter()
    if (forMessage.current) {
      forMessage.current = false
      input.current?.blur()
    }
  }

  // The command on the line, explained in a few words. Gone once it runs.
  const gloss = explain(session.input)
  const words = !phone ? [] : whole ? chips.map((word) => ({ text: word, type: false })) : nextWords(session.shell, session.input, [...chips, 'clear'])

  const tap = (word: (typeof words)[number]) => {
    const next = whole ? { line: word.text, caret: word.text.length } : addWord(session.input, word)
    // A hardware keyboard user stays among the words when the tapped one goes away.
    const onWord = !!document.activeElement?.classList.contains('word')
    type(setInput(session, next.line), next.caret)
    if (onWord && !word.type)
      requestAnimationFrame(() => {
        if (!frame.current?.contains(document.activeElement)) frame.current?.querySelector<HTMLElement>('.word')?.focus()
      })
    if (!word.type) return
    forMessage.current = true
    input.current?.focus()
    // The field may already hold focus, so the caret is placed here too. Only if it is elsewhere: see keepPageStill.
    requestAnimationFrame(() => {
      if (input.current?.selectionStart !== next.caret) input.current?.setSelectionRange(next.caret, next.caret)
    })
  }

  // Pressing these keeps the keyboard as it is.
  const keep = (event: { preventDefault: () => void }) => event.preventDefault()

  /** A past command can be tapped to put it back on the line, in place of the arrow keys. */
  const row = (line: Line) => {
    const last = line[line.length - 1]
    const command = Array.isArray(last) ? last[1] : last
    if (!phone || line.length < 2 || !session.history.includes(command)) return <Row line={line} />
    return (
      <>
        <Row line={line.slice(0, -1)} />
        <button type="button" className="again" aria-label={strings.phone.again(command)} onPointerDown={keep} onClick={() => type(setInput(session, command))}>
          {command}
        </button>
      </>
    )
  }

  const print = (start: number, end: number) =>
    lines.slice(start, end).map((line, at) => (
      <span key={start + at}>
        {row(line)}
        {start + at < lines.length - 1 && '\n'}
      </span>
    ))

  const finish = (at: number) => {
    const result = complete(session.shell, session.input, at)
    if (result.choices.length) setChoices(result.choices)
    else type(setInput(session, result.input), result.cursor)
  }

  const onKeyDown = (event: KeyboardEvent<LineField>) => {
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

  const field = {
    className: 'term-input',
    'aria-label': text.inputLabel,
    value: session.input,
    onChange: (event: ChangeEvent<LineField>) => {
      // Some phone keyboards send Enter as a new line, not as a key. A command is one line, so both mean Run.
      if ((event.nativeEvent as InputEvent).inputType === 'insertLineBreak') return submit()
      type(setInput(session, event.target.value.replace(/[\r\n]+/g, '')), event.target.selectionStart ?? undefined)
    },
    onKeyDown,
    onFocus: (event: FocusEvent<LineField>) => {
      const touch = !!window.matchMedia?.('(pointer: coarse)').matches
      if (touch) keepPageStill(event.currentTarget)
      setTyping(touch)
    },
    onBlur: () => setTyping(false),
    autoCapitalize: 'off',
    autoComplete: 'off',
    autoCorrect: 'off',
    spellCheck: false,
    enterKeyHint: 'send',
    // A long prompt leaves no room for it on a phone, where the words say what to do.
    placeholder: phone ? undefined : text.placeholder,
  } as const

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
        {onChangeShell && (
          <button type="button" className="term-change" aria-label={text.changeShell} onPointerDown={phone ? (event) => event.preventDefault() : undefined} onClick={onChangeShell}>
            {strings.starter.change}
          </button>
        )}
        {extra}
        <span className="term-path">{where}</span>
        {tools}
      </div>
      {notice}
      <div
        ref={screen}
        className="term-screen"
        // Clicking anywhere in the terminal types into it, unless the player is selecting text to copy.
        onClick={() => {
          if (!phone && !window.getSelection()?.toString()) input.current?.focus()
        }}
      >
        <pre aria-label={text.outputLabel}>
          {from >= 0 && from + 1 < to ? (
            <>
              {print(0, from + 1)}
              <span className="term-latest">{print(from + 1, to)}</span>
              {print(to, lines.length)}
            </>
          ) : print(0, lines.length)}
          {choices.length > 0 && <span className="term-choices">{'\n' + choices.join('  ')}</span>}
        </pre>
      </div>
      {hint}
      {gloss && (
        <p className="gloss">
          <b>{gloss.name}</b> {gloss.does}
        </p>
      )}
      <div className={typing ? 'prompt has-caret' : 'prompt'} onClick={(event) => event.target === event.currentTarget && input.current?.focus()}>
        <b aria-hidden="true">
          {phone ? symbol : <Row line={waiting} />}
        </b>
        {phone ? <textarea ref={input as RefObject<HTMLTextAreaElement | null>} rows={1} {...field} /> : <input ref={input as RefObject<HTMLInputElement | null>} {...field} />}
        {typing && <LineCaret field={input} />}
        {phone && session.input && (
          <button type="button" className="line-del" aria-label={typing ? strings.phone.clearLine : strings.phone.del} onPointerDown={keep} onClick={() => type(setInput(session, typing || whole ? '' : dropWord(session.input)))}>
            <Icon name="x" />
          </button>
        )}
        {phone && (
          <button type="button" className="keys-switch" aria-label={typing ? strings.phone.words : strings.phone.keyboard} aria-pressed={typing} onPointerDown={keep} onClick={() => (typing ? input.current?.blur() : input.current?.focus())}>
            <Icon name="keyboard" />
          </button>
        )}
        <button className={phone && !session.input ? 'term-run is-idle' : 'term-run'} type="button" onPointerDown={phone ? keep : undefined} onClick={(event) => (event.stopPropagation(), submit(), !phone && input.current?.focus())}>
          {runLabel ?? strings.starter.run}
        </button>
      </div>
      {!phone && !hint && chips.length > 0 && (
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
      {phone && (
        <div className={typing ? 'words is-typing' : 'words'}>
          <div className="word-list" role="group" aria-label={strings.phone.wordsLabel}>
            {words.map((word) => {
              const address = word.text.includes('://') ? text.addressChip(new URL(word.text).host) : undefined
              return (
                <button type="button" className="word" key={word.text} aria-label={address && `${address}: ${word.text}`} onPointerDown={keep} onClick={() => tap(word)}>
                  {word.text === MESSAGE ? strings.phone.message : (address ?? word.text)}
                </button>
              )
            })}
          </div>
        </div>
      )}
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
