/**
 * Streak trackers ("days without smoking").
 * The count runs on its own: it only restarts when a slip is logged.
 * The best streak is kept, so one slip never erases what was achieved.
 */
import { addDays, differenceInCalendarDays, startOfDay } from 'date-fns'
import type { StreakHabit } from '../types'
import { DAY_MS, dayKey } from './time'

export const MILESTONES = [1, 3, 7, 14, 21, 30, 60, 90, 180, 365]

export interface StreakStats {
  /** full days in the current streak */
  days: number
  /** hours past the full days */
  hours: number
  /** start of the current streak */
  since: Date
  bestDays: number
  slipCount: number
  /** next milestone (days) and how far along we are, 0..1 */
  next: number | null
  progress: number
  /** last reached milestone, if any */
  reached: number | null
}

const sortedSlips = (h: StreakHabit) => [...h.slips].sort()

export function streakStats(h: StreakHabit, now: Date): StreakStats {
  const slips = sortedSlips(h).filter((s) => s <= now.toISOString())
  const since = new Date(slips.length ? slips[slips.length - 1] : h.startAt)
  const ms = Math.max(0, now.getTime() - since.getTime())
  const days = Math.floor(ms / DAY_MS)
  const hours = Math.floor((ms % DAY_MS) / 3_600_000)

  // best = longest segment between start / slips / now
  const points = [h.startAt, ...slips].map((s) => new Date(s).getTime())
  let best = 0
  for (let i = 0; i < points.length; i++) {
    const end = i + 1 < points.length ? points[i + 1] : now.getTime()
    best = Math.max(best, Math.floor((end - points[i]) / DAY_MS))
  }

  const next = MILESTONES.find((m) => m > days) ?? null
  const reachedList = MILESTONES.filter((m) => m <= days)
  const reached = reachedList.length ? reachedList[reachedList.length - 1] : null
  const prev = reached ?? 0
  const progress = next ? (ms / DAY_MS - prev) / (next - prev) : 1

  return { days, hours, since, bestDays: best, slipCount: slips.length, next, progress: Math.min(1, Math.max(0, progress)), reached }
}

export type DayState = 'before' | 'clean' | 'slip' | 'today' | 'future'

/** State of each of the last `n` days (oldest first), for the mini calendar. */
export function recentDays(h: StreakHabit, now: Date, n = 28): { key: string; date: Date; state: DayState }[] {
  const slipDays = new Set(h.slips.map((s) => dayKey(s)))
  const startDay = startOfDay(new Date(h.startAt))
  const today = startOfDay(now)
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, i - n + 1)
    const key = dayKey(date)
    let state: DayState
    if (date < startDay) state = 'before'
    else if (slipDays.has(key)) state = 'slip'
    else if (differenceInCalendarDays(date, today) === 0) state = 'today'
    else state = 'clean'
    return { key, date, state }
  })
}

export function milestoneLabel(days: number) {
  if (days === 1) return 'יום'
  if (days === 7) return 'שבוע'
  if (days === 14) return 'שבועיים'
  if (days === 30) return 'חודש'
  if (days === 60) return 'חודשיים'
  if (days === 90) return '3 חודשים'
  if (days === 180) return 'חצי שנה'
  if (days === 365) return 'שנה'
  return `${days} ימים`
}
