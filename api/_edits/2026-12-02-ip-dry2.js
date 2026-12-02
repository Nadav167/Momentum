// 2.12: Storage Systems HW1 submitted, Parallel Programming HW1 finished; no gym today or tomorrow;
// Thursday's AI-project meeting cancelled (once). The freed time goes to Image Processing dry 2
// (his half: Q1, Q3a, Q4 a–b) and an early start on Software Verification Q1.
import { randomUUID } from 'node:crypto'

const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-02-ip-dry2',
  run(data, { localDay }) {
    const out = []
    const now = new Date().toISOString()
    const byTitle = (s) => data.tasks.find((t) => t.title.includes(s))
    const finish = (t, name) => {
      if (!t) return out.push(`${name}: task not found`)
      t.done = true
      t.doneAt = now
      for (const i of t.items ?? []) i.done = true
      out.push(`${name} done`)
    }
    const storage = byTitle('HDD, SSD')
    finish(storage, 'storage')
    finish(byTitle('GPU'), 'parallel')

    const on = (day) => data.blocks.filter((b) => localDay(b.start) === day)
    const drop = (b, why) => {
      if (!b) return
      data.blocks = data.blocks.filter((x) => x.id !== b.id)
      out.push(`removed ${why}`)
    }
    const ip = byTitle('יבש 2 – החצי שלי')
    const sv = byTitle('שאלות 1 ו-4')
    const add = (day, from, to, title, task) => {
      data.blocks.push({ id: randomUUID(), title, start: at(day, from), end: at(day, to), category: 'study', status: 'planned', ...(task && { taskId: task.id }) })
      out.push(`added ${day.slice(8)} ${from} ${title}`)
    }

    // today, Wed 2.12
    const wed = on('2026-12-02')
    for (const b of wed.filter((b) => b.taskId === storage?.id)) {
      if (b.start < now) {
        b.status = 'done'
        out.push('storage noon block → done')
      } else drop(b, 'storage evening block')
    }
    drop(wed.find((b) => b.habitId && b.status === 'planned'), 'gym Wed')
    add('2026-12-02', '17:45', '19:45', '📚 עיבוד תמונות יבש 2 – שאלה 1', ip)
    add('2026-12-02', '20:00', '21:45', '📚 עיבוד תמונות יבש 2 – שאלה 3 (חלק א׳)', ip)

    // tomorrow, Thu 3.12
    const thu = on('2026-12-03')
    drop(thu.find((b) => b.habitId && b.status === 'planned'), 'gym Thu')
    drop(thu.find((b) => b.title.includes('פרויקט בבינה')), 'AI meeting Thu')
    const ipThu = thu.find((b) => b.taskId === ip?.id)
    if (ipThu) {
      ipThu.title = '📚 עיבוד תמונות יבש 2 – שאלה 4 (סעיפים א׳–ב׳)'
      out.push('Thu 10:00 → IP Q4')
    } else add('2026-12-03', '10:00', '12:30', '📚 עיבוד תמונות יבש 2 – שאלה 4 (סעיפים א׳–ב׳)', ip)
    add('2026-12-03', '13:00', '14:30', '📤 עיבוד תמונות יבש 2 – הקלדה ושליחה לשותף', ip)
    add('2026-12-03', '15:00', '17:00', '📚 אימות תוכנה ת2 – שאלה 1', sv)

    // later: IP Friday block no longer needed; Sunday = merge and submit; Saturday SV block → Q4 start
    drop(on('2026-12-04').find((b) => b.taskId === ip?.id), 'IP Fri block')
    const ipSun = on('2026-12-06').find((b) => b.taskId === ip?.id)
    if (ipSun) {
      ipSun.title = '📤 עיבוד תמונות יבש 2 – איחוד עם השותף והגשה'
      out.push('Sun IP → merge and submit')
    }
    const svSat = on('2026-12-05').find((b) => b.taskId === sv?.id)
    if (svSat) {
      svSat.title = '📚 אימות תוכנה ת2 – שאלה 4 (התחלה)'
      out.push('Sat SV → Q4 start')
    }

    // the checklist for his half
    if (ip) {
      const old = ip.items ?? []
      const item = (text, done = false) => ({ id: randomUUID(), text, done })
      ip.items = [
        { ...(old[0] ?? item('')), text: 'לסגור עם השותף איזה חצי שלי', done: true },
        item('שאלה 1'),
        item('שאלה 3 (חלק א׳)'),
        item('שאלה 4 (סעיפים א׳–ב׳)'),
        item('הקלדה ושליחה לשותף'),
        item('איחוד והגשה'),
      ]
      out.push('IP checklist set')
    }
    return out
  },
}
