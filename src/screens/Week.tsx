import { useState } from 'react'
import { Chevron } from '../components/Chevron'
import { rearrange } from '../actions'
import { toast } from '../components/Toast'
import { addDays, isSameDay } from 'date-fns'
import { useStore } from '../store'
import type { Block } from '../types'
import { BlockForm } from '../components/BlockForm'
import { DayTimeline, HourGutter } from '../components/DayTimeline'
import { useMedia, useNow } from '../components/ui'
import { plannedMinutesOnDay } from '../lib/scheduler'
import { DAY_SHORT, fmtDate, fmtHours, weekDays, weekStartOf } from '../lib/time'

export function Week() {
  const now = useNow()
  const { blocks, busy, settings } = useStore()
  const wide = useMedia('(min-width: 760px)')
  const [weekStart, setWeekStart] = useState(() => weekStartOf(new Date(), settings.weekStartsOn))
  const [selected, setSelected] = useState(() => new Date())
  const [editing, setEditing] = useState<{ block?: Block; start?: Date } | null>(null)
  const days = weekDays(weekStart)
  const visible = wide ? days : days.filter((d) => isSameDay(d, selected))
  const cap = settings.maxPlannedHoursPerDay * 60

  const go = (weeks: number) => {
    const ws = addDays(weekStart, weeks * 7)
    setWeekStart(ws)
    setSelected(ws)
  }

  const timeline = (day: Date) => (
    <DayTimeline
      key={day.toISOString()}
      day={day}
      blocks={blocks}
      busy={busy}
      settings={settings}
      now={now}
      onCreate={(start) => setEditing({ start })}
      onEdit={(block) => setEditing({ block })}
    />
  )

  return (
    <div className="screen week">
      <header className="week-head">
        <button className="icon-btn" onClick={() => go(-1)} aria-label="שבוע קודם">
          <Chevron dir="right" />
        </button>
        <h1>
          {`\u2066${fmtDate(days[0])}–${fmtDate(days[6])}\u2069`}
        </h1>
        <button className="icon-btn" onClick={() => go(1)} aria-label="שבוע הבא">
          <Chevron dir="left" />
        </button>
        <button
          className="btn ghost sm"
          onClick={() => {
            setWeekStart(weekStartOf(new Date(), settings.weekStartsOn))
            setSelected(new Date())
          }}
        >
          היום
        </button>
        <button
          className="btn ghost sm"
          title="מסדר מחדש את בלוקי שיעורי הבית: ימים א׳–ה׳ אחר הצהריים קודם, בלי רווחים"
          onClick={() => toast(rearrange() || 'הלו״ז כבר מסודר 👌')}
        >
          ⇅ סדר מחדש
        </button>
      </header>

      <div className="day-strip">
        {days.map((d) => {
          const load = plannedMinutesOnDay(d, blocks)
          return (
            <button
              key={d.toISOString()}
              className={
                'day-pill' +
                (!wide && isSameDay(d, selected) ? ' on' : '') +
                (isSameDay(d, now) ? ' today' : '') +
                (load > cap ? ' over' : '')
              }
              onClick={() => setSelected(d)}
            >
              <span>{DAY_SHORT[d.getDay()]}</span>
              <b>{d.getDate()}</b>
              <small>{load ? `${fmtHours(load)} ש׳` : '–'}</small>
              <i style={{ width: `${Math.min(100, (load / cap) * 100)}%` }} />
            </button>
          )
        })}
      </div>

      <div className="grid-scroll">
        <div className="grid" style={{ gridTemplateColumns: `44px repeat(${visible.length}, minmax(0, 1fr))` }}>
          <HourGutter settings={settings} />
          {visible.map(timeline)}
        </div>
      </div>
      <p className="muted small center">לחיצה על שטח ריק יוצרת בלוק. אירועים קבועים (הרצאות, יומן) מוצגים באפור.</p>

      {editing && <BlockForm block={editing.block} start={editing.start} onClose={() => setEditing(null)} />}
    </div>
  )
}
