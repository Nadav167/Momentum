// 29.12: Software Verification HW4 (k-induction, BMC), due Tue 12.1.2027 23:59; split with the partner,
// his half: Q1 and Q3.
import { randomUUID } from 'node:crypto'
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-29-sv-hw4',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const parts = [
      ['שאלה 1 – k-induction על המבנה הקריפקי (AGp, AGq, AGr)', '📚 אימות תוכנה תרגיל 4 – שאלה 1 (k-induction)', '2027-01-07', 90],
      ['שאלה 3 – אלגוריתם BMC ל-A(p U q) + הוכחת נכונות', '📚 אימות תוכנה תרגיל 4 – שאלה 3 (BMC ל-A(p U q))', '2027-01-08', 150],
      ['הקלדה ושליחה לשותף', '📤 אימות תוכנה תרגיל 4 – הקלדה ושליחה לשותף', '2027-01-09', 60],
      ['איחוד עם השותף והגשה', '📤 אימות תוכנה תרגיל 4 – איחוד עם השותף והגשה', '2027-01-11', 45],
    ]
    const task = {
      id: randomUUID(), title: 'תרגיל 4 – החצי שלי (שאלות 1 ו-3)', course: 'מבוא לאימות תוכנה', deadline: '2027-01-12',
      estimateHours: 6, sessionMinutes: 120, bufferDays: 1, category: 'study', done: false, createdAt: new Date().toISOString(),
      items: parts.map(([text]) => ({ id: randomUUID(), text, done: false })),
    }
    data.tasks.push(task)
    for (const [, title, day, min] of parts) {
      const start = at(day, '12:00')
      data.blocks.push({ id: randomUUID(), title, start, end: new Date(Date.parse(start) + min * 60_000).toISOString(), category: 'study', status: 'planned', taskId: task.id })
    }
    const r = replan(data.blocks, data.busy ?? [], data.tasks, data.settings, new Date())
    data.blocks = r.blocks
    if (r.unplaced.length) out.push(`no room: ${r.unplaced.join(', ')}`)
    out.push(`moved others: ${r.moved}, removed ${r.removed}`)
    for (const b of data.blocks.filter((x) => x.taskId === task.id).sort((p, q) => p.start.localeCompare(q.start)))
      out.push(`${localDay(b.start).slice(5)} ${new Date(b.start).toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short' })} ${hm(b.start)}–${hm(b.end)} ${b.title}`)
    return out
  },
}
