// 15.12 evening: two new homeworks.
//  • Software Verification HW3 (due Tue 29.12), his part alone: Q1, Q2, Q3; then merge with the partner.
//  • Parallel Programming HW2 (due Mon 4.1), with the partner on Zoom; Zoom times not set yet, so the
//    blocks are tentative ("זום (זמני)") until he tells me when.
// Blocks are placed by the re-arranging rules; the Zoom ones are then labelled (and so stay put).
import { randomUUID } from 'node:crypto'
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-15-sv3-cdp2',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const now = new Date().toISOString()
    const addTask = (t, parts) => {
      const task = { id: randomUUID(), sessionMinutes: 120, bufferDays: 1, category: 'study', done: false, createdAt: now, ...t,
        items: parts.map(([text]) => ({ id: randomUUID(), text, done: false })) }
      data.tasks.push(task)
      for (const [, title, day, min] of parts) {
        if (!title) continue
        const start = at(day, '12:00')
        data.blocks.push({ id: randomUUID(), title, start, end: new Date(Date.parse(start) + min * 60_000).toISOString(), category: 'study', status: 'planned', taskId: task.id })
      }
      return task
    }
    const sv = addTask({ title: 'תרגיל 3 – החלק שלי (שאלות 1–3)', course: 'מבוא לאימות תוכנה', deadline: '2026-12-29', estimateHours: 7 }, [
      ['שאלה 1 (סעיפים א–ב) – ציורי BDD', '📚 אימות תוכנה ת3 – שאלה 1 (ציורי BDD)', '2026-12-21', 90],
      ['שאלה 2 (סעיפים א–ג) – הוכח/הפרך', '📚 אימות תוכנה ת3 – שאלה 2 (הוכח/הפרך)', '2026-12-22', 120],
      ['שאלה 3 – אלגוריתם סימבולי ל-EB p', '📚 אימות תוכנה ת3 – שאלה 3 (אלגוריתם EB p)', '2026-12-24', 120],
      ['הקלדה ושליחה לשותף', '📤 אימות תוכנה ת3 – הקלדה ושליחה לשותף', '2026-12-27', 60],
      ['איחוד עם השותף והגשה', '📤 אימות תוכנה ת3 – איחוד עם השותף והגשה', '2026-12-28', 60],
    ])
    const cdp = addTask({ title: 'תרגיל 2 – אוגמנטציה, תור מקבילי, קורלציה (בזוג)', course: 'תכנות מקבילי ומבוזר', deadline: '2027-01-04', estimateHours: 11 }, [
      ['חלק א׳ – Worker (אוגמנטציה)', '💻 תכנות מקבילי ת2 – חלק א׳ – Worker (אוגמנטציה)', '2026-12-24', 150],
      ['חלק א׳ – IPNeuralNetwork + ניסויים', '💻 תכנות מקבילי ת2 – חלק א׳ – IPNeuralNetwork + ניסויים', '2026-12-27', 150],
      ['חלק ב׳ – MyQueue', '💻 תכנות מקבילי ת2 – חלקים ב׳–ג׳ – תור מקבילי וקורלציה', '2026-12-29', 180],
      ['חלק ג׳ – קורלציה (numba + GPU)', null, null, 0],
      ['חלק ד׳ – Sobel + תוצאות לדוח', '💻 תכנות מקבילי ת2 – חלק ד׳ – Sobel', '2026-12-30', 90],
      ['דוח והגשה', '📤 תכנות מקבילי ת2 – דוח והגשה', '2026-12-31', 90],
    ])
    const r = replan(data.blocks, data.busy ?? [], data.tasks, data.settings, new Date())
    data.blocks = r.blocks
    if (r.unplaced.length) out.push(`no room: ${r.unplaced.join(', ')}`)
    out.push(`moved others: ${r.moved}`)
    for (const b of data.blocks) if (b.taskId === cdp.id && !b.title.includes('הגשה')) b.title += ' · זום (זמני)'
    for (const t of [sv, cdp])
      for (const b of data.blocks.filter((x) => x.taskId === t.id).sort((p, q) => p.start.localeCompare(q.start)))
        out.push(`${localDay(b.start).slice(5)} ${new Date(b.start).toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short' })} ${hm(b.start)}–${hm(b.end)} ${b.title}`)
    return out
  },
}
