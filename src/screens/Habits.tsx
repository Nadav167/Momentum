import { useState, type CSSProperties, type FormEvent } from 'react'
import { isSameDay } from 'date-fns'
import { useStore } from '../store'
import { CATEGORIES, type Category, type Habit } from '../types'
import { CategoryPicker, Empty, useNow } from '../components/ui'
import { habitSummary, STATUS_LABEL } from '../lib/habits'
import { DAY_SHORT, dayKey, weekDays, weekStartOf } from '../lib/time'
import { scheduleHabitWeek } from '../actions'

export function Habits() {
  const now = useNow()
  const { habits, blocks, settings, toggleCheckin, deleteHabit } = useStore()
  const [adding, setAdding] = useState(habits.length === 0)
  const days = weekDays(weekStartOf(now, settings.weekStartsOn))

  return (
    <div className="screen">
      <header className="hero">
        <div>
          <p className="eyebrow">הרגלים</p>
          <h1>יעד שבועי, לא שלמות יומית</h1>
        </div>
      </header>
      <p className="muted">
        הרצף נספר בשבועות שבהם עמדת ביעד, אז יום אחד שפספסת לא שובר אותו. הכלל היחיד: לא מפספסים פעמיים ברצף.
      </p>

      {habits.map((h) => {
        const s = habitSummary(h, blocks, now, settings.weekStartsOn)
        const color = CATEGORIES[h.category].color
        return (
          <div key={h.id} className="card habit-card" style={{ '--c': color } as CSSProperties}>
            <div className="row-between">
              <h3>{h.name}</h3>
              <span className={`badge b-${s.status}`}>{STATUS_LABEL[s.status]}</span>
            </div>
            <div className="dots">
              {days.map((d) => {
                const k = dayKey(d)
                const done = s.dates.has(k)
                const future = d > now && !isSameDay(d, now)
                return (
                  <button
                    key={k}
                    disabled={future}
                    className={'dot' + (done ? ' on' : '') + (isSameDay(d, now) ? ' today' : '')}
                    onClick={() => toggleCheckin(h.id, k)}
                    aria-label={`סמן ${DAY_SHORT[d.getDay()]}`}
                  >
                    {DAY_SHORT[d.getDay()]}
                  </button>
                )
              })}
            </div>
            <div className="row-between small">
              <span>
                <b>
                  {s.done}/{s.target}
                </b>{' '}
                השבוע
              </span>
              <span className="streak">{s.streak > 0 ? `🔥 רצף ${s.streak} ${s.streak === 1 ? 'שבוע' : 'שבועות'}` : 'עוד אין רצף'}</span>
            </div>
            {s.neverMissTwice && <div className="alert small">בשבוע שעבר לא הגעת ליעד. השבוע הזה חשוב פי שניים.</div>}
            <div className="actions">
              <button className="btn primary sm" onClick={() => scheduleHabitWeek(h.id)}>
                שבץ לי השבוע
              </button>
              <button className="btn ghost sm danger-text" onClick={() => deleteHabit(h.id)}>
                מחק
              </button>
            </div>
          </div>
        )
      })}

      {adding ? (
        <HabitForm onDone={() => setAdding(false)} />
      ) : (
        <button className="btn primary wide" onClick={() => setAdding(true)}>
          + הרגל חדש
        </button>
      )}
      {!habits.length && !adding && <Empty>עוד אין הרגלים</Empty>}
    </div>
  )
}

function HabitForm({ onDone }: { onDone: () => void }) {
  const addHabit = useStore((s) => s.addHabit)
  const [name, setName] = useState('אימון')
  const [targetPerWeek, setTarget] = useState(3)
  const [durationMin, setDuration] = useState(60)
  const [preferredTime, setTime] = useState('18:00')
  const [category, setCategory] = useState<Category>('workout')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const h: Omit<Habit, 'id' | 'checkins' | 'createdAt'> = {
      name: name.trim(),
      targetPerWeek,
      durationMin,
      preferredTime: preferredTime || undefined,
      category,
    }
    addHabit(h)
    onDone()
  }

  return (
    <form className="card form" onSubmit={submit}>
      <label>
        הרגל
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="row">
        <label>
          פעמים בשבוע
          <select value={targetPerWeek} onChange={(e) => setTarget(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          משך
          <select value={durationMin} onChange={(e) => setDuration(Number(e.target.value))}>
            {[15, 30, 45, 60, 90].map((n) => (
              <option key={n} value={n}>
                {n} דק׳
              </option>
            ))}
          </select>
        </label>
        <label>
          שעה מועדפת
          <input type="time" step={900} value={preferredTime} onChange={(e) => setTime(e.target.value)} />
        </label>
      </div>
      <p className="small muted">טיפ: מתחילים ביעד שקל לעמוד בו. 2 אימונים שקורים באמת עדיפים על 5 שלא.</p>
      <CategoryPicker value={category} onChange={setCategory} />
      <div className="actions">
        <button className="btn primary" type="submit">
          הוסף
        </button>
        <button className="btn ghost" type="button" onClick={onDone}>
          ביטול
        </button>
      </div>
    </form>
  )
}
