import type { Hint } from '../levels'
import { strings } from '../strings'

/** The hints shown so far. The owl appears here only, because it is giving the hint. */
export function HintPanel({ hints, shown }: { hints: readonly Hint[]; shown: number }) {
  if (!shown) return null
  const text = strings.hints
  return (
    <section className="hint" aria-labelledby="hint-heading">
      <img className="hint-owl" src="/logomark.svg" alt={text.owlAlt} />
      <div className="hint-body">
        <h2 id="hint-heading">{text.count(shown)}</h2>
        {hints.slice(0, shown).map((hint, index) => (
          <div key={index} className="hint-item">
            <p>{hint.text}</p>
            {/* Hints 1 and 2 explain in words; only the full answer shows the commands. */}
            {index === 2 && hint.commands && (
              <pre className="hint-commands">{hint.commands.join('\n')}</pre>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
