import { useState, type CSSProperties, type FormEvent } from 'react'
import { DateField } from '../components/DateField'
import { format, startOfDay } from 'date-fns'
import { useStore } from '../store'
import type { StreakHabit } from '../types'
import { Empty, useNow } from '../components/ui'
import { toast } from '../components/Toast'
import { milestoneLabel, recentDays, streakStats } from '../lib/streak'
import { dayName, fmtDate } from '../lib/time'

export function Streaks() {
  const now = useNow(30_000)
  const streaks = useStore((s) => s.streaks)
  const [adding, setAdding] = useState(streaks.length === 0)

  return (
    <div className="screen">
      <header className="hero">
        <div>
          <p className="eyebrow">רצפים</p>
          <h1>כל יום נספר</h1>
        </div>
      </header>

      {streaks.map((h) => (
        <StreakCard key={h.id} habit={h} now={now} />
      ))}

      {adding ? (
        <StreakForm onDone={() => setAdding(false)} />
      ) : (
        <button className="btn primary wide" onClick={() => setAdding(true)}>
          + הרגל חדש
        </button>
      )}
      {!streaks.length && !adding && <Empty>עוד אין רצפים</Empty>}
    </div>
  )
}

function StreakCard({ habit, now }: { habit: StreakHabit; now: Date }) {
  const { logSlip, undoSlip, deleteStreak } = useStore()
  const [confirm, setConfirm] = useState<'slip' | 'delete' | null>(null)
  const s = streakStats(habit, now)
  const days = recentDays(habit, now, 28)

  const ask = (what: 'slip' | 'delete', run: () => void) => {
    if (confirm === what) {
      run()
      setConfirm(null)
    } else {
      setConfirm(what)
      setTimeout(() => setConfirm((c) => (c === what ? null : c)), 3000)
    }
  }

  return (
    <section className="card streak-card">
      <div className="row-between">
        <h2>{habit.name}</h2>
        {s.reached && <span className="badge b-met">🏅 {milestoneLabel(s.reached)}</span>}
      </div>

      <div className="streak-count">
        <strong>{s.days}</strong>
        <span>
          {s.days === 1 ? 'יום' : 'ימים'}
          <small>ו-{s.hours} שעות</small>
        </span>
      </div>
      <p className="small muted">
        מאז {dayName(s.since)} {fmtDate(s.since)} ב-{format(s.since, 'HH:mm')}
      </p>

      {s.next && (
        <div className="milestone">
          <div className="row-between small">
            <span>היעד הבא: {milestoneLabel(s.next)}</span>
            <span className="muted">עוד {Math.max(1, Math.ceil(s.next - (now.getTime() - s.since.getTime()) / 86_400_000))} ימים</span>
          </div>
          <div className="progress big">
            <div style={{ width: `${s.progress * 100}%` }} />
          </div>
        </div>
      )}

      <div className="streak-grid" aria-label="28 הימים האחרונים">
        {days.map((d) => (
          <span key={d.key} className={'sd ' + d.state} title={`${dayName(d.date)} ${fmtDate(d.date)}`} />
        ))}
      </div>

      <div className="streak-stats small">
        <span>
          שיא: <b>{s.bestDays}</b> ימים
        </span>
        <span>
          מעידות: <b>{s.slipCount}</b>
        </span>
      </div>

      <div className="actions">
        <button
          className={'btn sm ' + (confirm === 'slip' ? 'danger' : 'ghost')}
          onClick={() =>
            ask('slip', () => {
              logSlip(habit.id)
              toast('מעידה היא לא סוף הדרך. הספירה מתחילה מחדש והשיא שלך נשמר. 💪', 7000)
            })
          }
        >
          {confirm === 'slip' ? 'לחץ שוב לאישור' : 'מעדתי'}
        </button>
        {s.slipCount > 0 && (
          <button className="btn ghost sm" onClick={() => undoSlip(habit.id)}>
            בטל מעידה אחרונה
          </button>
        )}
        <button className="btn ghost sm danger-text" onClick={() => ask('delete', () => deleteStreak(habit.id))}>
          {confirm === 'delete' ? 'לחץ שוב למחיקה' : 'מחק'}
        </button>
      </div>
    </section>
  )
}

function StreakForm({ onDone }: { onDone: () => void }) {
  const addStreak = useStore((s) => s.addStreak)
  const [name, setName] = useState('')
  const [when, setWhen] = useState<'now' | 'today' | 'custom'>('now')
  const [custom, setCustom] = useState(format(new Date(), "yyyy-MM-dd'T'HH:mm"))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const start = when === 'now' ? new Date() : when === 'today' ? startOfDay(new Date()) : new Date(custom)
    addStreak(name.trim(), start.toISOString())
    toast(`התחלנו: ${name.trim()} 🔥`)
    onDone()
  }

  return (
    <form className="card form" onSubmit={submit}>
      <label>
        הרגל
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="למשל: ימים ללא עישון" />
      </label>
      <label>
        מתי זה התחיל?
        <div className="chips">
          {(
            [
              ['now', 'מעכשיו'],
              ['today', 'מתחילת היום'],
              ['custom', 'תאריך אחר'],
            ] as const
          ).map(([v, l]) => (
            <button type="button" key={v} className={'chip' + (when === v ? ' on' : '')} style={{ '--c': 'var(--accent)' } as CSSProperties} onClick={() => setWhen(v)}>
              {l}
            </button>
          ))}
        </div>
      </label>
      {when === 'custom' && <DateField withTime value={custom} onChange={setCustom} />}
      <p className="small muted">הספירה רצה לבד. אם מעדת, לוחצים "מעדתי": הרצף מתחיל מחדש, והשיא נשמר.</p>
      <div className="actions">
        <button className="btn primary" type="submit">
          התחל לספור
        </button>
        <button className="btn ghost" type="button" onClick={onDone}>
          ביטול
        </button>
      </div>
    </form>
  )
}
