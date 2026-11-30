import { describe, expect, it } from 'vitest'
import type { Block, Habit } from '../types'
import { habitSummary, weekStatus, weeklyStreak } from './habits'
import { weekStats } from './stats'

const habit = (checkins: string[], createdAt = '2026-10-01T00:00:00Z'): Habit => ({
  id: 'h',
  name: 'אימון',
  targetPerWeek: 3,
  durationMin: 60,
  category: 'workout',
  checkins,
  createdAt,
})

describe('habit added mid-week', () => {
  it('aims only for the days left this week', () => {
    // created Monday night, 6 a week: the week counts from Tuesday (5 of 7 days) → 4 this week
    const s = habitSummary({ ...habit([]), targetPerWeek: 6, createdAt: new Date('2026-11-30T23:45').toISOString() }, [], new Date('2026-12-01T09:00'), 0)
    expect(s.target).toBe(4)
    expect(s.status).toBe('on-track')
  })
})

describe('weekStatus', () => {
  it('classifies the week', () => {
    expect(weekStatus(3, 3, 2)).toBe('met')
    expect(weekStatus(1, 3, 4)).toBe('on-track')
    expect(weekStatus(1, 3, 2)).toBe('at-risk')
    expect(weekStatus(0, 3, 2)).toBe('failed')
  })
})

describe('weeklyStreak', () => {
  it('counts consecutive weeks that hit the target', () => {
    const dates = new Set([
      // week of Nov 15
      '2026-11-15', '2026-11-17', '2026-11-19',
      // week of Nov 22
      '2026-11-22', '2026-11-24', '2026-11-26',
    ])
    expect(weeklyStreak(dates, 3, new Date('2026-11-30T12:00'), 0)).toBe(2)
    dates.add('2026-11-29').add('2026-11-30').add('2026-12-01')
    expect(weeklyStreak(dates, 3, new Date('2026-12-01T12:00'), 0)).toBe(3)
  })
})

describe('habitSummary', () => {
  it('raises "never miss twice" after a missed week', () => {
    const s = habitSummary(habit(['2026-11-23']), [], new Date('2026-11-30T12:00'), 0)
    expect(s.neverMissTwice).toBe(true)
    expect(s.status).toBe('on-track')
  })
  it('counts done habit blocks as check-ins', () => {
    const b: Block = {
      id: 'b',
      title: 'אימון',
      start: new Date('2026-11-30T18:00').toISOString(),
      end: new Date('2026-11-30T19:00').toISOString(),
      category: 'workout',
      status: 'done',
      habitId: 'h',
    }
    const s = habitSummary(habit([]), [b], new Date('2026-11-30T20:00'), 0)
    expect(s.done).toBe(1)
    expect(s.doneToday).toBe(true)
  })
})

describe('weekStats', () => {
  it('computes adherence over blocks that already started', () => {
    const mk = (day: string, status: Block['status']): Block => ({
      id: day + status,
      title: 'x',
      start: new Date(`${day}T10:00`).toISOString(),
      end: new Date(`${day}T11:00`).toISOString(),
      category: 'study',
      status,
    })
    const blocks = [
      mk('2026-11-29', 'done'),
      mk('2026-11-30', 'partial'),
      mk('2026-11-30', 'missed'),
      mk('2026-12-02', 'planned'), // future
    ]
    const s = weekStats(blocks, new Date('2026-11-29T00:00'), new Date('2026-11-30T12:00'))
    expect(s.past).toBe(3)
    expect(s.adherence).toBeCloseTo(0.5)
    expect(s.doneMinutes).toBe(90)
  })
})
