import { useState, type FormEvent } from 'react'
import { DateField } from '../components/DateField'
import { completeTask, rearrange } from '../actions'
import { addDays, format } from 'date-fns'
import { useStore } from '../store'
import type { Task } from '../types'
import { Empty, Modal, Progress, useNow } from '../components/ui'
import { toast } from '../components/Toast'
import { deadlineLabel, sortForChecklist } from '../lib/checklist'
import { dayName, fmtDate, fromDayKey } from '../lib/time'
import { scheduleTask } from '../actions'

export function Checklist() {
  const now = useNow()
  const tasks = useStore((s) => s.tasks)
  const { open, done } = sortForChecklist(tasks)
  const [openId, setOpenId] = useState<string | null>(null)
  const [pasting, setPasting] = useState(false)
  const [showDone, setShowDone] = useState(true)

  return (
    <div className="screen">
      <header className="hero">
        <div>
          <p className="eyebrow">צ׳קליסט</p>
          <h1>מה נשאר לעשות</h1>
        </div>
        <div className="hero-score">
          <strong>{open.length}</strong>
          <span>פתוחות</span>
        </div>
      </header>

      <QuickAdd />

      <button className="btn ghost wide paste-btn" onClick={() => setPasting(true)}>
        📋 הדבק משימות מ-Claude
      </button>
      <a className="small muted center link" href="#tasks">
        תכנון מתקדם של דדליינים (הערכת שעות, באפר, אורך סשן) ←
      </a>

      <ul className="checklist">
        {open.map((t) => (
          <TaskRow key={t.id} task={t} now={now} expanded={openId === t.id} onToggleOpen={() => setOpenId(openId === t.id ? null : t.id)} />
        ))}
      </ul>
      {!open.length && <Empty>הכל נמחק. אין משימות פתוחות 🎉</Empty>}

      {done.length > 0 && (
        <section>
          <button className="done-toggle" onClick={() => setShowDone(!showDone)}>
            {showDone ? '▾' : '▸'} בוצעו ({done.length})
          </button>
          {showDone && (
            <ul className="checklist">
              {done.map((t) => (
                <TaskRow key={t.id} task={t} now={now} expanded={openId === t.id} onToggleOpen={() => setOpenId(openId === t.id ? null : t.id)} />
              ))}
            </ul>
          )}
        </section>
      )}

      {pasting && <PasteSheet onClose={() => setPasting(false)} />}
    </div>
  )
}

function Check({ checked, onClick, label }: { checked: boolean; onClick: () => void; label: string }) {
  return (
    <button className={'check-box' + (checked ? ' on' : '')} onClick={onClick} aria-label={label} aria-pressed={checked}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </button>
  )
}

