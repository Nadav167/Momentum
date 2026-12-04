/** App-level actions that combine the store with the scheduling engine. */
import { useStore } from './store'
import { toast } from './components/Toast'
import { findRescheduleSlot, planHabitWeek, planTask } from './lib/scheduler'
import { replan } from './lib/replan'
import { countInWeek, habitDates } from './lib/habits'
import { dayName, fmtDate, fmtHours, fmtTime, uid, weekStartOf } from './lib/time'
import type { Block } from './types'

const S = () => useStore.getState()

export function rescheduleBlock(block: Block) {
  const s = S()
  const slot = findRescheduleSlot(block, s.blocks, s.busy, s.settings, new Date())
  if (!slot) return toast('לא מצאתי חלון פנוי בשבועיים הקרובים. אולי כדאי לוותר על הבלוק הזה?')
  const copy: Block = {
    ...block,
    id: uid(),
    start: new Date(slot.start).toISOString(),
    end: new Date(slot.end).toISOString(),
    status: 'planned',
    rescheduledFrom: block.id,
  }
  s.setStatus(block.id, 'missed') // the original stays "missed" so stats stay honest
  s.addBlocks([copy])
  toast(`הועבר ליום ${dayName(new Date(slot.start))} ${fmtDate(new Date(slot.start))} ב-${fmtTime(copy.start)}`)
}

export const wasRescheduled = (blockId: string) => S().blocks.some((b) => b.rescheduledFrom === blockId)

/** Schedules work blocks for a task; returns how many blocks were added. `quiet` skips the toast. */
export function scheduleTask(taskId: string, quiet = false): number {
  const s = S()
  const task = s.tasks.find((t) => t.id === taskId)
  if (!task) return 0
  const plan = planTask(task, s.blocks, s.busy, s.settings, new Date())
  if (plan.remainingMinutes === 0) {
    if (!quiet) toast('המשימה כבר מכוסה בלו״ז 👌')
    return 0
  }
  s.addBlocks(plan.blocks)
  if (quiet) return plan.blocks.length
  const placed = plan.remainingMinutes - plan.unplacedMinutes
  let msg = `שובצו ${plan.blocks.length} בלוקים (${fmtHours(placed)} ש׳). יעד סיום פנימי: ${dayName(plan.targetDay)} ${fmtDate(plan.targetDay)}`
  if (plan.usedBuffer) msg += '. לא היה מספיק מקום, אז השתמשתי גם בימי הבאפר'
  if (plan.unplacedMinutes > 0)
    msg += `. ⚠️ חסרות ${fmtHours(plan.unplacedMinutes)} ש׳: כדאי לצמצם היקף, להתחיל מוקדם יותר או להעלות את מקסימום השעות ביום`
  toast(msg, plan.unplacedMinutes > 0 ? 9000 : 5000)
  return plan.blocks.length
}

export function scheduleHabitWeek(habitId: string) {
  const s = S()
  const habit = s.habits.find((h) => h.id === habitId)
  if (!habit) return
  const now = new Date()
  const ws = weekStartOf(now, s.settings.weekStartsOn)
  const done = countInWeek(habitDates(habit, s.blocks), ws)
  const { blocks, missing } = planHabitWeek(habit, done, ws, s.blocks, s.busy, s.settings, now)
  s.addBlocks(blocks)
  if (!blocks.length && missing <= 0) return toast('השבוע כבר מתוכנן להרגל הזה')
  toast(
    blocks.length
      ? `שובצו ${blocks.length} פעמים: ${blocks.map((b) => dayName(new Date(b.start))).join(', ')}` +
          (missing > 0 ? ` (לא נמצא מקום ל-${missing})` : '')
      : 'לא נמצא מקום השבוע 😕',
  )
}

/** Deleting a block also removes it from Google Calendar on the next sync (server side). */
export function deleteBlockEverywhere(block: Block) {
  S().deleteBlock(block.id)
}

/** Re-arranges the coming homework blocks (see lib/replan). Returns a short summary for a toast, or ''. */
export function rearrange(): string {
  const s = S()
  const r = replan(s.blocks, s.busy, s.tasks, s.settings, new Date())
  if (r.removed || r.moved) s.setBlocks(r.blocks)
  const parts = []
  if (r.removed) parts.push(`נמחקו ${r.removed} בלוקים שכבר לא צריך`)
  if (r.moved) parts.push(`${r.moved} בלוקים סודרו מחדש`)
  if (r.unplaced.length) parts.push(`⚠️ לא מצאתי מקום ל-${r.unplaced.length}`)
  return parts.join(' · ')
}

/** Marks a task done, removes its leftover blocks and re-arranges the rest of the week. */
export function completeTask(taskId: string, message: string) {
  S().setTaskDone(taskId, true)
  const summary = rearrange()
  toast(summary ? `${message} · ${summary}` : message, summary ? 6000 : 3000)
}
