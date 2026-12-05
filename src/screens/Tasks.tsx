import { useState, type CSSProperties, type FormEvent } from 'react'
import { DateField } from '../components/DateField'
import { completeTask } from '../actions'
import { addDays, differenceInCalendarDays, format, startOfDay } from 'date-fns'
import { useStore } from '../store'
import { CATEGORIES, type Category, type Task } from '../types'
import { CategoryPicker, Empty, Progress, useNow } from '../components/ui'
import { durationMin, fmtHours, fromDayKey } from '../lib/time'
import { scheduleTask } from '../actions'

export function Tasks() {
  const now = useNow()
  const { tasks, blocks, setTaskDone, deleteTask } = useStore()
  const [adding, setAdding] = useState(tasks.length === 0)
  const active = tasks.filter((t) => !t.done).sort((a, b) => a.deadline.localeCompare(b.deadline))
  const finished = tasks.filter((t) => t.done)

  return (
    <div className="screen">
      <header className="hero">
        <div>
          <p className="eyebrow">דדליינים</p>
          <h1>מתחילים היום, לא ביום האחרון</h1>
        </div>
      </header>
      <p className="muted">
        מזינים דדליין והערכת שעות, והאפליקציה מפזרת בלוקי עבודה מהיום ועד דדליין פנימי שמוקדם מהאמיתי. ככה אין לחץ של רגע אחרון.
      </p>

      {adding ? (
        <TaskForm onDone={() => setAdding(false)} />
      ) : (
        <button className="btn primary wide" onClick={() => setAdding(true)}>
          + משימה עם דדליין
        </button>
      )}

      {active.map((t) => (
        <TaskCard key={t.id} task={t} now={now} blocks={blocks} onDone={() => completeTask(t.id, `✓ ${t.title}`)} onDelete={() => deleteTask(t.id)} />
      ))}
      {!active.length && !adding && <Empty>אין דדליינים פתוחים 🎉</Empty>}

      {finished.length > 0 && (
        <details className="finished">
          <summary>הושלמו ({finished.length})</summary>
          {finished.map((t) => (
            <div key={t.id} className="card row-between">
              <span>{t.title}</span>
              <button className="btn ghost sm" onClick={() => setTaskDone(t.id, false)}>
                החזר
              </button>
            </div>
          ))}
        </details>
      )}
    </div>
  )
}

function TaskCard({
  task,
  now,
  blocks,
  onDone,
  onDelete,
}: {
  task: Task
  now: Date
  blocks: ReturnType<typeof useStore.getState>['blocks']
  onDone: () => void
  onDelete: () => void
}) {
  const mine = blocks.filter((b) => b.taskId === task.id)
  const doneMin = mine.reduce(
    (s, b) => s + (b.status === 'done' ? durationMin(b) : b.status === 'partial' ? durationMin(b) / 2 : 0),
    0,
  )
  const plannedMin = mine
    .filter((b) => b.status === 'planned' && new Date(b.start) > now)
    .reduce((s, b) => s + durationMin(b), 0)
  const total = task.estimateHours * 60
  const daysLeft = differenceInCalendarDays(fromDayKey(task.deadline), startOfDay(now))
  const uncovered = Math.max(0, total - doneMin - plannedMin)
  const color = CATEGORIES[task.category].color

  return (
    <div className="card task-card" style={{ '--c': color } as CSSProperties}>
      <div className="row-between">
        <h3>{task.title}</h3>
        <span className={'deadline' + (daysLeft <= 2 ? ' hot' : '')}>
          {daysLeft < 0 ? 'עבר הדדליין' : daysLeft === 0 ? 'היום!' : `עוד ${daysLeft} ימים`}
        </span>
      </div>
      <Progress value={doneMin / total} color={color} />
      <p className="small muted">
        בוצע {fmtHours(doneMin)} מתוך {task.estimateHours} ש׳ · מתוכנן קדימה {fmtHours(plannedMin)} ש׳
        {uncovered > 0 ? ` · לא משובץ ${fmtHours(uncovered)} ש׳` : ' · מכוסה ✓'}
      </p>
      <div className="actions">
        {uncovered > 0 && (
          <button className="btn primary sm" onClick={() => scheduleTask(task.id)}>
            פזר לי בלוקים
          </button>
        )}
        <button className="btn ghost sm" onClick={onDone}>
          סיימתי
        </button>
        <button className="btn ghost sm danger-text" onClick={onDelete}>
          מחק
        </button>
      </div>
    </div>
  )
}

function TaskForm({ onDone }: { onDone: () => void }) {
  const addTask = useStore((s) => s.addTask)
  const [title, setTitle] = useState('')
  const [deadline, setDeadline] = useState(format(addDays(new Date(), 7), 'yyyy-MM-dd'))
  const [estimateHours, setEstimate] = useState(6)
  const [sessionMinutes, setSession] = useState(90)
  const [bufferDays, setBuffer] = useState(2)
  const [category, setCategory] = useState<Category>('study')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const id = addTask({ title: title.trim(), deadline, estimateHours, sessionMinutes, bufferDays, category })
    scheduleTask(id)
    onDone()
  }

  return (
    <form className="card form" onSubmit={submit}>
      <label>
        משימה
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="למשל: הגשה 2 בבינה מלאכותית" />
      </label>
      <div className="row">
        <label>
          דדליין
          <DateField value={deadline} onChange={setDeadline} />
        </label>
        <label>
          כמה שעות עבודה?
          <input type="number" min={0.5} step={0.5} value={estimateHours} onChange={(e) => setEstimate(Number(e.target.value))} />
        </label>
      </div>
      <p className="small muted">טיפ: הערכה ראשונה כמעט תמיד אופטימית. הוסף לה 30%.</p>
      <div className="row">
        <label>
          אורך סשן
          <select value={sessionMinutes} onChange={(e) => setSession(Number(e.target.value))}>
            <option value={45}>45 דק׳</option>
            <option value={60}>שעה</option>
            <option value={90}>שעה וחצי</option>
            <option value={120}>שעתיים</option>
          </select>
        </label>
        <label>
          לסיים לפני הדדליין ב-
          <select value={bufferDays} onChange={(e) => setBuffer(Number(e.target.value))}>
            {[0, 1, 2, 3, 5].map((d) => (
              <option key={d} value={d}>
                {d === 0 ? 'בלי באפר' : `${d} ימים`}
              </option>
            ))}
          </select>
        </label>
      </div>
      <CategoryPicker value={category} onChange={setCategory} />
      <div className="actions">
        <button className="btn primary" type="submit">
          הוסף ושבץ
        </button>
        <button className="btn ghost" type="button" onClick={onDone}>
          ביטול
        </button>
      </div>
    </form>
  )
}
