import type { ConceptId } from '../levels'
import { strings } from '../strings'

/** A tiny picture of the idea, drawn with the same parts as the live view. */
function Picture({ id }: { id: ConceptId }) {
  const text = strings.visual
  if (id === 'terminal')
    return (
      <pre className="concept-terminal" aria-hidden="true">
        {'$ pwd\n/c/Users/you\n$ ls\nDesktop  projects'}
      </pre>
    )
  if (id === 'staging')
    return (
      <p className="concept-flow" aria-hidden="true">
        <span>{text.working}</span>
        <code>git add</code>
        <span>{text.staging}</span>
        <code>git commit</code>
        <span>{text.commits}</span>
      </p>
    )
  // git: one line of saved versions. branch: the same line with a fork.
  const branch = id === 'branch'
  return (
    <svg className="graph concept-graph" viewBox="0 0 220 76" width={220} height={76} aria-hidden="true">
      <path d="M16 20H124" />
      {branch && <path d="M88 20C106 20 106 56 124 56H160" />}
      {[16, 52, 88].map((x) => (
        <circle key={x} cx={x} cy={20} r={7} />
      ))}
      {branch ? (
        <>
          <circle cx={124} cy={56} r={7} />
          <circle className="is-head" cx={160} cy={56} r={7} />
          <text x={124} y={24} dominantBaseline="middle">
            main
          </text>
          <text x={172} y={60} dominantBaseline="middle">
            HEAD
          </text>
        </>
      ) : (
        <>
          <circle className="is-head" cx={124} cy={20} r={7} />
          <text x={16} y={52}>
            v1
          </text>
          <text x={110} y={52}>
            now
          </text>
        </>
      )}
    </svg>
  )
}

/** Opens with the level that first uses an idea: three plain sentences and a picture. */
export function ConceptCard({ id, onClose }: { id: ConceptId; onClose: () => void }) {
  const text = strings.concepts[id]
  return (
    <section className="concept" aria-labelledby="concept-heading">
      <div className="hint-top">
        <h3 id="concept-heading">{text.title}</h3>
        <button type="button" className="text-button" onClick={onClose}>
          {strings.concepts.close}
        </button>
      </div>
      <Picture id={id} />
      {text.body.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </section>
  )
}