function TaskRow({ task, now, expanded, onToggleOpen }: { task: Task; now: Date; expanded: boolean; onToggleOpen: () => void }) {
  const { setTaskDone, toggleItem, addItem, deleteItem, deleteTask } = useStore()
  const [newItem, setNewItem] = useState('')
  const items = task.items ?? []
  const doneItems = items.filter((i) => i.done).length
  const dl = deadlineLabel(task.deadline, now)
  const deadline = fromDayKey(task.deadline)

  const toggleTask = () => {
    if (task.done) setTaskDone(task.id, false)
    else completeTask(task.id, `✓ ${task.title}`)
  }

  const toggle = (itemId: string) => {
    const item = items.find((i) => i.id === itemId)!
    toggleItem(task.id, itemId)
    // last open item checked → the whole task is done
    if (!item.done && !task.done && doneItems + 1 === items.length) {
      completeTask(task.id, `🎉 סיימת את "${task.title}"`)
    } else if (!item.done) {
      // a question done: its blocks go and the rest is re-arranged
      const summary = rearrange()
      if (summary) toast(`✓ ${item.text} · ${summary}`, 6000)
    }
  }

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!newItem.trim()) return
    addItem(task.id, newItem.trim())
    if (task.done) setTaskDone(task.id, false)
    setNewItem('')
  }

  return (
    <li className={'check-row' + (task.done ? ' done' : '') + ` dl-${dl.level}`}>
      <div className="check-head">
        <Check checked={task.done} onClick={toggleTask} label={`סמן ${task.title}`} />
        <button className="check-main" onClick={onToggleOpen}>
          <span className="strike title">{task.title}</span>
          <span className="meta">
            {task.course && <span className="course">{task.course}</span>}
            <span className={'when ' + (task.done ? '' : dl.level)}>
              {task.done ? `${dayName(deadline)} ${fmtDate(deadline)}` : `${dl.text} · ${dayName(deadline)} ${fmtDate(deadline)}`}
            </span>
            {items.length > 0 && (
              <span className="sub-count">
                {doneItems}/{items.length}
              </span>
            )}
          </span>
          {items.length > 0 && !task.done && <Progress value={doneItems / items.length} />}
        </button>
        <span className={'chev' + (expanded ? ' open' : '')}>‹</span>
      </div>

      {expanded && (
        <div className="check-body">
          <ul>
            {items.map((i) => (
              <li key={i.id} className={'sub-row' + (i.done ? ' done' : '')}>
                <Check checked={i.done} onClick={() => toggle(i.id)} label={`סמן ${i.text}`} />
                <span className="sub-text">
                  <span className="strike">{i.text}</span>
                </span>
                <button className="x" onClick={() => deleteItem(task.id, i.id)} aria-label="מחק">
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <form className="add-sub" onSubmit={add}>
            <input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="+ הוסף שלב (למשל: שאלה 4)" />
          </form>
          <div className="actions">
            {!task.done && (
              <button className="btn primary sm" onClick={() => scheduleTask(task.id)}>
                שבץ בלוקי עבודה ({task.estimateHours} ש׳)
              </button>
            )}
            <button
              className="btn ghost sm danger-text"
              onClick={() => {
                if (confirmDelete(task.title)) deleteTask(task.id)
              }}
            >
              מחק משימה
            </button>
          </div>
        </div>
      )}
    </li>
  )
}

// a light inline confirm without browser dialogs: second tap within 3s deletes
let armed: { title: string; until: number } | null = null
function confirmDelete(title: string) {
  if (armed && armed.title === title && armed.until > Date.now()) {
    armed = null
    return true
  }
  armed = { title, until: Date.now() + 3000 }
  toast('לחץ שוב כדי למחוק', 3000)
  return false
}

function QuickAdd() {
  const addTask = useStore((s) => s.addTask)
  const [title, setTitle] = useState('')
  const [deadline, setDeadline] = useState(format(addDays(new Date(), 7), 'yyyy-MM-dd'))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    addTask({ title: title.trim(), deadline, estimateHours: 2, sessionMinutes: 60, bufferDays: 1, category: 'study' })
    setTitle('')
  }

  return (
    <form className="quick-add card" onSubmit={submit}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="משימה חדשה…" />
      <DateField value={deadline} onChange={setDeadline} label="דדליין" />
      <button className="btn primary sm" type="submit" aria-label="הוסף">
        +
      </button>
    </form>
  )
}

function PasteSheet({ onClose }: { onClose: () => void }) {
  const importTasks = useStore((s) => s.importTasks)
  const [text, setText] = useState('')
  const [added, setAdded] = useState<string[] | null>(null)

  const run = () => {
    try {
      const r = importTasks(text)
      setAdded(r.added)
      toast(`נוספו ${r.added.length} משימות${r.updated ? `, עודכנו ${r.updated}` : ''}`)
    } catch (e) {
      toast((e as Error).message, 7000)
    }
  }

  return (
    <Modal title="הדבק משימות מ-Claude" onClose={onClose}>
      {added === null ? (
        <div className="form">
          <p className="small muted">
            כששולחים ל-Claude תרגיל בית, הוא מחזיר בלוק JSON. מעתיקים אותו לכאן. משימה שכבר קיימת (אותו קורס ושם) מתעדכנת ולא נוצרת כפולה.
          </p>
          <textarea dir="ltr" className="mono" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder='{"tasks":[...]}' />
          <div className="actions">
            <button className="btn primary" disabled={!text.trim()} onClick={run}>
              ייבא
            </button>
          </div>
        </div>
      ) : (
        <div className="form">
          <p>{added.length ? 'לשבץ עכשיו בלוקי עבודה למשימות החדשות?' : 'המשימות עודכנו.'}</p>
          <div className="actions">
            {added.length > 0 && (
              <button
                className="btn primary"
                onClick={() => {
                  const n = added.map((id) => scheduleTask(id, true)).reduce((a, b) => a + b, 0)
                  toast(`שובצו ${n} בלוקי עבודה. אפשר לראות אותם במסך "שבוע"`)
                  onClose()
                }}
              >
                כן, שבץ
              </button>
            )}
            <button className="btn ghost" onClick={onClose}>
              {added.length ? 'לא עכשיו' : 'סגור'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
