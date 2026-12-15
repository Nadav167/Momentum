// 15.12: Image Processing dry HW3 (due Sat 26.12 23:59), split with the partner; his half: Q1 part A
// (sampling, א–ד) and all of Q2. New checklist task + blocks, placed by the re-arranging rules.
import { randomUUID } from 'node:crypto'
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-15-ip-dry3',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const now = new Date().toISOString()
    const parts = [
      // [checklist item, block title, tentative day, minutes]
      ['שאלה 1 (חלק א׳) – דגימה, סעיפים א–ד', '📚 עיבוד תמונות יבש 3 – שאלה 1 (חלק א׳)', '2026-12-16', 120],
      ['שאלה 2 (סעיפים א–ב)', '📚 עיבוד תמונות יבש 3 – שאלה 2 א–ב', '2026-12-17', 120],
      ['שאלה 2 (סעיפים ג–ד)', '📚 עיבוד תמונות יבש 3 – שאלה 2 ג–ד', '2026-12-21', 120],
      ['שאלה 2 (סעיף ה׳)', '📚 עיבוד תמונות יבש 3 – שאלה 2 (סעיף ה׳)', '2026-12-22', 90],
      ['הקלדה ושליחה לשותף', '📤 עיבוד תמונות יבש 3 – הקלדה ושליחה לשותף', '2026-12-23', 90],
      ['איחוד עם השותף והגשה', '📤 עיבוד תמונות יבש 3 – איחוד עם השותף והגשה', '2026-12-24', 60],
    ]
    const task = {
      id: randomUUID(),
      title: 'יבש 3 – החצי שלי (שאלה 1 חלק א׳, שאלה 2)',
      course: 'עיבוד תמונות דיגיטלי',
      deadline: '2026-12-26',
      estimateHours: 8,
      sessionMinutes: 120,
      bufferDays: 1,
      category: 'study',
      done: false,
      createdAt: now,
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
    out.push(`moved others: ${r.moved}`)
    for (const b of data.blocks.filter((x) => x.taskId === task.id).sort((p, q) => p.start.localeCompare(q.start)))
      out.push(`${localDay(b.start).slice(5)} ${new Date(b.start).toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short' })} ${hm(b.start)}–${hm(b.end)} ${b.title}`)
    return out
  },
}
