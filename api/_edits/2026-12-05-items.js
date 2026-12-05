// 5.12: the new rule (blocks of checked questions go, then re-arranging) applied once to the current data.
import { replan } from '../_replan.js'

export default {
  id: '2026-12-05-items',
  run(data, { localDay }) {
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const before = new Map(data.blocks.map((b) => [b.id, b]))
    const r = replan(data.blocks, data.busy ?? [], data.tasks ?? [], data.settings, new Date())
    const after = new Set(r.blocks.map((b) => b.id))
    const out = [`removed ${r.removed}, moved ${r.moved}`]
    for (const b of data.blocks) if (!after.has(b.id)) out.push(`− ${localDay(b.start).slice(5)} ${hm(b.start)} ${b.title}`)
    for (const b of r.blocks) {
      const o = before.get(b.id)
      if (o && o.start !== b.start) out.push(`${localDay(o.start).slice(5)} ${hm(o.start)} → ${localDay(b.start).slice(5)} ${hm(b.start)} ${b.title}`)
      if (o && o.status !== b.status) out.push(`✓ ${b.title}`)
    }
    data.blocks = r.blocks
    return out
  },
}
