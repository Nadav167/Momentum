// 6.12: ML wet Zoom moved from today to Mon 7.12 10:30–13:30 (so Monday's ML dry block starts after it);
// today at the Zoom's time: Storage Systems lecture + tutorial catch-up. That catch-up is a weekly block
// on Sundays 10:30–13:30 (he can't attend: it clashes with another lecture and tutorial); the copy that
// had been moved to Saturday 5.12 (before the lecture even happened) goes.
import { randomUUID } from 'node:crypto'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()
const TITLE = '🎧 השלמת הרצאה + תרגול – מערכות אחסון מידע'

export default {
  id: '2026-12-06-zoom-storage',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const on = (day) => data.blocks.filter((b) => localDay(b.start) === day)
    const isStorageRec = (b) => b.title.includes('אחסון') && (b.title.includes('הקלטה') || b.title.includes('השלמת הרצאה'))

    // the Zoom → Monday, pinned; Monday's ML dry block starts when it ends
    const zoom = on('2026-12-06').find((b) => b.title.includes('זום'))
    if (zoom) {
      Object.assign(zoom, { start: at('2026-12-07', '10:30'), end: at('2026-12-07', '13:30'), pinned: true, status: 'planned' })
      out.push('Zoom → Mon 10:30–13:30')
    } else out.push('Zoom block not found')
    const ml = data.tasks.find((t) => t.course === 'מבוא ללמידת מכונה' && t.title.includes('יבש'))
    const dry = on('2026-12-07').find((b) => b.taskId === ml?.id && b.status === 'planned')
    if (dry) {
      Object.assign(dry, { start: at('2026-12-07', '13:30'), end: at('2026-12-07', '18:00'), pinned: true })
      out.push('ML dry Mon → 13:30–18:00')
    }

    // what storage recording blocks exist now (report)
    out.push('before: ' + data.blocks.filter(isStorageRec).map((b) => `${localDay(b.start).slice(5)} ${hm(b.start)}`).join(', '))

    // the misplaced Saturday copy
    const sat = on('2026-12-05').find(isStorageRec)
    if (sat) {
      data.blocks = data.blocks.filter((b) => b.id !== sat.id)
      out.push('removed Sat 5.12 copy')
    }

    // today 11:15–13:30 (it's past 11:00), then every Sunday 10:30–13:30 until the end of the semester
    for (const b of on('2026-12-06').filter(isStorageRec)) data.blocks = data.blocks.filter((x) => x.id !== b.id)
    const add = (day, from, to) =>
      data.blocks.push({ id: randomUUID(), title: TITLE, start: at(day, from), end: at(day, to), category: 'study', status: 'planned', pinned: true })
    add('2026-12-06', '11:15', '13:30')
    for (let d = new Date('2026-12-13T12:00:00+02:00'); d <= new Date('2027-01-24T12:00:00+02:00'); d = new Date(d.getTime() + 7 * 86_400_000)) {
      const day = localDay(d.toISOString())
      const existing = on(day).filter(isStorageRec)
      if (existing.length) for (const b of existing) Object.assign(b, { title: TITLE, start: at(day, '10:30'), end: at(day, '13:30'), pinned: true })
      else add(day, '10:30', '13:30')
    }
    out.push('after: ' + data.blocks.filter(isStorageRec).map((b) => `${localDay(b.start).slice(5)} ${hm(b.start)}`).join(', '))
    return out
  },
}
