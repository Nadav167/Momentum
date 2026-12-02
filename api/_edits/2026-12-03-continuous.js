// 3.12: the day runs 09:00–01:00 with free time from 22:00, and no breaks between blocks:
// every coming homework block that starts up to 45 minutes after whatever comes before it
// (a lecture, the gym, another block) is moved up to start right when that ends.
export default {
  id: '2026-12-03-continuous',
  run(data, { localDay }) {
    const out = []
    data.settings = { ...data.settings, dayStartHour: 9, dayEndHour: 25, freeFromHour: 22, breakMinutes: 0 }
    out.push('settings: 09:00–01:00, free from 22:00, no breaks')

    const now = Date.now()
    const t = (iso) => new Date(iso).getTime()
    const hm = (ms) => new Date(ms).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const days = [...new Set(data.blocks.filter((b) => t(b.start) > now).map((b) => localDay(b.start)))].sort()
    for (const day of days) {
      const items = [
        ...data.blocks.filter((b) => localDay(b.start) === day && b.status !== 'missed'),
        ...data.busy.filter((e) => localDay(e.start) === day),
      ].sort((a, b) => t(a.start) - t(b.start))
      let prevEnd = null // where the previous item ends now
      let origEnd = null // …and where it ended before this edit (gaps are judged on the original schedule)
      for (const x of items) {
        const movable = x.taskId && x.status === 'planned' && !x.title.includes('זום') && t(x.start) > now
        const gap = origEnd === null ? null : t(x.start) - origEnd
        const xEnd = t(x.end)
        if (movable && gap !== null && gap >= 0 && gap <= 45 * 60_000 && prevEnd > now && prevEnd < t(x.start)) {
          const len = t(x.end) - t(x.start)
          out.push(`${day.slice(5)} ${hm(t(x.start))}→${hm(prevEnd)} ${x.title}`)
          x.start = new Date(prevEnd).toISOString()
          x.end = new Date(prevEnd + len).toISOString()
        }
        prevEnd = Math.max(prevEnd ?? 0, t(x.end))
        origEnd = Math.max(origEnd ?? 0, xEnd)
      }
    }
    return out
  },
}
