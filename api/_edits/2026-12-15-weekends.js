// 15.12 evening: homework may go on Friday and Saturday too, but Friday only 10:00–18:00 and Saturday
// from 10:00 with 13:00–16:00 free. No more Friday workouts (gym 5 times a week).
import { replan } from '../_replan.js'

export default {
  id: '2026-12-15-weekends',
  run(data, { localDay }) {
    const out = []
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const wd = (iso) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short' })
    data.settings = { ...data.settings, noHomework: { 5: [[0, 10], [18, 24]], 6: [[0, 10], [13, 16]] } }
    const now = Date.now()
    const fridayGym = data.blocks.filter((b) => b.habitId && b.status === 'planned' && Date.parse(b.start) > now && wd(b.start) === 'Fri')
    data.blocks = data.blocks.filter((b) => !fridayGym.includes(b))
    out.push(`removed Friday workouts: ${fridayGym.map((b) => localDay(b.start).slice(5)).join(', ')}`)
    const gym = (data.habits ?? []).find((h) => h.name.includes('חדר כושר'))
    if (gym) {
      gym.targetPerWeek = 5
      out.push('gym habit: 5 a week')
    }
    const before = new Map(data.blocks.map((b) => [b.id, b.start]))
    const r = replan(data.blocks, data.busy ?? [], data.tasks ?? [], data.settings, new Date())
    for (const b of r.blocks)
      if (before.get(b.id) && before.get(b.id) !== b.start)
        out.push(`moved ${wd(before.get(b.id))} ${localDay(before.get(b.id)).slice(5)} ${hm(before.get(b.id))} → ${wd(b.start)} ${localDay(b.start).slice(5)} ${hm(b.start)}–${hm(b.end)} ${b.title}`)
    if (r.unplaced.length) out.push(`no room: ${r.unplaced.join(', ')}`)
    data.blocks = r.blocks
    return out
  },
}
