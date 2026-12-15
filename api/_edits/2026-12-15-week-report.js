// Read-only: homework blocks 15.12–26.12 (to tell him what the re-arranging moved).
export default {
  id: '2026-12-15-week-report',
  run(data, { localDay }) {
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    return data.blocks
      .filter((b) => b.taskId && b.status === 'planned' && localDay(b.start) >= '2026-12-15' && localDay(b.start) <= '2026-12-26')
      .sort((p, q) => p.start.localeCompare(q.start))
      .map((b) => `${localDay(b.start).slice(5)} ${hm(b.start)}–${hm(b.end)} ${b.title}`)
  },
}
