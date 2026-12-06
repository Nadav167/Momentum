import type { CSSProperties } from 'react'
import { useStore } from '../store'
import { CATEGORIES, type Block } from '../types'
import { dayName, fmtDate, fmtRange } from '../lib/time'
import { rescheduleBlock } from '../actions'

/** A block in list form, with "how did it go?" buttons once it has started. */
export function BlockCard({
  block,
  now,
  showDay,
  onEdit,
}: {
  block: Block
  now: Date
  showDay?: boolean
  onEdit: (b: Block) => void
}) {
  const setStatus = useStore((s) => s.setStatus)
  const rescheduled = useStore((s) => s.blocks.some((b) => b.rescheduledFrom === block.id))
  const started = new Date(block.start) <= now
  const live = started && new Date(block.end) > now
  const cat = CATEGORIES[block.category]
  const d = new Date(block.start)

  return (
    <div
      className={`card block-card status-${block.status}${live ? ' live' : ''}`}
      style={{ '--c': cat.color } as CSSProperties}
    >
      <button className="block-main" onClick={() => onEdit(block)}>
        <span className="time">
          {showDay && `${dayName(d)} ${fmtDate(d)} · `}
          {fmtRange(block.start, block.end)}
        </span>
        <span className="title">
          {block.pinned && <span className="lock" title="נעול: סידור מחדש לא יזיז אותו">🔒</span>}
          {block.title}
        </span>
        {block.note && <span className="note">צעד ראשון: {block.note}</span>}
        <span className="tag">
          {cat.label}
          {block.habitId && ' · הרגל'}
          {block.rescheduledFrom && ' · הועבר'}
          {live && ' · עכשיו'}
        </span>
      </button>

      {started && (
        <div className="status-row">
          {(
            [
              ['done', '✓ בוצע'],
              ['partial', '½ חלקי'],
              ['missed', '✗ פוספס'],
            ] as const
          ).map(([st, label]) => (
            <button
              key={st}
              className={`st st-${st}${block.status === st ? ' on' : ''}`}
              onClick={() => setStatus(block.id, block.status === st ? 'planned' : st)}
            >
              {label}
            </button>
          ))}
          {block.status === 'missed' &&
            (rescheduled ? (
              <span className="moved">הועבר ✓</span>
            ) : (
              <button className="st st-move" onClick={() => rescheduleBlock(block)}>
                ↻ העבר לחלון הבא
              </button>
            ))}
        </div>
      )}
    </div>
  )
}
