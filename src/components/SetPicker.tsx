import { inSet, levels, type SetId } from '../levels'
import { LEVEL_ART, NAMED_ART } from '../pixelArt'
import type { Progress } from '../progress'
import { strings } from '../strings'
import { Icon } from './Icon'
import { Piece } from './Piece'

// Each set wears the picture of its first level.
const MARK: Record<SetId, { level: number; tone: string }> = { rookie: { level: 1, tone: 'gold' }, pro: { level: 9, tone: 'violet' } }

type Props = { set: SetId; onSet: (set: SetId) => void; records: Progress['levels'] }

/** Which set of levels is showing. Master is listed, not open yet. The count beside each name is drawn by the styles, so the closed control shows the name alone. */
export function SetPicker({ set, onSet, records }: Props) {
  const text = strings.sets
  const mark = (id: SetId) => (
    <span className="set-mark" data-tone={MARK[id].tone}>
      <Piece rows={LEVEL_ART[MARK[id].level]} className="set-piece" />
    </span>
  )
  return (
    <div className="set-drop">
      <div className="pick">
        {mark(set)}
        <select aria-label={text.label} value={set} onChange={(event) => onSet(event.target.value as SetId)}>
          {(Object.keys(MARK) as SetId[]).map((id) => {
            const list = inSet(levels, id)
            const done = list.filter((level) => records[level.id]?.passed).length
            return (
              <option key={id} value={id} data-tone={MARK[id].tone} aria-label={text.done(text.names[id], done, list.length)} data-count={`${done}/${list.length}`}>
                {mark(id)}
                {text.names[id]}
              </option>
            )
          })}
          <option disabled value="master" data-count={text.soon}>
            <span className="set-mark" data-tone="plain">
              <Piece rows={NAMED_ART.padlock} className="set-piece" />
            </span>
            {text.master}
          </option>
        </select>
        <Icon name="down" />
      </div>
    </div>
  )
}
