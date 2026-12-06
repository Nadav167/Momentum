// 6.12: weekly Parallel Programming lecture catch-up, Thursdays 10:00–12:00 (pinned), then re-arranging
// so nothing else overlaps it.
import { randomUUID } from 'node:crypto'
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()
const TITLE = '🎧 השלמת הרצאה – תכנות מקבילי ומבוזר'

export default {
  id: '2026-12-06-parallel-thu',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const days = []
    for (let d = new Date('2026-12-10T12:00:00+02:00'); d <= new Date('2027-01-28T12:00:00+02:00'); d = new Date(d.getTime() + 7 * 86_400_000))
      days.push(localDay(d.toISOString()))
    for (const day of days) {
      if (data.blocks.some((b) => localDay(b.start) === day && b.title === TITLE)) continue
      data.blocks.push({ id: randomUUID(), title: TITLE, start: at(day, '10:00'), end: at(day, '12:00'), category: 'study', status: 'planned', pinned: true })
    }
    out.push(`added Thursdays ${days[0].slice(5)}…${days.at(-1).slice(5)}`)
    // anything overlapping (fixed things are only reported)
    for (const day of days)
      for (const b of [...data.blocks, ...(data.busy ?? [])])
        if (b.title !== TITLE && localDay(b.start) === day && Date.parse(b.start) < Date.parse(at(day, '12:00')) && Date.parse(b.end) > Date.parse(at(day, '10:00')))
          out.push(`overlap ${day.slice(5)} ${hm(b.start)} ${b.title}${b.taskId && !b.pinned ? ' (will move)' : ''}`)
    const before = new Map(data.blocks.map((b) => [b.id, b.start]))
    const r = replan(data.blocks, data.busy ?? [], data.tasks ?? [], data.settings, new Date())
    for (const b of r.blocks) if (before.get(b.id) && before.get(b.id) !== b.start) out.push(`moved ${localDay(before.get(b.id)).slice(5)} ${hm(before.get(b.id))} → ${localDay(b.start).slice(5)} ${hm(b.start)} ${b.title}`)
    data.blocks = r.blocks
    return out
  },
}
