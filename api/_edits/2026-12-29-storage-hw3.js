// 29.12: Storage Systems HW3 – LSM trees and vector indexes (alone, like HW2), due Tue 12.1.2027 23:59.
import { randomUUID } from 'node:crypto'
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-29-storage-hw3',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const parts = [
      ['שאלה 1 – עץ LSM (גודל, עדכונים, WAL, הסתברויות חיפוש)', '📚 מערכות אחסון תרגיל 3 – שאלה 1 (LSM)', '2027-01-07', 150],
      ['שאלה 2 – KANN ו-recall', '📚 מערכות אחסון תרגיל 3 – שאלה 2 (recall@k)', '2027-01-08', 60],
      ['שאלה 3 – DiskANN (RAM/SSD, גודל האינדקס)', '📚 מערכות אחסון תרגיל 3 – שאלה 3 (DiskANN)', '2027-01-09', 120],
      ['הקלדה והגשה (PDF)', '📤 מערכות אחסון תרגיל 3 – הקלדה והגשה', '2027-01-10', 90],
    ]
    const task = {
      id: randomUUID(), title: 'תרגיל 3 – עצי LSM ואינדקסים וקטוריים (לבד)', course: 'מערכות אחסון מידע', deadline: '2027-01-12',
      estimateHours: 8, sessionMinutes: 120, bufferDays: 1, category: 'study', done: false, createdAt: new Date().toISOString(),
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
