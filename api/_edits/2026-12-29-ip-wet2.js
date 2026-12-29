// 29.12: Image Processing computer exercise 2 (wet), with the partner on Zoom, due Sat 23.1.2027 23:59.
// Zoom times not set yet → tentative blocks, labelled "זום (זמני)" after placing. Placed after the quiz (5.1).
import { randomUUID } from 'node:crypto'
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-29-ip-wet2',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const items = [
      'שאלה 1 – חידוד תמונות (מסנן הלפלסיאן, מלח-פלפל ורעש פואסוני)',
      'שאלה 2 – קוונטיזציה וקטורית לווידאו (k-means, חלוקה אופטימלית)',
      'שאלה 3 – דגימה ושחזור (סינוסים, Baboon, בוב ספוג)',
      'שאלה 4 – דחיסה (Huffman, קידוד הפרשים: עמודות/זיגזג/הילברט)',
      'שאלה 5 – שחזור תמונות (L2 ו-TV)',
      'דוח, readme, ZIP והגשה',
    ]
    const blocks = [
      ['💻 עיבוד תמונות רטוב 2 – שאלה 1 (חידוד)', '2027-01-10', 150],
      ['💻 עיבוד תמונות רטוב 2 – שאלה 2 (קוונטיזציה וקטורית, חלק א)', '2027-01-11', 180],
      ['💻 עיבוד תמונות רטוב 2 – שאלה 2 (חלוקת הווידאו, חלק ב)', '2027-01-12', 150],
      ['💻 עיבוד תמונות רטוב 2 – שאלה 3 (דגימה, חלק א)', '2027-01-13', 150],
      ['💻 עיבוד תמונות רטוב 2 – שאלה 3 (Baboon ובוב ספוג)', '2027-01-15', 120],
      ['💻 עיבוד תמונות רטוב 2 – שאלה 4 (Huffman והפרשים)', '2027-01-16', 180],
      ['💻 עיבוד תמונות רטוב 2 – שאלה 5 (שחזור L2)', '2027-01-17', 120],
      ['💻 עיבוד תמונות רטוב 2 – שאלה 5 (שחזור TV)', '2027-01-18', 150],
      ['📤 עיבוד תמונות רטוב 2 – דוח, ZIP והגשה', '2027-01-20', 120],
    ]
    const task = {
      id: randomUUID(), title: 'רטוב 2 (תרגיל מחשב 2) – בזוג בזום', course: 'עיבוד תמונות דיגיטלי', deadline: '2027-01-23',
      estimateHours: 23, sessionMinutes: 150, bufferDays: 1, category: 'study', done: false, createdAt: new Date().toISOString(),
      items: items.map((text) => ({ id: randomUUID(), text, done: false })),
    }
    data.tasks.push(task)
    for (const [title, day, min] of blocks) {
      const start = at(day, '12:00')
      data.blocks.push({ id: randomUUID(), title, start, end: new Date(Date.parse(start) + min * 60_000).toISOString(), category: 'study', status: 'planned', taskId: task.id })
    }
    const r = replan(data.blocks, data.busy ?? [], data.tasks, data.settings, new Date())
    data.blocks = r.blocks
    if (r.unplaced.length) out.push(`no room: ${r.unplaced.join(', ')}`)
    out.push(`moved others: ${r.moved}, removed ${r.removed}`)
    for (const b of data.blocks) if (b.taskId === task.id && !b.title.includes('הגשה')) b.title += ' · זום (זמני)'
    for (const b of data.blocks.filter((x) => x.taskId === task.id).sort((p, q) => p.start.localeCompare(q.start)))
      out.push(`${localDay(b.start).slice(5)} ${new Date(b.start).toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short' })} ${hm(b.start)}–${hm(b.end)} ${b.title}`)
    return out
  },
}
