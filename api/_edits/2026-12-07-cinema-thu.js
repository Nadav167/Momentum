// 7.12: the cinema moves from Sat 12.12 to Thu 10.12, same hours (20:45–23:15); overlapping homework moves.
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-07-cinema-thu',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const b = data.blocks.find((x) => x.title.includes('סרט בקולנוע') && localDay(x.start) === '2026-12-12')
    if (!b) return ['cinema block not found']
    Object.assign(b, { start: at('2026-12-10', '20:45'), end: at('2026-12-10', '23:15') })
    out.push('cinema → Thu 10.12 20:45–23:15')
    for (const x of data.blocks)
      if (x.id !== b.id && localDay(x.start) === '2026-12-10' && Date.parse(x.start) < Date.parse(b.end) && Date.parse(x.end) > Date.parse(b.start))
        out.push(`overlap ${hm(x.start)}–${hm(x.end)} ${x.title}`)
    const before = new Map(data.blocks.map((x) => [x.id, x.start]))
    const r = replan(data.blocks, data.busy ?? [], data.tasks ?? [], data.settings, new Date())
    for (const x of r.blocks) if (before.get(x.id) && before.get(x.id) !== x.start) out.push(`moved ${localDay(before.get(x.id)).slice(5)} ${hm(before.get(x.id))} → ${localDay(x.start).slice(5)} ${hm(x.start)}–${hm(x.end)} ${x.title}`)
    if (r.unplaced.length) out.push(`no room: ${r.unplaced.join(', ')}`)
    data.blocks = r.blocks
    out.push('Thu: ' + data.blocks.filter((x) => localDay(x.start) === '2026-12-10').sort((p, q) => p.start.localeCompare(q.start)).map((x) => `${hm(x.start)}–${hm(x.end)} ${x.title}`).join(' | '))
    return out
  },
}
