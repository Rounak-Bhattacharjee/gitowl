import { inSet, levels, type SetId } from '../levels'
import { LEVEL_ART, NAMED_ART } from '../pixelArt'
import type { Progress } from '../progress'
import { strings } from '../strings'
import { Icon } from './Icon'
import { Piece } from './Piece'
import { PixelIcon } from './PixelIcon'

// Each set wears the picture of its first level.
const MARK: Record<SetId, { level: number; old: string; tone: string }> = { rookie: { level: 1, old: 'tone-1', tone: 'gold' }, pro: { level: 9, old: 'tone-2', tone: 'violet' } }

type Props = { set: SetId; onSet: (set: SetId) => void; records: Progress['levels']; /** The new thick pictures: on the homepage now, on the Logbook and the level list when those pages get the new look. */ pieces?: boolean }

/** Which set of levels is showing. Master is listed, not open yet. The count beside each name is drawn by the styles, so the closed control shows the name alone. */
export function SetPicker({ set, onSet, records, pieces }: Props) {
  const text = strings.sets
  const mark = (id: SetId) =>
    pieces ? (
      <span className="set-mark" data-tone={MARK[id].tone}>
        <Piece rows={LEVEL_ART[MARK[id].level]} className="set-piece" />
      </span>
    ) : (
      <span className={`set-mark ${MARK[id].old}`}>
        <PixelIcon level={MARK[id].level} />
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
              <option key={id} value={id} data-tone={pieces && MARK[id].tone} aria-label={text.done(text.names[id], done, list.length)} data-count={`${done}/${list.length}`}>
                {mark(id)}
                {text.names[id]}
              </option>
            )
          })}
          <option disabled value="master" data-count={text.soon}>
            <span className="set-mark" data-tone={pieces && 'plain'}>
              {pieces ? <Piece rows={NAMED_ART.padlock} className="set-piece" /> : <Icon name="lock" />}
            </span>
            {text.master}
          </option>
        </select>
        <Icon name="down" />
      </div>
    </div>
  )
}
