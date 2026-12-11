import { useEffect, useRef, type Ref } from 'react'
import type { PillRow } from '../stage'
import { strings } from '../strings'
import { Icon } from './Icon'
import { PixelIcon } from './PixelIcon'

type HeadProps = {
  id: number
  title: string
  chapter: string
  /** One per goal, in the same order as `texts`. */
  pills: readonly PillRow[]
  texts: readonly string[]
  /** Nothing has been run yet, so the current goal says how. */
  fresh: boolean
  hintsShown: number
  hintOpen: boolean
  onNote: () => void
  onHint: () => void
  onReset: () => void
  onPicture: () => void
  pictureLabel: string
  pictureButton: Ref<HTMLButtonElement>
}

/** Phone and tablet: the top of the level card, built like a setup step. What this is, then the goals one at a time. */
export function PhoneLevelHead({ id, title, chapter, pills, texts, fresh, hintsShown, hintOpen, onNote, onHint, onReset, onPicture, pictureLabel, pictureButton }: HeadProps) {
  const text = strings.phone
  const goals = pills.map((pill, at) => ({ ...pill, text: texts[at] }))
  const tasks = goals.filter((goal) => !goal.keep)
  const done = tasks.filter((goal) => goal.met).length
  const current = tasks.find((goal) => !goal.met)
  const broken = goals.find((goal) => goal.keep && !goal.met)
  const links = (
    <div className="goal-links">
      <button type="button" className="goal-link" aria-expanded={hintOpen} onClick={onHint}>
        {strings.bar.hint} {strings.bar.used(hintsShown)}
      </button>
      <button ref={pictureButton} type="button" className="goal-link goal-picture" aria-label={pictureLabel} onClick={onPicture}>
        {strings.peek.label}
      </button>
    </div>
  )
  return (
    <>
      <div className="setup-head level-head">
        <span className="pic-box" aria-hidden="true" style={{ background: `var(--art-${id})`, color: `var(--art-${id}-ink)` }}>
          <PixelIcon level={id} />
        </span>
        <div>
          <h2>{title}</h2>
          <p>{chapter}</p>
        </div>
        <button type="button" className="setup-count goal-count" aria-haspopup="dialog" aria-label={text.openNote(done, tasks.length)} onClick={onNote}>
          <span className="how-pips" aria-hidden="true">
            {tasks.map((task, at) => (
              <i key={task.label} className={at < done ? 'is-on' : undefined} />
            ))}
          </span>
          {text.goals(done, tasks.length)}
        </button>
      </div>
      <div className="setup-task is-steps level-task">
        <ol className="auth-steps setup-list">
          {tasks.map((task, at) => (
            <li key={task.label} aria-current={task === current ? 'step' : undefined} data-complete={task.met || undefined}>
              <span className="auth-mark" aria-hidden="true">{task.met ? <Icon name="tick" /> : at + 1}</span>
              <b>{task.text}</b>
              {task.met && <span className="sr-only">, {text.met}</span>}
              {task === current && fresh && <span className="setup-cue">{text.cue}</span>}
              {task === current && links}
            </li>
          ))}
        </ol>
        {!current && links}
        {broken && (
          <p className="goal-broken">
            {text.broken(broken.text)}
            <button type="button" className="goal-link" onClick={onReset}>
              {strings.terminal.reset}
            </button>
          </p>
        )}
        <p className="sr-only" role="status">{current ? current.text : text.allMet}</p>
      </div>
    </>
  )
}

/** The one button, once it moves you on: the same place setup puts its own. */
export function PhoneLevelFoot({ ready, cleared, onCheck, onContinue }: { ready: boolean; cleared: boolean; onCheck: () => void; onContinue: () => void }) {
  const next = useRef<HTMLButtonElement>(null)
  // Keyboard players land on the way forward.
  useEffect(() => {
    if (cleared) next.current?.focus()
  }, [cleared])
  if (!ready && !cleared) return null
  return (
    <div className="setup-foot level-foot">
      {cleared && <p role="status">{strings.bar.correct}</p>}
      {cleared ? (
        <button key="next" ref={next} type="button" className="button correct" onClick={onContinue}>
          {strings.bar.next}
        </button>
      ) : (
        <button key="check" type="button" className="button primary" onClick={onCheck}>
          {strings.bar.check}
        </button>
      )}
    </div>
  )
}
