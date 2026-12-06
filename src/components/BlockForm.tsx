import { useState, type FormEvent } from 'react'
import { DateField } from './DateField'
import { format, parseISO } from 'date-fns'
import { useStore } from '../store'
import type { Block, Category } from '../types'
import { atTime, durationMin, fromDayKey, uid } from '../lib/time'
import { deleteBlockEverywhere } from '../actions'
import { CategoryPicker, Modal } from './ui'

const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240]

/** Create (when `block` is undefined) or edit a time block. */
export function BlockForm({ block, start, onClose }: { block?: Block; start?: Date; onClose: () => void }) {
  const addBlocks = useStore((s) => s.addBlocks)
  const updateBlock = useStore((s) => s.updateBlock)
  const initialStart = block ? parseISO(block.start) : (start ?? new Date())

  const [title, setTitle] = useState(block?.title ?? '')
  const [day, setDay] = useState(format(initialStart, 'yyyy-MM-dd'))
  const [time, setTime] = useState(format(initialStart, 'HH:mm'))
  const [minutes, setMinutes] = useState(block ? durationMin(block) : 60)
  const [category, setCategory] = useState<Category>(block?.category ?? 'study')
  const [pinned, setPinned] = useState(block?.pinned ?? false)

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const s = atTime(fromDayKey(day), time)
    const fields = {
      title: title.trim(),
      start: s.toISOString(),
      end: new Date(s.getTime() + minutes * 60_000).toISOString(),
      category,
      pinned: pinned || undefined,
    }
    if (block) updateBlock(block.id, fields)
    else addBlocks([{ ...fields, id: uid(), status: 'planned' }])
    onClose()
  }

  const durations = DURATIONS.includes(minutes) ? DURATIONS : [...DURATIONS, minutes].sort((a, b) => a - b)

  return (
    <Modal title={block ? 'עריכת בלוק' : 'בלוק חדש'} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <label>
          מה עושים?
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="למשל: תרגיל 3 באלגוריתמים" />
        </label>
        <label>
          יום
          <DateField value={day} onChange={setDay} />
        </label>
        <div className="row">
          <label>
            שעה
            <input type="time" step={900} value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
          <label>
            משך
            <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {durations.map((d) => (
                <option key={d} value={d}>
                  {d < 60 ? `${d} דק׳` : `${d / 60} ש׳`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <CategoryPicker value={category} onChange={setCategory} />
        <label className="check-row">
          <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
          🔒 נעול: "סדר מחדש" לא יזיז אותו
        </label>
        <div className="actions">
          <button className="btn primary" type="submit">
            שמור
          </button>
          {block && (
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                deleteBlockEverywhere(block)
                onClose()
              }}
            >
              מחק
            </button>
          )}
        </div>
      </form>
    </Modal>
  )
}
