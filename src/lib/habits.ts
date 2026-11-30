import { addDays, differenceInCalendarDays, startOfDay } from 'date-fns'
import type { Block, Habit } from '../types'
import { dayKey, weekDays, weekStartOf } from './time'

export type WeekStatus = 'met' | 'on-track' | 'at-risk' | 'failed'

/** All days the habit was done: manual check-ins + done/partial habit blocks ("showing up counts"). */
export function habitDates(habit: Habit, blocks: Block[]): Set<string> {
  const s = new Set(habit.checkins)
  for (const b of blocks) {
    if (b.habitId === habit.id && (b.status === 'done' || b.status === 'partial')) s.add(dayKey(b.start))
  }
  return s
}

export const countInWeek = (dates: Set<string>, weekStart: Date) =>
  weekDays(weekStart).filter((d) => dates.has(dayKey(d))).length

/**
 * @param availableDays days left this week on which a session can still happen
 */
export function weekStatus(done: number, target: number, availableDays: number): WeekStatus {
  const needed = target - done
  if (needed <= 0) return 'met'
  if (needed > availableDays) return 'failed'
  if (needed === availableDays) return 'at-risk'
  return 'on-track'
}

/** Consecutive weeks (ending now) in which the weekly target was met. */
export function weeklyStreak(dates: Set<string>, target: number, today: Date, weekStartsOn: 0 | 1): number {
  const current = weekStartOf(today, weekStartsOn)
  let streak = countInWeek(dates, current) >= target ? 1 : 0
  for (let i = 1; i < 520; i++) {
    if (countInWeek(dates, addDays(current, -7 * i)) >= target) streak++
    else break
  }
  return streak
}

export interface HabitSummary {
  done: number
  target: number
  status: WeekStatus
  streak: number
  doneToday: boolean
  /** last week was missed and this week isn't safe yet → "never miss twice" */
  neverMissTwice: boolean
  /** remaining sessions needed this week */
  needed: number
  dates: Set<string>
}

export function habitSummary(habit: Habit, blocks: Block[], today: Date, weekStartsOn: 0 | 1): HabitSummary {
  const dates = habitDates(habit, blocks)
  const ws = weekStartOf(today, weekStartsOn)
  const done = countInWeek(dates, ws)
  const doneToday = dates.has(dayKey(today))
  const daysLeft = 7 - differenceInCalendarDays(startOfDay(today), ws) // including today
  const available = daysLeft - (doneToday ? 1 : 0)
  // A habit added mid-week aims for its share of the week (from the next day if added in the evening),
  // so it doesn't start out "failed"
  const c = new Date(habit.createdAt)
  const created = c.getHours() >= 18 ? addDays(startOfDay(c), 1) : startOfDay(c)
  const daysOfWeek = created > ws ? Math.max(0, 7 - differenceInCalendarDays(created, ws)) : 7
  const target = daysOfWeek >= 7 ? habit.targetPerWeek : Math.max(1, Math.min(habit.targetPerWeek, Math.round((habit.targetPerWeek * daysOfWeek) / 7)))
  const status = weekStatus(done, target, available)

  const lastWeek = addDays(ws, -7)
  const existedLastWeek = new Date(habit.createdAt) < ws
  const lastWeekMet = countInWeek(dates, lastWeek) >= habit.targetPerWeek

  return {
    done,
    target,
    status,
    streak: weeklyStreak(dates, habit.targetPerWeek, today, weekStartsOn),
    doneToday,
    neverMissTwice: existedLastWeek && !lastWeekMet && status !== 'met',
    needed: Math.max(0, target - done),
    dates,
  }
}

export const STATUS_LABEL: Record<WeekStatus, string> = {
  met: 'עמדת ביעד',
  'on-track': 'בדרך',
  'at-risk': 'בסיכון',
  failed: 'השבוע לא ייסגר',
}
