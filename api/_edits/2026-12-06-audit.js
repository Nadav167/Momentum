// Read-only: weekly lectures/tutorials per course and the AI-project block, 6.12 → 30.1.
const COURSES = {
  ML: 'למידת מכונה',
  IP: 'עיבוד תמונות',
  SV: 'אימות תוכנה',
  PAR: 'תכנות מקבילי',
  ST: 'אחסון מידע',
  SE: 'הנדסת תוכנה',
  AI: 'בינה מלאכותית',
}
export default {
  id: '2026-12-06-audit',
  run(data, { localDay }) {
    const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
    const wd = (iso) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short' })
    const items = [
      ...(data.busy ?? []).map((e) => ({ ...e, src: 'busy' })),
      ...data.blocks.filter((b) => !b.taskId).map((b) => ({ ...b, src: 'block' })),
    ].filter((x) => x.start >= '2026-12-05' && x.start < '2027-02-01')
    const out = []
    // the distinct weekly patterns
    const pat = {}
    for (const x of items) {
      const c = Object.entries(COURSES).find(([, n]) => x.title.includes(n))?.[0]
      if (!c) continue
      const kind = x.title.includes('תרגול') ? 'tut' : x.title.includes('הרצאה') ? 'lec' : 'other'
      const k = `${c} ${kind} ${wd(x.start)} ${hm(x.start)}-${hm(x.end)} [${x.src}] ${x.title.replace(/\d+/g, '#').slice(0, 45)}`
      ;(pat[k] ??= []).push(localDay(x.start).slice(5))
    }
    for (const [k, days] of Object.entries(pat).sort()) out.push(`${k} :: ${days.length}× ${days[0]}…${days.at(-1)}`)
    return out
  },
}
