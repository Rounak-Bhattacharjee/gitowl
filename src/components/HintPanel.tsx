import type { Hint } from '../levels'
import { strings } from '../strings'

/**
 * The hints shown so far, at the top of the picture. The owl appears here only, because it is giving the hint.
 * `nudge` replaces hint 1's text with words about where the player stands right now.
 */
export function HintPanel({ hints, shown, nudge, onClose }: { hints: readonly Hint[]; shown: number; nudge?: string; onClose: () => void }) {
  if (!shown) return null
  const text = strings.hints
  return (
    <section className="hint" aria-labelledby="hint-heading" aria-live="polite">
      <img className="hint-owl" src="/logomark.svg" alt={text.owlAlt} />
      <div className="hint-body">
        <div className="hint-top">
          <h3 id="hint-heading">{text.count(shown)}</h3>
          <button type="button" className="text-button" onClick={onClose}>
            {text.close}
          </button>
        </div>
        {/* Newest hint first: it is the one the player just asked for. */}
        {hints
          .slice(0, shown)
          .map((hint, index) => ({ hint, index }))
          .reverse()
          .map(({ hint, index }) => (
            <div key={index} className={index === shown - 1 ? 'hint-item is-latest' : 'hint-item'}>
              <p>{index === 0 && nudge ? nudge : hint.text}</p>
              {/* Hints 1 and 2 explain in words; only the full answer shows the commands. */}
              {index === 2 && hint.commands && <pre className="hint-commands">{hint.commands.join('\n')}</pre>}
            </div>
          ))}
      </div>
    </section>
  )
}
