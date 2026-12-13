// 13.12: Storage Systems tutorial 7 catch-up on Thursday 17.12, 12:00–13:00 (between the Parallel lecture
// catch-up and the AI project). Pinned; overlapping homework moves.
import { randomUUID } from 'node:crypto'
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-13-storage-tut7',
  run(data, { localDay }) {
    const out = []
    const D = '2026-12-17'
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const day = () => [...data.blocks.filter((b) => localDay(b.start) === D), ...(data.busy ?? []).filter((e) => localDay(e.start) === D)].sort((p, q) => p.start.localeCompare(q.start))
    out.push('Thu before: ' + day().map((b) => `${hm(b.start)}–${hm(b.end)} ${b.title}`).join(' | '))
    const b = { id: randomUUID(), title: '🎧 השלמת תרגול 7 – מערכות אחסון מידע', start: at(D, '12:00'), end: at(D, '13:00'), category: 'study', status: 'planned', pinned: true }
    for (const x of day()) if (Date.parse(x.start) < Date.parse(b.end) && Date.parse(x.end) > Date.parse(b.start)) out.push(`overlap ${hm(x.start)} ${x.title}`)
    data.blocks.push(b)
    const before = new Map(data.blocks.map((x) => [x.id, x.start]))
    const r = replan(data.blocks, data.busy ?? [], data.tasks ?? [], data.settings, new Date())
    for (const x of r.blocks) if (before.get(x.id) && before.get(x.id) !== x.start) out.push(`moved ${localDay(before.get(x.id)).slice(5)} ${hm(before.get(x.id))} → ${localDay(x.start).slice(5)} ${hm(x.start)} ${x.title}`)
    data.blocks = r.blocks
    out.push('Thu after: ' + day().map((x) => `${hm(x.start)}–${hm(x.end)} ${x.title}`).join(' | '))
    return out
  },
}
