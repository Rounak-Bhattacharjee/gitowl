import { useState, type KeyboardEvent } from 'react'
import { inSet, levelNumber, type Level, type SetId } from '../levels'
import type { LevelRecord } from '../progress'
import { strings } from '../strings'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { SetPicker } from './SetPicker'
import { Stars } from './Stars'

type Records = Readonly<Record<number, LevelRecord>>

const name = (level: Level) => level.title.replace(/^Level \d+: /, '')

const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1)

type Props = { levels: readonly Level[]; current: number; records: Records }

/** The eight steps are one stop on the Tab key; the arrow keys, Home and End move among them. */
function moveAmong(event: KeyboardEvent<HTMLButtonElement>) {
  // Alt+Left is the browser's Back; leave every shortcut to the browser.
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
  const steps = [...(event.currentTarget.closest('ol')?.querySelectorAll<HTMLButtonElement>('button.step') ?? [])]
  const at = steps.indexOf(event.currentTarget)
  const to = event.key === 'Home' ? 0 : event.key === 'End' ? steps.length - 1 : event.key in keys ? at + keys[event.key] : -1
  if (to < 0 || to >= steps.length) return
  event.preventDefault()
  steps[to].focus()
}

/** The set's levels in the bottom bar. A wide bar shows every step; a narrow one shows "3 of 8". Both open the list. */
export function LevelSteps({ levels, current, records, onPick, onOpen }: Props & { onPick: (index: number) => void; onOpen: (opener: HTMLElement) => void }) {
  const text = strings.levelList
  // The bar shows the set being played; picking still speaks in places within every level.
  const set = inSet(levels, levels[current].set)
  const at = levelNumber(levels[current])
  return (
    <nav className="level-steps" aria-label={text.title}>
      <ol>
        {set.map((level) => {
          const index = levels.indexOf(level)
          const saved = records[level.id]
          const passed = !!saved?.passed
          const label = `${strings.levelPicker.option(levelNumber(level), level.title)}, ${strings.levelPicker.status(passed, saved?.stars ?? 0, !!saved?.started)}`
          return (
            <li key={level.id}>
              <button type="button" className={['step hit', passed && 'is-done'].filter(Boolean).join(' ')} aria-current={index === current ? 'step' : undefined} tabIndex={index === current ? 0 : -1} onKeyDown={moveAmong}
                aria-label={label} data-tip={name(level)} onClick={(event) => (index === current ? onOpen(event.currentTarget) : onPick(index))}>
                {passed ? <Icon name="tick" /> : levelNumber(level)}
              </button>
            </li>
          )
        })}
      </ol>
      <button type="button" className="steps-all hit" aria-haspopup="dialog" aria-label={text.open(at, set.length)} onClick={(event) => onOpen(event.currentTarget)}>
        <span>{text.button(at, set.length)}</span>
        <Icon name="down" />
      </button>
    </nav>
  )
}

/** Every level by chapter: a plain list, one line each. */
export function LevelList({ levels, current, records, onPick, onClose }: Props & { onPick: (index: number) => void; onClose: () => void }) {
  const text = strings.levelList
  const [shown, setShown] = useState<SetId>(levels[current].set)
  const set = inSet(levels, shown)
  const chapters = [...new Set(set.map((level) => level.chapter))]
  const passedIn = (list: readonly Level[]) => list.filter((level) => records[level.id]?.passed).length
  return (
    <Dialog label={text.title} closeLabel={text.close} onClose={onClose} className="card level-list">
      <h2>{text.title}</h2>
      <SetPicker set={shown} onSet={setShown} records={records} />
      {chapters.map((chapter) => {
        const inChapter = set.filter((level) => level.chapter === chapter)
        return (
          <section key={chapter} className="level-group">
            <h3>
              {strings.header.chapters[chapter]}
              <span aria-hidden="true">{`${passedIn(inChapter)}/${inChapter.length}`}</span>
            </h3>
            <ul>
              {inChapter.map((level) => {
                const index = levels.indexOf(level)
                const saved = records[level.id]
                const passed = !!saved?.passed
                const started = !passed && !!saved?.started
                return (
                  <li key={level.id}>
                    <button type="button" className={passed ? 'level-row is-done' : 'level-row'} aria-current={index === current ? 'true' : undefined} data-autofocus={index === current ? '' : undefined} onClick={() => onPick(index)}>
                      <span className="level-num" aria-hidden="true">{passed ? <Icon name="tick" /> : levelNumber(level)}</span>
                      <span className="level-name">{name(level)}</span>
                      <span className="sr-only">, </span>
                      {passed ? <Stars count={saved.stars} /> : <span className={started ? 'level-status' : 'sr-only'}>{capital(strings.levelPicker.status(false, 0, started))}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      <p className="level-total">
        <span>{text.done(passedIn(set), set.length)}</span>
        <progress max={set.length} value={passedIn(set)} aria-hidden="true" />
      </p>
    </Dialog>
  )
}
