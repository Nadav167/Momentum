// 29.12: report only (no changes): parallel-programming recording/catch-up blocks ahead, and everything on Mondays.
export default {
  id: '2026-12-29-peek-mon',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const wd = (iso) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short' })
    const now = Date.now()
    const ahead = (b) => Date.parse(b.end) > now
    for (const b of data.blocks.filter((b) => ahead(b) && b.title.includes('תכנות מקבילי')).sort((p, q) => p.start.localeCompare(q.start)))
      out.push(`PP ${localDay(b.start).slice(5)} ${wd(b.start)} ${hm(b.start)}–${hm(b.end)} ${b.title}${b.pinned ? ' [pinned]' : ''}${b.recurring ? ' [rec]' : ''}`)
    const all = [...data.blocks.map((b) => ({ ...b, k: 'B' })), ...(data.busy ?? []).map((b) => ({ ...b, k: 'F' }))]
    for (const b of all.filter((b) => ahead(b) && wd(b.start) === 'Mon').sort((p, q) => p.start.localeCompare(q.start)))
      out.push(`MON ${b.k} ${localDay(b.start).slice(5)} ${hm(b.start)}–${hm(b.end)} ${b.title}${b.pinned ? ' [pinned]' : ''}${b.taskId ? ' [task]' : ''}`)
    out.push('keys: ' + Object.keys(data.blocks[0] ?? {}).join(','))
    return out
  },
}
