import type { CSSProperties, MouseEvent } from 'react'
import { isSameDay, startOfDay } from 'date-fns'
import { CATEGORIES, type Block, type BusyEvent, type Settings } from '../types'
import { fmtTime } from '../lib/time'

export const HOUR_PX = 52

type Item = { kind: 'block'; b: Block } | { kind: 'busy'; e: BusyEvent }

/** Assign side-by-side lanes to overlapping items. */
function layout(items: { start: number; end: number }[]) {
  const order = items.map((_, i) => i).sort((a, b) => items[a].start - items[b].start)
  const lane: number[] = new Array(items.length)
  const lanes: number[] = new Array(items.length).fill(1)
  let group: number[] = []
  let groupEnd = -Infinity
  const flush = () => {
    const n = Math.max(...group.map((i) => lane[i] + 1))
    group.forEach((i) => (lanes[i] = n))
    group = []
  }
  const laneEnds: number[] = []
  for (const i of order) {
    if (items[i].start >= groupEnd && group.length) {
      flush()
      laneEnds.length = 0
    }
    let l = laneEnds.findIndex((e) => e <= items[i].start)
    if (l === -1) l = laneEnds.length
    laneEnds[l] = items[i].end
    lane[i] = l
    group.push(i)
    groupEnd = Math.max(groupEnd, items[i].end)
  }
  if (group.length) flush()
  return { lane, lanes }
}

export function HourGutter({ settings }: { settings: Settings }) {
  const hours = Array.from({ length: settings.dayEndHour - settings.dayStartHour }, (_, i) => settings.dayStartHour + i)
  return (
    <div className="gutter" style={{ height: hours.length * HOUR_PX }}>
      {hours.map((h) => (
        <div key={h} style={{ height: HOUR_PX }}>
          {String(h % 24).padStart(2, '0')}:00
        </div>
      ))}
    </div>
  )
}

export function DayTimeline({
  day,
  blocks,
  busy,
  settings,
  now,
  onCreate,
  onEdit,
}: {
  day: Date
  blocks: Block[]
  busy: BusyEvent[]
  settings: Settings
  now: Date
  onCreate: (start: Date) => void
  onEdit: (b: Block) => void
}) {
  const open = new Date(startOfDay(day)).setHours(settings.dayStartHour, 0, 0, 0)
  const close = new Date(startOfDay(day)).setHours(settings.dayEndHour, 0, 0, 0)
  const height = (settings.dayEndHour - settings.dayStartHour) * HOUR_PX
  const inDay = (x: { start: string; end: string }) => new Date(x.start).getTime() < close && new Date(x.end).getTime() > open
  const freeFrom = new Date(startOfDay(day)).setHours(settings.freeFromHour ?? settings.dayEndHour, 0, 0, 0)

  const items: Item[] = [
    // everything inside this day's hours, including after midnight when the day ends late
    ...busy.filter((e) => inDay(e)).map((e) => ({ kind: 'busy' as const, e })),
    ...blocks.filter((b) => inDay(b)).map((b) => ({ kind: 'block' as const, b })),
  ]
  const spans = items.map((it) => {
    const x = it.kind === 'block' ? it.b : it.e
    return {
      start: Math.max(open, new Date(x.start).getTime()),
      end: Math.min(close, new Date(x.end).getTime()),
    }
  })
  const { lane, lanes } = layout(spans)
  const y = (t: number) => ((t - open) / 3_600_000) * HOUR_PX

  const create = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    const rect = e.currentTarget.getBoundingClientRect()
    const minutes = Math.floor(((e.clientY - rect.top) / HOUR_PX) * 2) * 30 // snap to 30 min
    onCreate(new Date(open + minutes * 60_000))
  }

  return (
    <div className="day-col" style={{ height }} onClick={create}>
      {Array.from({ length: settings.dayEndHour - settings.dayStartHour }, (_, i) => (
        <div key={i} className="hour-line" style={{ top: i * HOUR_PX }} />
      ))}
      {freeFrom < close && (
        <div className="free-zone" style={{ top: y(Math.max(freeFrom, open)), height: y(close) - y(Math.max(freeFrom, open)) }}>
          פנאי
        </div>
      )}
      {items.map((it, i) => {
        const s = spans[i]
        if (s.end <= s.start) return null
        const style: CSSProperties = {
          top: y(s.start),
          height: Math.max(18, y(s.end) - y(s.start) - 2),
          insetInlineStart: `calc(${(lane[i] / lanes[i]) * 100}% + 2px)`,
          width: `calc(${100 / lanes[i]}% - 4px)`,
        }
        if (it.kind === 'busy')
          return (
            <div key={'e' + it.e.id} className="ev busy" style={style} title={it.e.title}>
              <b>{it.e.title}</b>
              <span>{fmtTime(it.e.start)}</span>
            </div>
          )
        const b = it.b
        return (
          <button
            key={b.id}
            className={`ev block status-${b.status}`}
            style={{ ...style, '--c': CATEGORIES[b.category].color } as CSSProperties}
            onClick={() => onEdit(b)}
          >
            <b>
              {b.pinned && <span className="lock" title="נעול: סידור מחדש לא יזיז אותו">🔒</span>}
              {b.title}
            </b>
            <span>{fmtTime(b.start)}</span>
          </button>
        )
      })}
      {isSameDay(day, now) && now.getTime() > open && now.getTime() < close && (
        <div className="now-line" style={{ top: y(now.getTime()) }} />
      )}
    </div>
  )
}
