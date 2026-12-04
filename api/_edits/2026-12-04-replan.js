// 4.12: the new rule — a finished task's leftover blocks go away and the coming homework is re-arranged
// (Sun–Thu afternoons first, Fri/Sat and mornings only if needed, no gaps). Same code as the app (_replan.js).
import { replan } from '../_replan.js'

export default {
  id: '2026-12-04-replan',
  run(data, { localDay }) {
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const before = new Map(data.blocks.map((b) => [b.id, b]))
    const r = replan(data.blocks, data.busy ?? [], data.tasks ?? [], data.settings, new Date())
    const out = [`removed ${r.removed}, moved ${r.moved}${r.unplaced.length ? `, no room for: ${r.unplaced.join(', ')}` : ''}`]
    const after = new Set(r.blocks.map((b) => b.id))
    for (const b of data.blocks) if (!after.has(b.id)) out.push(`− ${localDay(b.start).slice(5)} ${hm(b.start)} ${b.title}`)
    for (const b of r.blocks) {
      const o = before.get(b.id)
      if (o && o.start !== b.start) out.push(`${localDay(o.start).slice(5)} ${hm(o.start)} → ${localDay(b.start).slice(5)} ${hm(b.start)}–${hm(b.end)} ${b.title}`)
    }
    data.blocks = r.blocks
    return out
  },
}
