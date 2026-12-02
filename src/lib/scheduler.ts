/**
 * Scheduling engine.
 *
 * Design goals (anti-procrastination):
 *  - Work for a deadline is spread from *today* up to an internal deadline
 *    (real deadline minus buffer days), so the last-minute crunch never happens.
 *  - A day never gets more planned time than `maxPlannedHoursPerDay` – overloaded
 *    plans are the #1 reason plans get abandoned.
 *  - Everything keeps a small break around it.
 */
import { addDays, differenceInCalendarDays, startOfDay } from 'date-fns'
import type { Block, BusyEvent, Habit, Settings, Task } from '../types'
import { atTime, dayKey, durationMin, fromDayKey, MIN, uid, weekDays } from './time'

export interface Interval {
  start: number
  end: number
}

const STEP = 15 * MIN
export const roundUp = (t: number, step = STEP) => Math.ceil(t / step) * step

const toInterval = (x: { start: string; end: string }): Interval => ({
  start: new Date(x.start).getTime(),
  end: new Date(x.end).getTime(),
})

/** Time that is already taken: blocks that still matter + calendar events. */
export function occupied(blocks: Block[], busy: BusyEvent[], excludeId?: string): Interval[] {
  return [
    ...blocks.filter((b) => b.id !== excludeId && b.status !== 'missed').map(toInterval),
    ...busy.map(toInterval),
  ]
}

export function plannedMinutesOnDay(day: Date, blocks: Block[], excludeId?: string): number {
  const k = dayKey(day)
  return blocks
    .filter((b) => b.id !== excludeId && b.status !== 'missed' && dayKey(b.start) === k)
    .reduce((sum, b) => sum + durationMin(b), 0)
}

/** Free intervals inside the working hours of `day`, not earlier than `notBefore`. */
export function freeSlotsInDay(day: Date, taken: Interval[], settings: Settings, notBefore: number): Interval[] {
  const dayStart = startOfDay(day)
  const open = new Date(dayStart).setHours(settings.dayStartHour, 0, 0, 0)
  // automatic planning stops where free time starts
  const close = new Date(dayStart).setHours(Math.min(settings.dayEndHour, settings.freeFromHour ?? settings.dayEndHour), 0, 0, 0)
  const pad = settings.breakMinutes * MIN
  let cursor = roundUp(Math.max(open, notBefore))
  if (cursor >= close) return []

  const relevant = taken
    .map((t) => ({ start: t.start - pad, end: t.end + pad }))
    .filter((t) => t.end > cursor && t.start < close)
    .sort((a, b) => a.start - b.start)

  const out: Interval[] = []
  for (const t of relevant) {
    if (t.start > cursor) out.push({ start: cursor, end: Math.min(t.start, close) })
    cursor = Math.max(cursor, roundUp(t.end))
  }
  if (cursor < close) out.push({ start: cursor, end: close })
  return out.filter((s) => s.end - s.start >= STEP)
}

interface SlotQuery {
  day: Date
  minutes: number
  blocks: Block[]
  busy: BusyEvent[]
  settings: Settings
  now: Date
  /** try this exact start time first ("HH:mm") */
  preferredTime?: string
  excludeId?: string
}

/** First slot of `minutes` on `day` that respects working hours, breaks and the daily cap. */
export function findSlotOnDay(q: SlotQuery): Interval | null {
  const { day, minutes, blocks, busy, settings, now, preferredTime, excludeId } = q
  if (plannedMinutesOnDay(day, blocks, excludeId) + minutes > settings.maxPlannedHoursPerDay * 60) return null
  const free = freeSlotsInDay(day, occupied(blocks, busy, excludeId), settings, now.getTime())
  const len = minutes * MIN

  if (preferredTime) {
    const p = atTime(day, preferredTime).getTime()
    if (free.some((s) => s.start <= p && s.end >= p + len)) return { start: p, end: p + len }
  }
  const slot = free.find((s) => s.end - s.start >= len)
  return slot ? { start: slot.start, end: slot.start + len } : null
}

/** Split `total` minutes into sessions; a tiny remainder is merged into the last session. */
export function splitIntoSessions(total: number, session: number): number[] {
  if (total <= 0) return []
  const out: number[] = []
  let left = total
  while (left > 0) {
    out.push(Math.min(session, left))
    left -= session
  }
  if (out.length > 1 && out[out.length - 1] < 30) {
    const tail = out.pop()!
    out[out.length - 1] += tail
  }
  return out.map((m) => Math.ceil(m / 15) * 15)
}

/** Pick `n` day indices spread evenly over `d` days, starting from day 0. */
export function spreadIndices(n: number, d: number): number[] {
  if (d <= 0) return []
  return Array.from({ length: n }, (_, i) => Math.floor((i * d) / n))
}

/** How many minutes of a task are already covered (done, half of partial, future planned). */
export function creditedMinutes(task: Task, blocks: Block[], now: Date): number {
  return blocks
    .filter((b) => b.taskId === task.id)
    .reduce((sum, b) => {
      const d = durationMin(b)
      if (b.status === 'done') return sum + d
      if (b.status === 'partial') return sum + d / 2
      if (b.status === 'planned' && new Date(b.start) > now) return sum + d
      return sum
    }, 0)
}

