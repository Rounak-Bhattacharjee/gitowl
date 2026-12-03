import { useEffect, useRef } from 'react'
import { chips, transcript } from '../l6'
import { strings } from '../strings'

export function Terminal({ onChip }: { onChip: (command: string) => void }) {
  const output = useRef<HTMLPreElement>(null)
  const text = strings.terminal

  // Like a real terminal, start at the latest line.
  useEffect(() => {
    const element = output.current
    if (element) element.scrollTop = element.scrollHeight
  }, [])

  return (
    <>
      <section className="term" aria-labelledby="term-heading">
        <h2 id="term-heading" className="sr-only">
          {text.heading}
        </h2>
        <p className="term-bar">{text.shell}</p>
        <pre ref={output} tabIndex={0} role="region" aria-label={text.outputLabel}>
          {transcript.map((line, row) => (
            <span key={row}>
              {line.map((segment, index) =>
                typeof segment === 'string' ? (
                  segment
                ) : (
                  <span key={index} className={`tone-${segment[0]}`}>
                    {segment[1]}
                  </span>
                ),
              )}
              {row < transcript.length - 1 ? '\n' : <span className="cursor" aria-hidden="true" />}
            </span>
          ))}
        </pre>
      </section>
      <div className="chips" role="group" aria-label={text.chipsLabel}>
        {chips.map((command) => (
          <button type="button" className="chip" key={command} onClick={() => onChip(command)}>
            {command}
          </button>
        ))}
      </div>
    </>
  )
}
