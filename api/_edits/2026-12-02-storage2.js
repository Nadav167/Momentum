// 2.12 night: ML wet Zoom set for Sun 6.12 10:30–13:30; Storage Systems HW2 (sorting, B+ trees, hashing;
// alone, due Wed 23.12) starts tomorrow. IP dry 2: whatever he didn't finish tonight goes to Thursday.
import { randomUUID } from 'node:crypto'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()
const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })

export default {
  id: '2026-12-02-storage2',
  run(data, { localDay }) {
    const out = []
    const uid = () => randomUUID()
    const byTitle = (s) => data.tasks.find((t) => t.title.includes(s))
    const on = (day) => data.blocks.filter((b) => localDay(b.start) === day)
    const add = (day, from, to, title, task) => {
      data.blocks.push({ id: uid(), title, start: at(day, from), end: at(day, to), category: 'study', status: 'planned', ...(task && { taskId: task.id }) })
      out.push(`+ ${day.slice(5)} ${from}–${to} ${title}`)
    }
    const move = (b, day, from, to, title) => {
      Object.assign(b, { start: at(day, from), end: at(day, to) }, title && { title })
      out.push(`→ ${day.slice(5)} ${from}–${to} ${b.title}`)
    }

    // the new task
    const now = new Date().toISOString()
    const items = [
      'שאלה 1 – מיון (א–ו)',
      'שאלה 2 – עצי B+ (א–ג)',
      'שאלה 2 – עצי B+ (ד–ו)',
      'שאלה 3 – ערבול ו-Bloom filter (א–ו)',
      'הקלדה עם נימוקים',
      'הגשת PDF',
    ].map((text) => ({ id: uid(), text, done: false }))
    const st2 = {
      id: uid(), title: 'תרגיל 2 – מיון, עצים, ערבול', course: 'מערכות אחסון מידע', deadline: '2026-12-23',
      estimateHours: 8, sessionMinutes: 120, bufferDays: 1, category: 'study', done: false, createdAt: now, items,
    }
    data.tasks.push(st2)
    out.push('+ task storage HW2')

    // what IP dry 2 has left from tonight
    const ip = byTitle('יבש 2 – החצי שלי')
    const left = (ip?.items ?? []).filter((i) => !i.done && (i.text === 'שאלה 1' || i.text.startsWith('שאלה 3'))).map((i) => i.text)
    out.push(`IP: ${(ip?.items ?? []).map((i) => (i.done ? '✓' : '·') + i.text).join(', ')}`)

    // Thursday 3.12
    const thu = on('2026-12-03')
    const typing = thu.find((b) => b.taskId === ip?.id && b.title.includes('הקלדה'))
    if (left.length && typing) {
      typing.title = `📚 עיבוד תמונות יבש 2 – השלמת ${left.join(' ו')}`
      out.push(`Thu 13:00 → finish ${left.join(', ')}`)
      const sun = on('2026-12-06').find((b) => b.taskId === ip?.id)
      if (sun) move(sun, '2026-12-06', '18:00', '20:00', '📤 עיבוד תמונות יבש 2 – הקלדה, איחוד עם השותף והגשה')
    }
    const sv = byTitle('שאלות 1 ו-4')
    const svThu = thu.find((b) => b.taskId === sv?.id)
    if (svThu) move(svThu, '2026-12-04', '14:00', '16:00')
    add('2026-12-03', '15:00', '17:30', '📚 אחסון מידע ת2 – שאלה 1 (מיון)', st2)

    // Sunday 6.12: Zoom for ML wet; the storage recording moves to Saturday
    const rec = on('2026-12-06').find((b) => b.title.includes('אחסון מידע') && b.title.includes('הקלטה'))
    if (rec) move(rec, '2026-12-05', '14:00', '17:00')
    const mlWet = data.tasks.find((t) => t.course === 'מבוא ללמידת מכונה' && t.title.includes('רטוב'))
    add('2026-12-06', '10:30', '13:30', '💻 למידת מכונה רטוב 1 – זום עם השותף', mlWet)
    const zoomItem = mlWet?.items?.find((i) => i.text.startsWith('לקבוע זום'))
    if (zoomItem) zoomItem.done = true

    // the rest of storage HW2
    add('2026-12-09', '19:45', '21:45', '📚 אחסון מידע ת2 – שאלה 2 (עצי B+) א–ג', st2)
    add('2026-12-13', '18:00', '20:00', '📚 אחסון מידע ת2 – שאלה 2 (עצי B+) ד–ו', st2)
    add('2026-12-14', '11:00', '13:30', '📚 אחסון מידע ת2 – שאלה 3 (ערבול) א–ג', st2)
    add('2026-12-14', '14:30', '16:00', '📚 אחסון מידע ת2 – שאלה 3 (Bloom filter) ד–ו', st2)
    add('2026-12-17', '10:00', '12:30', '✍️ אחסון מידע ת2 – הקלדה עם נימוקים', st2)
    add('2026-12-22', '19:00', '21:00', '📤 אחסון מידע ת2 – השלמות והגשת PDF', st2)

    out.push('Thu: ' + on('2026-12-03').sort((a, b) => (a.start < b.start ? -1 : 1)).map((b) => `${hm(b.start)} ${b.title}`).join(' | '))
    return out
  },
}
