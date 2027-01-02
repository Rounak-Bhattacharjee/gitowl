import { useEffect, useRef } from 'react'
import { useFootGrow } from '../hooks/useFootGrow'
import { useTickPop } from '../hooks/useTickPop'
import type { Level } from '../levels'
import { splitGoals, type Stage } from '../stage'
import { strings } from '../strings'
import { Icon } from './Icon'
import { Pips } from './GoalStrip'
import { CheckPop } from './CheckPop'
import { HintCoin } from './HintCoin'

type HeadProps = {
  level: Level
  title: string
  stage: Stage
  /** Opens the sheet with Mia's note and the lesson. */
  onNote: () => void
}

/** Phone and tablet: the top of the level card, built like a setup step. What this is, what Mia asks, what counts as done. */
export function PhoneLevelHead({ level, title, stage, onNote }: HeadProps) {
  const text = strings.phone
  const { tasks, keeps } = splitGoals(stage)
  // One goal at a time: the next open one, with the keep rules beside it.
  const current = tasks.find((goal) => !goal.met)
  const mark = useTickPop(!current)
  const done = tasks.filter((goal) => goal.met).length
  return (
    <>
      <div className="setup-head level-head">
        <div>
          <h2>{title}</h2>
          <p>{strings.header.chapters[level.chapter]}</p>
        </div>
        <button type="button" className="mission-open" aria-haspopup="dialog" aria-label={text.mission(done, tasks.length)} onClick={onNote}>
          {text.missionShort(done, tasks.length)}
          <Pips done={done} total={tasks.length} />
        </button>
      </div>
      <div className="level-task">
        <ul className="level-goals">
          <li className={current ? undefined : 'is-met'}>
            <span ref={mark} className="goal-box" aria-hidden="true">{!current && <Icon name="tick" />}</span>
            <span>{current ? current.text : text.allMet}</span>
          </li>
          {keeps.map((goal) => (
            <li key={goal.text} className={goal.met ? 'is-keep' : 'is-broken'}>
              <span className="goal-box" aria-hidden="true">
                <Icon name={goal.met ? 'lock' : 'bang'} />
              </span>
              <span>{goal.text}</span>
              <span className="sr-only">, {goal.met ? text.kept : text.broken}</span>
            </li>
          ))}
        </ul>
        <p className="sr-only" role="status">{tasks.find((goal) => !goal.met)?.text ?? text.allMet}</p>
      </div>
    </>
  )
}

type FootProps = {
  ready: boolean
  checked?: 'clear' | 'open'
  /** The first goal still open, in full. */
  openGoal?: string
  /** A goal that has to stay true no longer is. */
  broken: boolean
  hintsShown: number
  hintOpen: boolean
  onHint: () => void
  onCheck: () => void
  onKeepGoing: () => void
  onReset: () => void
  onContinue: () => void
  /** Goes on to the next level, or to the Logbook after the last. */
  onNext: () => void
  /** The clear card was opened and closed again: the way forward is the main button. */
  after: boolean
  last: boolean
}

/** Hint and Check it, always there. A wrong try says what is still open; a right one leads on. */
export function PhoneLevelFoot({ ready, checked, openGoal, broken, hintsShown, hintOpen, onHint, onCheck, onKeepGoing, onReset, onContinue, onNext, after, last }: FootProps) {
  const text = strings.bar
  const next = useRef<HTMLButtonElement>(null)
  const { foot, mark } = useFootGrow(checked === 'open')
  // Keyboard players land on the way forward. No scrolling to it: the bar may still be growing.
  useEffect(() => {
    if (checked) next.current?.focus({ preventScroll: true })
  }, [checked, after])

  if (checked === 'clear')
    return (
      <div className="setup-foot level-foot is-correct">
        <p role="status">
          <b>{text.correct}</b> {text.correctBody}
        </p>
        {after && (
          <button key="stars" type="button" className="button quiet" onClick={onContinue}>
            {text.next}
          </button>
        )}
        <button key="next" ref={next} type="button" className="button correct" onClick={after ? onNext : onContinue}>
          {after ? (last ? strings.logbook.title : text.nextLevel) : text.next}
        </button>
      </div>
    )

  if (checked === 'open')
    return (
      <div ref={foot} className="setup-foot level-foot is-wrong">
        <p role="status">
          <b>{text.notYet}</b> {broken ? text.brokenKeep : openGoal && text.open(openGoal)}
        </p>
        {broken && (
          <button key="reset" type="button" className="button quiet" onClick={onReset}>
            {text.reset}
          </button>
        )}
        <button key="keep" ref={next} type="button" className="button wrong" onClick={onKeepGoing}>
          {text.keepGoing}
        </button>
      </div>
    )

  return (
    <div ref={foot} className={ready ? 'setup-foot level-foot is-ready' : 'setup-foot level-foot'}>
      <button key="hint" type="button" className={hintOpen ? 'button hint-button is-on' : 'button hint-button'} aria-expanded={hintOpen} onClick={onHint}>
        {text.hint} <span className="used">{text.used(hintsShown)}</span>
        <HintCoin hints={hintsShown} />
      </button>
      <button key="check" type="button" className={ready ? 'button primary check' : 'button quiet check'} onClick={() => (mark(), onCheck())}>
        {text.check}
        <CheckPop ready={ready} />
      </button>
    </div>
  )
}