export interface TaskPlan {
  blocks: Block[]
  remainingMinutes: number
  unplacedMinutes: number
  /** the internal deadline the plan aims for */
  targetDay: Date
  /** true when there wasn't room before the internal deadline and buffer days were used */
  usedBuffer: boolean
}

export function planTask(task: Task, blocks: Block[], busy: BusyEvent[], settings: Settings, now: Date): TaskPlan {
  const deadline = fromDayKey(task.deadline)
  const today = startOfDay(now)
  const remainingMinutes = Math.max(0, task.estimateHours * 60 - creditedMinutes(task, blocks, now))
  let targetDay = addDays(deadline, -task.bufferDays)
  if (targetDay < today) targetDay = deadline < today ? today : deadline

  const result: TaskPlan = { blocks: [], remainingMinutes, unplacedMinutes: 0, targetDay, usedBuffer: false }
  if (remainingMinutes === 0) return result

  const sessions = splitIntoSessions(remainingMinutes, task.sessionMinutes)
  const days = Array.from({ length: differenceInCalendarDays(targetDay, today) + 1 }, (_, i) => addDays(today, i))
  const working = [...blocks]

  const place = (minutes: number, candidates: Date[]): boolean => {
    for (const day of candidates) {
      const slot = findSlotOnDay({ day, minutes, blocks: working, busy, settings, now })
      if (slot) {
        const b: Block = {
          id: uid(),
          title: task.title,
          start: new Date(slot.start).toISOString(),
          end: new Date(slot.end).toISOString(),
          category: task.category,
          status: 'planned',
          taskId: task.id,
        }
        working.push(b)
        result.blocks.push(b)
        return true
      }
    }
    return false
  }

  const leftovers: number[] = []
  spreadIndices(sessions.length, days.length).forEach((idx, i) => {
    // preferred day first, then later days, then earlier ones
    const order = [...days.slice(idx), ...days.slice(0, idx).reverse()]
    if (!place(sessions[i], order)) leftovers.push(sessions[i])
  })

  // No room before the internal deadline – fall back to the buffer days.
  if (leftovers.length && targetDay < deadline) {
    const bufferDays = Array.from({ length: differenceInCalendarDays(deadline, targetDay) }, (_, i) =>
      addDays(targetDay, i + 1),
    )
    for (const m of [...leftovers]) {
      if (place(m, bufferDays)) {
        leftovers.splice(leftovers.indexOf(m), 1)
        result.usedBuffer = true
      }
    }
  }
  result.unplacedMinutes = leftovers.reduce((a, b) => a + b, 0)
  result.blocks.sort((a, b) => a.start.localeCompare(b.start))
  return result
}

/** Schedule the sessions a habit still needs this week, spread over the remaining days. */
export function planHabitWeek(
  habit: Habit,
  doneThisWeek: number,
  weekStart: Date,
  blocks: Block[],
  busy: BusyEvent[],
  settings: Settings,
  now: Date,
): { blocks: Block[]; missing: number } {
  const today = startOfDay(now)
  const days = weekDays(weekStart).filter((d) => d >= today)
  const doneDays = new Set(habit.checkins)
  const habitBlocks = blocks.filter((b) => b.habitId === habit.id && b.status !== 'missed')
  habitBlocks.filter((b) => b.status !== 'planned').forEach((b) => doneDays.add(dayKey(b.start)))
  const plannedDays = new Set(habitBlocks.filter((b) => b.status === 'planned').map((b) => dayKey(b.start)))

  const candidates = days.filter((d) => !doneDays.has(dayKey(d)) && !plannedDays.has(dayKey(d)))
  const needed = Math.max(0, habit.targetPerWeek - doneThisWeek - plannedDays.size)
  const working = [...blocks]
  const out: Block[] = []

  if (needed > 0 && candidates.length) {
    const chosen = new Set(spreadIndices(Math.min(needed, candidates.length), candidates.length))
    // first try the evenly spread days, then any remaining day
    const order = [...candidates.filter((_, i) => chosen.has(i)), ...candidates.filter((_, i) => !chosen.has(i))]
    for (const day of order) {
      if (out.length >= needed) break
      const slot = findSlotOnDay({
        day,
        minutes: habit.durationMin,
        blocks: working,
        busy,
        settings,
        now,
        preferredTime: habit.preferredTime,
      })
      if (!slot) continue
      const b: Block = {
        id: uid(),
        title: habit.name,
        start: new Date(slot.start).toISOString(),
        end: new Date(slot.end).toISOString(),
        category: habit.category,
        status: 'planned',
        habitId: habit.id,
      }
      working.push(b)
      out.push(b)
    }
  }
  out.sort((a, b) => a.start.localeCompare(b.start))
  return { blocks: out, missing: needed - out.length }
}

/** Next free slot for a missed block, within the next two weeks. */
export function findRescheduleSlot(
  block: Block,
  blocks: Block[],
  busy: BusyEvent[],
  settings: Settings,
  now: Date,
): Interval | null {
  const minutes = durationMin(block)
  for (let i = 0; i < 14; i++) {
    const slot = findSlotOnDay({
      day: addDays(startOfDay(now), i),
      minutes,
      blocks,
      busy,
      settings,
      now,
      excludeId: block.id,
    })
    if (slot) return slot
  }
  return null
}
