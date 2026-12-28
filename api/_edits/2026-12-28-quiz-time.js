// 28.12: the Image Processing quiz is Tue 5.1, 17:30–19:30. That day's gym (16:30) goes, a last review goes
// right before the quiz, and the tentative ML Zoom that clashed (18:30) finds another place.
import { randomUUID } from 'node:crypto'
import { replan } from '../_replan.js'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()
const D = '2027-01-05'

export default {
  id: '2026-12-28-quiz-time',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const overlaps = (b, s, e) => Date.parse(b.start) < Date.parse(at(D, e)) && Date.parse(b.end) > Date.parse(at(D, s))
    const gym = data.blocks.filter((b) => b.habitId && localDay(b.start) === D)
    data.blocks = data.blocks.filter((b) => !gym.includes(b))
    out.push(`removed gym: ${gym.map((b) => hm(b.start)).join(', ') || 'none'}`)
    data.blocks.push({ id: randomUUID(), title: '📝 בוחן – עיבוד תמונות דיגיטלי (30%)', start: at(D, '17:30'), end: at(D, '19:30'), category: 'study', status: 'planned', pinned: true })
    data.blocks.push({ id: randomUUID(), title: '📝 חזרה אחרונה על דפי העזר לפני הבוחן', start: at(D, '16:30'), end: at(D, '17:30'), category: 'study', status: 'planned', pinned: true })
    // anything else in 16:30–19:30 that can move: let re-arranging place it again
    const label = ' · זום (זמני)'
    const clash = data.blocks.filter((b) => localDay(b.start) === D && overlaps(b, '16:30', '19:30') && b.taskId && !b.pinned)
    for (const b of clash) {
      b.title = b.title.replace(label, '')
      b._relabel = true
      out.push(`clash: ${hm(b.start)} ${b.title}`)
    }
    const r = replan(data.blocks, data.busy ?? [], data.tasks, data.settings, new Date())
    data.blocks = r.blocks
    for (const b of data.blocks)
      if (b._relabel) {
        delete b._relabel
        b.title += label
        out.push(`→ ${localDay(b.start).slice(5)} ${hm(b.start)}–${hm(b.end)} ${b.title}`)
      }
    if (r.unplaced.length) out.push(`no room: ${r.unplaced.join(', ')}`)
    out.push(`moved: ${r.moved}`)
    out.push('Tue 5.1: ' + [...data.blocks, ...(data.busy ?? [])].filter((b) => localDay(b.start) === D).sort((p, q) => p.start.localeCompare(q.start)).map((b) => `${hm(b.start)}–${hm(b.end)} ${b.title}`).join(' | '))
    return out
  },
}
