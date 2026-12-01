// Read-only: reports the Storage Systems blocks of 1–2.12 and question 1's state (to confirm the edit before it).
export default {
  id: '2026-12-01-check',
  run(data, { localDay }) {
    const task = data.tasks.find((t) => t.title.includes('HDD, SSD'))
    const blocks = data.blocks
      .filter((b) => ['2026-12-01', '2026-12-02'].includes(localDay(b.start)) && (b.taskId === task?.id || b.habitId))
      .map((b) => `${localDay(b.start).slice(8)} ${new Date(b.start).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })} ${b.title.replace(/^\S+ /, '')}${b.habitId ? ' [habit]' : ''}`)
    return [`Q1 done=${task?.items?.find((i) => i.text.startsWith('שאלה 1'))?.done}`, ...blocks]
  },
}
