import { useState } from 'react'
import { Chevron } from '../components/Chevron'
import { addDays } from 'date-fns'
import { useStore } from '../store'
import { CATEGORIES, type Category } from '../types'
import { Progress, useNow } from '../components/ui'
import { countInWeek, habitDates } from '../lib/habits'
import { weekStats } from '../lib/stats'
import { dayKey, dayName, fmtDate, fmtHours, fmtTime, weekStartOf } from '../lib/time'
import { toast } from '../components/Toast'

export function Review() {
  const now = useNow()
  const { blocks, habits, reviews, settings, setReview, updateSettings } = useStore()
  const [weekStart, setWeekStart] = useState(() => weekStartOf(new Date(), settings.weekStartsOn))
  const key = dayKey(weekStart)
  const st = weekStats(blocks, weekStart, now)
  const review = reviews[key] ?? { worked: '', blocked: '', change: '' }
  const pct = st.adherence === null ? null : Math.round(st.adherence * 100)

  // Planning more than you do is the classic failure mode → suggest a smaller daily cap.
  const overplanned = st.adherence !== null && st.past >= 5 && st.adherence < 0.6 && settings.maxPlannedHoursPerDay > 2

  return (
    <div className="screen">
      <header className="week-head">
        <button className="icon-btn" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="שבוע קודם">
          <Chevron dir="right" />
        </button>
        <h1>
          סיכום {`\u2066${fmtDate(weekStart)}–${fmtDate(addDays(weekStart, 6))}\u2069`}
        </h1>
        <button className="icon-btn" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="שבוע הבא">
          <Chevron dir="left" />
        </button>
      </header>

      <div className="stat-row">
        <div className="card stat">
          <strong>{pct === null ? '–' : `${pct}%`}</strong>
          <span>עמידה בתכנון</span>
        </div>
        <div className="card stat">
          <strong>
            {fmtHours(st.doneMinutes)}/{fmtHours(st.plannedMinutes)}
          </strong>
          <span>שעות בוצעו / תוכננו</span>
        </div>
        <div className="card stat">
          <strong>{st.missed + st.unmarked}</strong>
          <span>פוספסו / לא סומנו</span>
        </div>
      </div>

      {overplanned && (
        <div className="alert">
          <b>תכננת יותר ממה שהספקת.</b> זה לא כישלון, זה מידע. תוכנית קטנה יותר שמתבצעת עדיפה.
          <button
            className="btn primary sm"
            onClick={() => {
              updateSettings({ maxPlannedHoursPerDay: settings.maxPlannedHoursPerDay - 1 })
              toast(`מקסימום שעות מתוכננות ביום ירד ל-${settings.maxPlannedHoursPerDay - 1}`)
            }}
          >
            הורד ל-{settings.maxPlannedHoursPerDay - 1} ש׳ ביום
          </button>
        </div>
      )}

      <section className="card">
        <h3 className="section-title">לפי תחום</h3>
        {(Object.keys(st.byCategory) as Category[]).map((c) => {
          const v = st.byCategory[c]!
          return (
            <div key={c} className="cat-row">
              <span>{CATEGORIES[c].label}</span>
              <Progress value={v.planned ? v.done / v.planned : 0} color={CATEGORIES[c].color} />
              <small>
                {fmtHours(v.done)}/{fmtHours(v.planned)}
              </small>
            </div>
          )
        })}
        {!st.total && <p className="muted small">אין בלוקים בשבוע הזה</p>}
      </section>

      {habits.length > 0 && (
        <section className="card">
          <h3 className="section-title">הרגלים</h3>
          {habits.map((h) => {
            const n = countInWeek(habitDates(h, blocks), weekStart)
            return (
              <div key={h.id} className="cat-row">
                <span>{h.name}</span>
                <Progress value={n / h.targetPerWeek} color={CATEGORIES[h.category].color} />
                <small>
                  {n}/{h.targetPerWeek} {n >= h.targetPerWeek ? '✓' : ''}
                </small>
              </div>
            )
          })}
        </section>
      )}

      {st.missedBlocks.length > 0 && (
        <section className="card">
          <h3 className="section-title">מה פוספס</h3>
          {st.missedBlocks.map((b) => (
            <div key={b.id} className="small missed-row">
              {dayName(new Date(b.start))} {fmtTime(b.start)} · {b.title}
            </div>
          ))}
        </section>
      )}

      <section className="card form">
        <h3 className="section-title">רפלקציה שבועית (5 דקות)</h3>
        <label>
          מה עבד השבוע?
          <textarea value={review.worked} onChange={(e) => setReview(key, { ...review, worked: e.target.value })} />
        </label>
        <label>
          מה הפריע / למה דחיתי?
          <textarea value={review.blocked} onChange={(e) => setReview(key, { ...review, blocked: e.target.value })} />
        </label>
        <label>
          דבר אחד שאני משנה בשבוע הבא
          <textarea value={review.change} onChange={(e) => setReview(key, { ...review, change: e.target.value })} />
        </label>
      </section>
    </div>
  )
}
