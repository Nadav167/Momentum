// 29.12: from now on the Parallel Programming catch-ups are on Monday: lecture recording 10:00–12:00 (was Thu),
// tutorial recording right after it, 12:00–13:00 (was Tue 13:30). Only weeks whose Monday is still ahead move
// (this week's Thu 31.12 stays). A pinned block that now clashes (Mon 4.1 practice quiz) starts after them.
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()
const LECT = '🎧 השלמת הרצאה – תכנות מקבילי ומבוזר'
const TUT = '🎧 תרגול – תכנות מקבילי ומבוזר (הקלטה)'

export default {
  id: '2026-12-29-pp-monday',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const now = Date.now()
    const shiftDay = (day, n) => localDay(new Date(Date.parse(`${day}T12:00:00+02:00`) + n * 86_400_000).toISOString())
    const mondays = new Set()
    for (const b of data.blocks) {
      if (Date.parse(b.end) <= now) continue
      let mon = null, s, e
      if (b.title === LECT) { mon = shiftDay(localDay(b.start), -3); s = '10:00'; e = '12:00' }
      else if (b.title === TUT) { mon = shiftDay(localDay(b.start), -1); s = '12:00'; e = '13:00' }
      if (!mon || Date.parse(at(mon, s)) <= now) continue
      out.push(`${b.title.includes('הרצאה') ? 'lecture' : 'tutorial'} ${localDay(b.start).slice(5)} ${hm(b.start)} → ${mon.slice(5)} ${s}–${e}`)
      b.start = at(mon, s); b.end = at(mon, e); b.pinned = true
      mondays.add(mon)
    }
    // pinned non-recording blocks clashing with 10:00–13:00 on those Mondays start at 13:00 instead
    for (const mon of mondays) {
      const lo = Date.parse(at(mon, '10:00')), hi = Date.parse(at(mon, '13:00'))
      for (const b of data.blocks)
        if (b.pinned && b.title !== LECT && b.title !== TUT && Date.parse(b.start) < hi && Date.parse(b.end) > lo) {
          const dur = Date.parse(b.end) - Date.parse(b.start)
          out.push(`clash moved: ${mon.slice(5)} ${hm(b.start)} → 13:00 ${b.title}`)
          b.start = new Date(hi).toISOString(); b.end = new Date(hi + dur).toISOString()
        }
    }
    const before = new Map(data.blocks.map((b) => [b.id, b.start]))
    const r = replan(data.blocks, data.busy ?? [], data.tasks ?? [], data.settings, new Date())
    for (const b of r.blocks) if (before.get(b.id) && before.get(b.id) !== b.start) out.push(`replan moved ${localDay(before.get(b.id)).slice(5)} ${hm(before.get(b.id))} → ${localDay(b.start).slice(5)} ${hm(b.start)} ${b.title}`)
    if (r.unplaced.length) out.push(`no room: ${r.unplaced.join(', ')}`)
    data.blocks = r.blocks
    // fixed events still overlapping the new Monday blocks (reported only)
    for (const mon of mondays)
      for (const e of data.busy ?? [])
        if (localDay(e.start) === mon && Date.parse(e.start) < Date.parse(at(mon, '13:00')) && Date.parse(e.end) > Date.parse(at(mon, '10:00')))
          out.push(`fixed overlap ${mon.slice(5)} ${hm(e.start)} ${e.title}`)
    return out
  },
}
