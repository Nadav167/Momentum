// 6.12: the Parallel Programming tutorial is watched as a recording (it was a fixed lecture in the
// schedule): its coming weekly events become recording blocks at the same time. And every recording
// block is pinned, so re-arranging never moves it.
import { randomUUID } from 'node:crypto'

export default {
  id: '2026-12-06-recordings',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const now = Date.now()
    const isTut = (e) => e.title.includes('תכנות מקבילי') && e.title.includes('תרגול') && !e.title.includes('הקלטה')
    const tuts = (data.busy ?? []).filter((e) => isTut(e) && Date.parse(e.end) > now)
    out.push(`parallel tutorial events: ${tuts.map((e) => `${localDay(e.start).slice(5)} ${hm(e.start)}`).join(', ') || 'none'}`)
    data.busy = (data.busy ?? []).filter((e) => !tuts.includes(e))
    for (const e of tuts)
      data.blocks.push({
        id: randomUUID(),
        title: '🎧 תרגול – תכנות מקבילי ומבוזר (הקלטה)',
        start: e.start,
        end: e.end,
        category: 'study',
        status: 'planned',
        pinned: true,
      })
    // also blocks already titled that way (if any came in as blocks)
    let pinned = 0
    for (const b of data.blocks)
      if ((b.title.includes('הקלטה') || b.title.includes('השלמת הרצאה')) && !b.pinned) {
        b.pinned = true
        pinned++
      }
    out.push(`recording blocks pinned now: ${pinned}; total recording blocks ahead: ${data.blocks.filter((b) => (b.title.includes('הקלטה') || b.title.includes('השלמת הרצאה')) && Date.parse(b.end) > now).length}`)
    return out
  },
}
