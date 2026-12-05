// 5.12: Monday 7.12 is free until the gym, so the ML dry 2 block there becomes 10:30–18:00 (asked for; pinned
// so re-arranging won't move it back to the afternoon).
const at = (day, hm) => new Date(`${day}T${hm}:00+02:00`).toISOString()

export default {
  id: '2026-12-05-ml-monday',
  run(data, { localDay }) {
    const ml = data.tasks.find((t) => t.course === 'מבוא ללמידת מכונה' && t.title.includes('יבש'))
    const b = data.blocks.find((x) => x.taskId === ml?.id && localDay(x.start) === '2026-12-07' && x.status === 'planned')
    if (!b) return ['ML dry block on Monday not found']
    Object.assign(b, { start: at('2026-12-07', '10:30'), end: at('2026-12-07', '18:00'), pinned: true })
    const clash = [...data.blocks, ...(data.busy ?? [])].filter(
      (x) => x.id !== b.id && localDay(x.start) === '2026-12-07' && Date.parse(x.start) < Date.parse(b.end) && Date.parse(x.end) > Date.parse(b.start),
    )
    return [`Mon 10:30–18:00 ${b.title}`, ...clash.map((x) => `overlaps: ${x.title}`)]
  },
}
