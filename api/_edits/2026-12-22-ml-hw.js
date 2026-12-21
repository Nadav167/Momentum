// 22.12: two Machine Learning homeworks.
//  • Major HW2 (wet) – model selection: with the partner on Zoom, due Sun 10.1.2027 23:59. Zoom times not set
//    yet → tentative blocks, labelled "זום (זמני)" after placing.
//  • Dry HW3 – SVM, optimization, PAC: alone, due 10.1.2027 23:59 (the PDF says "Thursday", but 10.1.27 is a Sunday).
import { randomUUID } from 'node:crypto'
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-22-ml-hw',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const now = new Date().toISOString()
    const addTask = (t, items, blocks) => {
      const task = { id: randomUUID(), sessionMinutes: 120, bufferDays: 1, category: 'study', done: false, createdAt: now, ...t,
        items: items.map((text) => ({ id: randomUUID(), text, done: false })) }
      data.tasks.push(task)
      for (const [title, day, min] of blocks) {
        const start = at(day, '12:00')
        data.blocks.push({ id: randomUUID(), title, start, end: new Date(Date.parse(start) + min * 60_000).toISOString(), category: 'study', status: 'planned', taskId: task.id })
      }
      return task
    }
    const wet = addTask(
      { title: 'רטוב 2 (Major HW2) – בחירת מודלים (בזוג)', course: 'מבוא ללמידת מכונה', deadline: '2027-01-10', estimateHours: 17 },
      ['שאלות 1–4 – k-NN ובחירת k', 'שאלות 5–8 – עצי החלטה ו-Grid search', 'שאלות 9–10 – מימוש SoftSVM ובדיקת גרדיאנטים',
        'שאלות 11–12 – מיפוי פולינומי ו-Pipeline', 'שאלה 13 – קרנלים (תיאורטי)', 'שאלות 14–16 – RBF', 'דוח והגשה'],
      [
        ['💻 למידת מכונה רטוב 2 – שאלות 1–4 (k-NN)', '2026-12-28', 150],
        ['💻 למידת מכונה רטוב 2 – שאלות 5–8 (עצי החלטה)', '2026-12-31', 180],
        ['💻 למידת מכונה רטוב 2 – שאלות 9–10 (מימוש SoftSVM)', '2027-01-03', 180],
        ['💻 למידת מכונה רטוב 2 – שאלות 11–12 (פולינום + Pipeline)', '2027-01-04', 150],
        ['💻 למידת מכונה רטוב 2 – שאלה 13 (קרנלים)', '2027-01-05', 120],
        ['💻 למידת מכונה רטוב 2 – שאלות 14–16 (RBF)', '2027-01-06', 120],
        ['📤 למידת מכונה רטוב 2 – דוח והגשה', '2027-01-08', 120],
      ],
    )
    const dry = addTask(
      { title: 'יבש 3 – SVM, אופטימיזציה ו-PAC (לבד)', course: 'מבוא ללמידת מכונה', deadline: '2027-01-10', estimateHours: 9 },
      ['שאלה 1 – Hard-SVM', 'שאלה 2 – קמירות Soft-SVM', 'שאלה 3 – פולינומים ו-VCdim', 'שאלה 4 – מכפלת קרנלים',
        'שאלה 5 – קרנל גאוסי', 'שאלה 6 – הרכבת פונקציות קמורות', 'שאלה 7 – PAC', 'הקלדה והגשה'],
      [
        ['📚 למידת מכונה יבש 3 – שאלה 1 (Hard-SVM)', '2026-12-30', 90],
        ['📚 למידת מכונה יבש 3 – שאלות 2–3 (קמירות, VCdim)', '2027-01-01', 150],
        ['📚 למידת מכונה יבש 3 – שאלות 4–5 (קרנלים)', '2027-01-05', 120],
        ['📚 למידת מכונה יבש 3 – שאלות 6–7 (קמירות, PAC)', '2027-01-06', 90],
        ['📤 למידת מכונה יבש 3 – הקלדה והגשה', '2027-01-07', 120],
      ],
    )
    const r = replan(data.blocks, data.busy ?? [], data.tasks, data.settings, new Date())
    data.blocks = r.blocks
    if (r.unplaced.length) out.push(`no room: ${r.unplaced.join(', ')}`)
    out.push(`moved others: ${r.moved}`)
    for (const b of data.blocks) if (b.taskId === wet.id && !b.title.includes('הגשה')) b.title += ' · זום (זמני)'
    for (const t of [dry, wet])
      for (const b of data.blocks.filter((x) => x.taskId === t.id).sort((p, q) => p.start.localeCompare(q.start)))
        out.push(`${localDay(b.start).slice(5)} ${new Date(b.start).toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short' })} ${hm(b.start)}–${hm(b.end)} ${b.title}`)
    return out
  },
}
