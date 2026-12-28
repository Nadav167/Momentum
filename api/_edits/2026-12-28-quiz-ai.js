// 28.12: Image Processing quiz on Tue 5.1 (30%; material through image compression; 4 pages of notes allowed)
// and the AI-project progress presentation on Wed 6.1 (25%; 3–4 slides). Prep blocks are placed by the
// re-arranging rules (homework moves around them, still before its deadlines), then pinned.
import { randomUUID } from 'node:crypto'
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-28-quiz-ai',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const now = new Date().toISOString()
    const addTask = (t, items, blocks, category) => {
      const task = { id: randomUUID(), sessionMinutes: 120, bufferDays: 0, category, done: false, createdAt: now, ...t,
        items: items.map((text) => ({ id: randomUUID(), text, done: false })) }
      data.tasks.push(task)
      for (const [title, day, min] of blocks) {
        const start = at(day, '12:00')
        data.blocks.push({ id: randomUUID(), title, start, end: new Date(Date.parse(start) + min * 60_000).toISOString(), category, status: 'planned', taskId: task.id })
      }
      return task
    }
    const quiz = addTask(
      { title: 'הכנה לבוחן (5.1, 30%) – כל החומר עד דחיסה', course: 'עיבוד תמונות דיגיטלי', deadline: '2027-01-04', estimateHours: 12 },
      ['לשלוח ל-Claude הרצאות, תרגולים ושני הבחנים לדוגמה', 'בוחן לדוגמה 1 בתנאי מבחן', 'דף עזר 1 (דו-צדדי)', 'דף עזר 2 (דו-צדדי)',
        'בוחן לדוגמה 2 בתנאי מבחן', 'בוחן תרגול 1 (מ-Claude)', 'בוחן תרגול 2 (מ-Claude)', 'חזרה על טעויות וסגירת דפי העזר'],
      [
        ['📝 בוחן עיבוד תמונות – בוחן לדוגמה 1 בתנאי מבחן', '2026-12-30', 120],
        ['📝 בוחן עיבוד תמונות – דף עזר 1', '2027-01-01', 150],
        ['📝 בוחן עיבוד תמונות – דף עזר 2 + בוחן לדוגמה 2', '2027-01-02', 180],
        ['📝 בוחן עיבוד תמונות – בוחן תרגול 1', '2027-01-03', 120],
        ['📝 בוחן עיבוד תמונות – בוחן תרגול 2 + חזרה על טעויות', '2027-01-04', 180],
      ],
      'study',
    )
    const ai = addTask(
      { title: 'הצגת התקדמות (6.1, 25%) – מודל הייצור', course: 'פרויקט בבינה מלאכותית', deadline: '2027-01-05', estimateHours: 8 },
      ['המשך עבודה על מודל הייצור', 'לסכם תוצאות וגרפים להצגה', 'מצגת 3–4 שקופיות', 'חזרה על ההצגה בקול, עם טיימר'],
      [
        ['🤖 פרויקט בבינה – המשך עבודה על מודל הייצור', '2027-01-01', 150],
        ['🤖 פרויקט בבינה – המשך עבודה + תוצאות וגרפים להצגה', '2027-01-02', 150],
        ['🤖 פרויקט בבינה – מצגת 3–4 שקופיות', '2027-01-05', 120],
        ['🤖 פרויקט בבינה – חזרה על ההצגה', '2027-01-05', 60],
      ],
      'project',
    )
    const r = replan(data.blocks, data.busy ?? [], data.tasks, data.settings, new Date())
    data.blocks = r.blocks
    if (r.unplaced.length) out.push(`no room: ${r.unplaced.join(', ')}`)
    out.push(`moved others: ${r.moved}`)
    for (const t of [quiz, ai])
      for (const b of data.blocks.filter((x) => x.taskId === t.id).sort((p, q) => p.start.localeCompare(q.start))) {
        b.pinned = true
        out.push(`${localDay(b.start).slice(5)} ${new Date(b.start).toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short' })} ${hm(b.start)}–${hm(b.end)} ${b.title}`)
      }
    // what the days 29.12–6.1 look like now (homework only), to report
    for (const b of data.blocks.filter((x) => x.taskId && ![quiz.id, ai.id].includes(x.taskId) && x.status === 'planned' && localDay(x.start) >= '2026-12-29' && localDay(x.start) <= '2027-01-10').sort((p, q) => p.start.localeCompare(q.start)))
      out.push(`  · ${localDay(b.start).slice(5)} ${hm(b.start)}–${hm(b.end)} ${b.title}`)
    return out
  },
}
