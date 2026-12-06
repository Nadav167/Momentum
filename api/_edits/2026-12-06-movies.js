// 6.12 night: Wed 9.12 20:00–23:00 movie with a friend; Sat 12.12 20:45 cinema. Pinned; homework that
// overlaps moves (re-arranging).
import { randomUUID } from 'node:crypto'
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-06-movies',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const add = (day, from, to, title) => {
      const b = { id: randomUUID(), title, start: at(day, from), end: at(day, to), category: 'personal', status: 'planned', pinned: true }
      for (const x of data.blocks)
        if (localDay(x.start) === day && Date.parse(x.start) < Date.parse(b.end) && Date.parse(x.end) > Date.parse(b.start)) out.push(`overlap ${day.slice(5)} ${hm(x.start)} ${x.title}`)
      data.blocks.push(b)
      out.push(`+ ${day.slice(5)} ${from}–${to} ${title}`)
    }
    add('2026-12-09', '20:00', '23:00', '🎬 סרט עם חבר')
    add('2026-12-12', '20:45', '23:15', '🍿 סרט בקולנוע')
    const before = new Map(data.blocks.map((b) => [b.id, b.start]))
    const r = replan(data.blocks, data.busy ?? [], data.tasks ?? [], data.settings, new Date())
    for (const b of r.blocks) if (before.get(b.id) && before.get(b.id) !== b.start) out.push(`moved ${localDay(before.get(b.id)).slice(5)} ${hm(before.get(b.id))} → ${localDay(b.start).slice(5)} ${hm(b.start)}–${hm(b.end)} ${b.title}`)
    if (r.unplaced.length) out.push(`no room: ${r.unplaced.join(', ')}`)
    data.blocks = r.blocks
    return out
  },
}
