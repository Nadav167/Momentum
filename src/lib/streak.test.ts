import { describe, expect, it } from 'vitest'
import type { StreakHabit } from '../types'
import { recentDays, streakStats } from './streak'

const h = (startAt: string, slips: string[] = []): StreakHabit => ({
  id: 's',
  name: 'ימים ללא עישון',
  startAt: new Date(startAt).toISOString(),
  slips: slips.map((s) => new Date(s).toISOString()),
  createdAt: '',
})

describe('streakStats', () => {
  it('counts full days and hours since the start', () => {
    const s = streakStats(h('2026-11-30T09:00'), new Date('2026-12-03T15:30'))
    expect(s.days).toBe(3)
    expect(s.hours).toBe(6)
    expect(s.reached).toBe(3)
    expect(s.next).toBe(7)
  })
  it('restarts after a slip but keeps the best streak', () => {
    const s = streakStats(h('2026-11-01T09:00', ['2026-11-11T20:00']), new Date('2026-11-14T20:00'))
    expect(s.days).toBe(3)
    expect(s.bestDays).toBe(10)
    expect(s.slipCount).toBe(1)
  })
  it('progress to the next milestone', () => {
    const s = streakStats(h('2026-11-30T00:00'), new Date('2026-12-02T00:00')) // 2 days, between 1 and 3
    expect(s.progress).toBeCloseTo(0.5)
  })
})

describe('recentDays', () => {
  it('marks days before the start, clean days, slips and today', () => {
    const days = recentDays(h('2026-11-28T10:00', ['2026-11-29T21:00']), new Date('2026-11-30T12:00'), 4)
    expect(days.map((d) => d.state)).toEqual(['before', 'clean', 'slip', 'today'])
  })
})
