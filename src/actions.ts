/** App-level actions that combine the store with the scheduling engine / Google Calendar. */
import { addDays } from 'date-fns'
import { useStore } from './store'
import { toast } from './components/Toast'
import { findRescheduleSlot, planHabitWeek, planTask } from './lib/scheduler'
import { countInWeek, habitDates } from './lib/habits'
import { inWeek } from './lib/stats'
import { dayName, fmtDate, fmtHours, fmtTime, uid, weekStartOf } from './lib/time'
import * as gcal from './lib/gcal'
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
    gcalEventId: undefined,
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

/** Pull calendar events for [from, from + days) */
export async function syncCalendar(from: Date, days = 21) {
  const s = S()
  const to = addDays(from, days)
  try {
    const events = await gcal.fetchBusy(s.settings.googleClientId, from, to)
    s.setBusy(events, from.toISOString(), to.toISOString())
    toast(`סונכרנו ${events.length} אירועים מ-Google Calendar`)
  } catch (e) {
    toast((e as Error).message, 8000)
  }
}

export async function exportWeek(weekStart: Date) {
  const s = S()
  const blocks = s.blocks.filter((b) => inWeek(b, weekStart) && b.status !== 'missed')
  let ok = 0
  try {
    for (const b of blocks) {
      const id = await gcal.exportBlock(s.settings.googleClientId, b)
      S().updateBlock(b.id, { gcalEventId: id })
      ok++
    }
    toast(`יוצאו ${ok} בלוקים ל-Google Calendar`)
  } catch (e) {
    toast(`יוצאו ${ok}/${blocks.length}. ${(e as Error).message}`, 8000)
  }
}

export async function deleteBlockEverywhere(block: Block) {
  const s = S()
  s.deleteBlock(block.id)
  if (block.gcalEventId && gcal.isConnected()) {
    try {
      await gcal.deleteExported(s.settings.googleClientId, block.gcalEventId)
    } catch {
      /* ignore – already gone */
    }
  }
}
