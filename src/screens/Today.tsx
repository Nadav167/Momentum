import { useMemo, useState, type CSSProperties } from 'react'
import { startOfDay } from 'date-fns'
import { useStore } from '../store'
import { CATEGORIES, type Block, type BusyEvent } from '../types'
import { BlockCard } from '../components/BlockCard'
import { BlockForm } from '../components/BlockForm'
import { Empty, Progress, useNow } from '../components/ui'
import { habitSummary, STATUS_LABEL } from '../lib/habits'
import { streakStats } from '../lib/streak'
import { roundUp } from '../lib/scheduler'
import { unmarkedBlocks } from '../lib/stats'
import { dayKey, dayName, fmtDate, fmtRange, fmtTime, MIN } from '../lib/time'

export function Today() {
  const now = useNow()
  const { blocks, busy, habits, streaks, settings, toggleCheckin } = useStore()
  const [editing, setEditing] = useState<Block | 'new' | null>(null)
  const today = dayKey(now)

  const todays = useMemo(
    () => blocks.filter((b) => dayKey(b.start) === today).sort((a, b) => a.start.localeCompare(b.start)),
    [blocks, today],
  )
  const todaysBusy = busy.filter((e) => dayKey(e.start) === today).sort((a, b) => a.start.localeCompare(b.start))
  // Earlier days, never marked. Ids seen on open stay listed after marking,
  // so a block marked "missed" can still be moved from here.
  const [seen] = useState(() => new Set(unmarkedBlocks(blocks, startOfDay(new Date())).map((b) => b.id)))
  const unmarked = unmarkedBlocks(blocks, startOfDay(now))
  unmarked.forEach((b) => seen.add(b.id))
  const backlog = blocks
    .filter((b) => seen.has(b.id) && new Date(b.end) <= startOfDay(now))
    .sort((a, b) => a.start.localeCompare(b.start))
  const summaries = habits.map((h) => ({ h, s: habitSummary(h, blocks, now, settings.weekStartsOn) }))
  const alerts = summaries.filter(({ s }) => s.neverMissTwice || s.status === 'at-risk')

  const past = todays.filter((b) => new Date(b.start) <= now)
  const score = past.reduce((a, b) => a + (b.status === 'done' ? 1 : b.status === 'partial' ? 0.5 : 0), 0)
  const next = todays.find((b) => new Date(b.end) > now && b.status === 'planned')

  return (
    <div className="screen">
      <header className="hero">
        <div>
          <p className="eyebrow">
            יום {dayName(now)}, {fmtDate(now)}
          </p>
          <h1>{greeting(now)}</h1>
        </div>
        {past.length > 0 && (
          <div className="hero-score">
            <strong>{Math.round((score / past.length) * 100)}%</strong>
            <span>עמידה היום</span>
          </div>
        )}
      </header>

      {next && (
        <section
          className="card next-card"
          style={{ '--c': CATEGORIES[next.category].color } as CSSProperties}
          onClick={() => setEditing(next)}
        >
          <p className="eyebrow">{new Date(next.start) <= now ? 'עכשיו' : `הבא · ${fmtTime(next.start)}`}</p>
          <h2>{next.title}</h2>
          <p className="muted">
            {next.note ? `צעד ראשון: ${next.note}` : 'מה הצעד הראשון של 5 דקות? לחץ כדי לרשום אותו.'}
          </p>
        </section>
      )}

      {alerts.map(({ h, s }) => (
        <div key={h.id} className="alert">
          {s.neverMissTwice ? (
            <>
              <b>לא מפספסים פעמיים:</b> בשבוע שעבר לא הגעת ליעד ב"{h.name}". השבוע חסרות עוד {s.needed}.
            </>
          ) : (
            <>
              <b>{h.name} בסיכון:</b> כדי לעמוד ביעד צריך {s.needed} בכל אחד מהימים שנשארו.
            </>
          )}
        </div>
      ))}

      {backlog.length > 0 && (
        <section>
          <h3 className="section-title">
            לסגור פינות {unmarked.length > 0 && <span className="count">{unmarked.length}</span>}
          </h3>
          <p className="muted small">בלוקים מימים קודמים שלא סימנת. סימון כן (גם "פוספס") הוא מה שמלמד אותך לתכנן נכון.</p>
          {backlog.slice(0, 5).map((b) => (
            <BlockCard key={b.id} block={b} now={now} showDay onEdit={setEditing} />
          ))}
        </section>
      )}

      {streaks.length > 0 && (
        <a className="streak-strip" href="#streaks">
          {streaks.map((h) => {
            const st = streakStats(h, now)
            return (
              <span key={h.id} className="streak-chip">
                <b>{st.days}</b> {h.name}
              </span>
            )
          })}
        </a>
      )}

      {habits.length > 0 && (
        <section>
          <h3 className="section-title">הרגלים היום</h3>
          <div className="habit-chips">
            {summaries.map(({ h, s }) => (
              <button
                key={h.id}
                className={'habit-chip' + (s.doneToday ? ' on' : '')}
                style={{ '--c': CATEGORIES[h.category].color } as CSSProperties}
                onClick={() => toggleCheckin(h.id, today)}
              >
                <span className="check">{s.doneToday ? '✓' : ''}</span>
                <span>
                  <b>{h.name}</b>
                  <small>
                    {s.done}/{s.target} השבוע · {STATUS_LABEL[s.status]}
                  </small>
                </span>
                <Progress value={s.done / s.target} color={CATEGORIES[h.category].color} />
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <h3 className="section-title">הלו״ז של היום</h3>
        {/* fixed events (lectures, calendar) and blocks, in time order */}
        {[
          ...todaysBusy.map((e) => ({ at: e.start, busy: e as BusyEvent | undefined, block: undefined as Block | undefined })),
          ...todays.map((b) => ({ at: b.start, busy: undefined, block: b })),
        ]
          .sort((a, b) => a.at.localeCompare(b.at))
          .map((x) =>
            x.busy ? (
              <div key={'e' + x.busy.id} className="card busy-card">
                <span className="time">{fmtRange(x.busy.start, x.busy.end)}</span>
                <span className="title">{x.busy.title}</span>
                <span className="tag">קבוע</span>
              </div>
            ) : (
              <BlockCard key={x.block!.id} block={x.block!} now={now} onEdit={setEditing} />
            ),
          )}
        {!todays.length && !todaysBusy.length && (
          <Empty>
            אין כלום מתוכנן להיום.
            <br />
            בלוק אחד קטן עדיף על יום ריק. הוסף אחד, או שבץ בלוקי עבודה ממסך "צ׳קליסט".
          </Empty>
        )}
      </section>

      <button className="fab" onClick={() => setEditing('new')} aria-label="בלוק חדש">
        +
      </button>
      {editing && (
        <BlockForm
          block={editing === 'new' ? undefined : editing}
          start={new Date(roundUp(now.getTime(), 30 * MIN))}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

function greeting(d: Date) {
  const h = d.getHours()
  if (h < 5) return 'לילה טוב 🌙'
  if (h < 12) return 'בוקר טוב'
  if (h < 17) return 'צהריים טובים'
  if (h < 21) return 'ערב טוב'
  return 'לילה טוב 🌙'
}
