import { describe, expect, it } from 'vitest'
import type { Block, Habit, Settings, Task } from '../types'
import { DEFAULT_SETTINGS } from '../types'
import {
  findRescheduleSlot,
  freeSlotsInDay,
  planHabitWeek,
  planTask,
  splitIntoSessions,
  spreadIndices,
} from './scheduler'
import { dayKey, durationMin } from './time'

const settings: Settings = { ...DEFAULT_SETTINGS, dayStartHour: 8, dayEndHour: 22, maxPlannedHoursPerDay: 6, breakMinutes: 0 }
const local = (s: string) => new Date(s) // "2026-11-30T09:00" = local time
const block = (start: string, end: string, extra: Partial<Block> = {}): Block => ({
  id: Math.random().toString(36),
  title: 'x',
  start: local(start).toISOString(),
  end: local(end).toISOString(),
  category: 'study',
  status: 'planned',
  ...extra,
})

describe('helpers', () => {
  it('splits work into sessions and merges tiny remainders', () => {
    expect(splitIntoSessions(300, 90)).toEqual([90, 90, 90, 30])
    expect(splitIntoSessions(200, 90)).toEqual([90, 120]) // 110 rounded up to the 15-min grid
    expect(splitIntoSessions(0, 90)).toEqual([])
  })
  it('spreads sessions evenly starting today', () => {
    expect(spreadIndices(3, 9)).toEqual([0, 3, 6])
    expect(spreadIndices(4, 2)).toEqual([0, 0, 1, 1])
  })
})

describe('freeSlotsInDay', () => {
  it('returns gaps between events inside working hours', () => {
    const day = local('2026-11-30T00:00')
    const taken = [block('2026-11-30T10:00', '2026-11-30T12:00')].map((b) => ({
      start: new Date(b.start).getTime(),
      end: new Date(b.end).getTime(),
    }))
    const slots = freeSlotsInDay(day, taken, settings, day.getTime())
    expect(slots.map((s) => [new Date(s.start).getHours(), new Date(s.end).getHours()])).toEqual([
      [8, 10],
      [12, 22],
    ])
  })
  it('never offers time in the past', () => {
    const day = local('2026-11-30T00:00')
    const slots = freeSlotsInDay(day, [], settings, local('2026-11-30T13:07').getTime())
    expect(new Date(slots[0].start).getMinutes()).toBe(15)
    expect(new Date(slots[0].start).getHours()).toBe(13)
  })
})

describe('planTask', () => {
  const now = local('2026-11-30T09:00') // Monday
  const task: Task = {
    id: 't1',
    title: 'תרגיל בית',
    deadline: '2026-12-08',
    estimateHours: 6,
    sessionMinutes: 90,
    bufferDays: 2,
    category: 'study',
    done: false,
    createdAt: now.toISOString(),
  }

  it('spreads sessions from today and finishes before the buffer', () => {
    const plan = planTask(task, [], [], settings, now)
    expect(plan.blocks).toHaveLength(4)
    expect(plan.unplacedMinutes).toBe(0)
    expect(dayKey(plan.blocks[0].start)).toBe('2026-11-30')
    const lastDay = dayKey(plan.blocks[plan.blocks.length - 1].start)
    expect(lastDay <= '2026-12-06').toBe(true)
    // spread: no two sessions on the same day
    expect(new Set(plan.blocks.map((b) => dayKey(b.start))).size).toBe(4)
  })

  it('counts already done and planned work', () => {
    const existing = [
      block('2026-11-29T10:00', '2026-11-29T12:00', { taskId: 't1', status: 'done' }),
      block('2026-12-01T10:00', '2026-12-01T12:00', { taskId: 't1' }),
    ]
    const plan = planTask(task, existing, [], settings, now)
    expect(plan.remainingMinutes).toBe(120)
  })

  it('respects the daily cap and reports what did not fit', () => {
    const tight: Task = { ...task, deadline: '2026-11-30', bufferDays: 0, estimateHours: 10 }
    const plan = planTask(tight, [], [], settings, now)
    const placed = plan.blocks.reduce((s, b) => s + durationMin(b), 0)
    expect(placed).toBeLessThanOrEqual(6 * 60)
    expect(plan.unplacedMinutes).toBe(600 - placed)
  })

  it('falls back to buffer days when the internal deadline is full', () => {
    const t: Task = { ...task, deadline: '2026-12-01', bufferDays: 1, estimateHours: 9 }
    const plan = planTask(t, [], [], settings, now)
    expect(plan.usedBuffer).toBe(true)
    expect(plan.blocks.some((b) => dayKey(b.start) === '2026-12-01')).toBe(true)
  })
})

describe('planHabitWeek', () => {
  it('schedules the missing workouts at the preferred time on spread days', () => {
    const now = local('2026-11-29T07:00') // Sunday, start of week
    const habit: Habit = {
      id: 'h1',
      name: 'אימון',
      targetPerWeek: 3,
      durationMin: 60,
      preferredTime: '18:00',
      category: 'workout',
      checkins: [],
      createdAt: now.toISOString(),
    }
    const { blocks, missing } = planHabitWeek(habit, 0, local('2026-11-29T00:00'), [], [], settings, now)
    expect(missing).toBe(0)
    expect(blocks).toHaveLength(3)
    expect(blocks.every((b) => new Date(b.start).getHours() === 18)).toBe(true)
    expect(blocks.map((b) => dayKey(b.start))).toEqual(['2026-11-29', '2026-12-01', '2026-12-03'])
  })
})

describe('findRescheduleSlot', () => {
  it('moves a missed block to the next free slot', () => {
    const now = local('2026-11-30T20:30')
    const missed = block('2026-11-30T10:00', '2026-11-30T12:00', { status: 'missed' })
    const slot = findRescheduleSlot(missed, [missed], [], settings, now)!
    // only 1.5h left today (until 22:00) → tomorrow 08:00
    expect(dayKey(new Date(slot.start))).toBe('2026-12-01')
    expect(new Date(slot.start).getHours()).toBe(8)
  })
})
