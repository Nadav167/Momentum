// 3.12 (later): no gaps at all, every day. Homework blocks and recordings are the movable part;
// lectures, gym, Zoom sessions and the AI meeting stay where they are.
//  1. each homework block that comes after something else that day starts right when it ends;
//  2. homework blocks at the start of a day, before the first fixed item, move later so they
//     end exactly when that item starts.
export function closeGaps(data, { localDay, from = Date.now() }) {
  const out = []
  const t = (iso) => new Date(iso).getTime()
  const hm = (ms) => new Date(ms).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })
  const movable = (x) =>
    x.status === 'planned' && (x.taskId || x.title.includes('הקלטה')) && !x.title.includes('זום') && t(x.start) > from
  const shift = (x, start, why) => {
    const len = t(x.end) - t(x.start)
    out.push(`${localDay(x.start).slice(5)} ${hm(t(x.start))}→${hm(start)} ${x.title}${why}`)
    x.start = new Date(start).toISOString()
    x.end = new Date(start + len).toISOString()
  }
  const days = [...new Set(data.blocks.filter((b) => t(b.start) > from).map((b) => localDay(b.start)))].sort()
  for (const day of days) {
    const items = () =>
      [...data.blocks.filter((b) => localDay(b.start) === day && b.status !== 'missed'), ...data.busy.filter((e) => localDay(e.start) === day)].sort(
        (a, b) => t(a.start) - t(b.start),
      )
    // 1. pull up after whatever ends before
    let prevEnd = null
    for (const x of items()) {
      if (movable(x) && prevEnd !== null && prevEnd > from && prevEnd < t(x.start)) shift(x, prevEnd, '')
      prevEnd = Math.max(prevEnd ?? 0, t(x.end))
    }
    // 2. a leading run of homework blocks moves later to meet the first fixed item
    const list = items()
    let i = 0
    while (i < list.length && movable(list[i])) i++
    if (i > 0 && i < list.length) {
      const gap = t(list[i].start) - t(list[i - 1].end)
      if (gap > 0) for (let j = 0; j < i; j++) shift(list[j], t(list[j].start) + gap, ' (later, up to the next fixed item)')
    }
  }
  return out
}

export default {
  id: '2026-12-03-nogaps',
  run: (data, ctx) => closeGaps(data, ctx),
}
