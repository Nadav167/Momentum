// 8.12: Hanukkah break Wed 9.12–Fri 11.12. Wednesday's lectures and tutorials are off; in their place
// Wednesday gets the Parallel Programming lecture catch-up (moved from Thursday) and today's two tutorial
// recordings (Software Verification, Parallel Programming). Thursday's AI project stays for now.
const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-08-hanukkah',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const W = '2026-12-09'
    // Wednesday's lectures/tutorials (fixed events) go
    const off = (data.busy ?? []).filter((e) => localDay(e.start) === W)
    data.busy = (data.busy ?? []).filter((e) => localDay(e.start) !== W)
    out.push(`removed Wed: ${off.map((e) => `${hm(e.start)} ${e.title}`).join(' | ') || 'none'}`)

    const move = (b, from, to, why) => {
      if (!b) return out.push(`not found: ${why}`)
      Object.assign(b, { start: at(W, from), end: at(W, to), pinned: true, status: 'planned' })
      out.push(`${why} → Wed ${from}–${to}`)
    }
    const thu = data.blocks.find((b) => localDay(b.start) === '2026-12-10' && b.title.includes('השלמת הרצאה') && b.title.includes('תכנות מקבילי'))
    const tue = data.blocks.filter((b) => localDay(b.start) === '2026-12-08' && b.title.includes('הקלטה'))
    const svTut = tue.find((b) => b.title.includes('אימות תוכנה'))
    const parTut = tue.find((b) => b.title.includes('תכנות מקבילי'))
    move(thu, '11:30', '13:30', 'Parallel lecture catch-up (from Thu)')
    move(svTut, '13:30', '14:30', 'SV tutorial recording (from today)')
    move(parTut, '14:30', '15:30', 'Parallel tutorial recording (from today)')
    // the homework that was at 12:30 on Wednesday follows them, before the gym
    const st = data.blocks.find((b) => localDay(b.start) === W && b.taskId && b.status === 'planned' && Date.parse(b.start) < Date.parse(at(W, '15:30')))
    if (st) {
      const len = Date.parse(st.end) - Date.parse(st.start)
      st.start = at(W, '15:30')
      st.end = new Date(Date.parse(st.start) + len).toISOString()
      out.push(`${st.title} → Wed 15:30–${hm(st.end)}`)
    }
    out.push('Wed: ' + [...data.blocks.filter((b) => localDay(b.start) === W), ...data.busy.filter((e) => localDay(e.start) === W)].sort((p, q) => p.start.localeCompare(q.start)).map((b) => `${hm(b.start)}–${hm(b.end)} ${b.title}`).join(' | '))
    out.push('Thu: ' + data.blocks.filter((b) => localDay(b.start) === '2026-12-10').sort((p, q) => p.start.localeCompare(q.start)).map((b) => `${hm(b.start)}–${hm(b.end)} ${b.title}`).join(' | '))
    return out
  },
}
