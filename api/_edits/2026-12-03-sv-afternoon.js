// 3.12 afternoon: IP dry 2 is finished; lunch until 16:30; then Software Verification Q1 (moved up from
// Friday) and catching up on 2 lectures + a tutorial until free time. Storage HW2 Q1 moves to Friday.
import { randomUUID } from 'node:crypto'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-03-sv-afternoon',
  run(data, { localDay }) {
    const out = []
    const byTitle = (s) => data.tasks.find((t) => t.title.includes(s))
    const on = (day) => data.blocks.filter((b) => localDay(b.start) === day)
    const move = (b, day, from, to) => {
      if (!b) return
      Object.assign(b, { start: at(day, from), end: at(day, to), status: 'planned' })
      out.push(`→ ${day.slice(5)} ${from}–${to} ${b.title}`)
    }

    const ip = byTitle('יבש 2 – החצי שלי')
    out.push(`IP: done=${ip?.done} ${(ip?.items ?? []).map((i) => (i.done ? '✓' : '·') + i.text).join(', ')}`)
    const sv = byTitle('שאלות 1 ו-4')
    const st2 = byTitle('מיון, עצים, ערבול')

    // storage HW2 Q1: today 14:00 → Friday after the treadmill
    const stToday = on('2026-12-03').find((b) => b.taskId === st2?.id)
    const svFri = on('2026-12-04').find((b) => b.taskId === sv?.id)
    move(svFri, '2026-12-03', '16:30', '18:30')
    move(stToday, '2026-12-04', '13:00', '15:30')

    // the rest of today
    data.blocks.push({
      id: randomUUID(),
      title: '🎧 אימות תוכנה – השלמת 2 הרצאות + תרגול',
      start: at('2026-12-03', '18:30'),
      end: at('2026-12-03', '22:00'),
      category: 'study',
      status: 'planned',
    })
    out.push('+ 03 18:30–22:00 SV catch-up (2 lectures + tutorial)')
    return out
  },
}
