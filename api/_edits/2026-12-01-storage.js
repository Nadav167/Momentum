// 1.12: no gym today → Storage Systems HW1 instead; question 1 is done, question 2 today,
// typing and submission tomorrow.
export default {
  id: '2026-12-01-storage',
  run(data, { localDay }) {
    const out = []
    const task = data.tasks.find((t) => t.title.includes('HDD, SSD'))
    if (!task) return ['storage task not found']
    const q1 = task.items?.find((i) => i.text.startsWith('שאלה 1'))
    if (q1 && !q1.done) {
      q1.done = true
      out.push('Q1 ticked')
    }
    const on = (day) => data.blocks.filter((b) => localDay(b.start) === day)
    const set = (b, title, why) => {
      Object.assign(b, { title, category: 'study', taskId: task.id, status: 'planned' })
      delete b.habitId
      out.push(why)
    }
    const today = on('2026-12-01')
    const gym = today.find((b) => b.habitId && b.status === 'planned')
    if (gym) set(gym, '📚 אחסון מידע ת1 – שאלה 2 (SSD) א–ד', 'gym → Q2 a–d')
    const q1Block = today.find((b) => b.taskId === task.id && b.title.includes('שאלה 1'))
    if (q1Block) set(q1Block, '📚 אחסון מידע ת1 – שאלה 2 (RAID 5) ה–ז', 'Q1 block → Q2 e–g')
    const wed = on('2026-12-02').filter((b) => b.taskId === task.id)
    const ssd = wed.find((b) => b.title.includes('(SSD)'))
    if (ssd) set(ssd, '✍️ אחסון מידע ת1 – הקלדה עם נימוקים', 'Wed noon → typing')
    const raid = wed.find((b) => b.title.includes('RAID'))
    if (raid) set(raid, '📤 אחסון מידע ת1 – השלמות והגשת PDF', 'Wed evening → finish and submit')
    return out
  },
}
