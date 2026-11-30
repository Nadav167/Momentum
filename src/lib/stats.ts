import { addDays } from 'date-fns'
import type { Block, Category } from '../types'
import { durationMin } from './time'

export interface WeekStats {
  total: number
  past: number
  done: number
  partial: number
  missed: number
  unmarked: number
  /** 0..1, null when nothing has happened yet */
  adherence: number | null
  plannedMinutes: number
  doneMinutes: number
  byCategory: Partial<Record<Category, { planned: number; done: number }>>
  missedBlocks: Block[]
}

export const inWeek = (b: Block, weekStart: Date) => {
  const t = new Date(b.start)
  return t >= weekStart && t < addDays(weekStart, 7)
}

/**
 * Plan adherence: done = 1, partial = 0.5, missed / not marked = 0,
 * counted over blocks that already started.
 */
export function weekStats(blocks: Block[], weekStart: Date, now: Date): WeekStats {
  const week = blocks.filter((b) => inWeek(b, weekStart))
  const past = week.filter((b) => new Date(b.start) <= now)
  const s: WeekStats = {
    total: week.length,
    past: past.length,
    done: 0,
    partial: 0,
    missed: 0,
    unmarked: 0,
    adherence: null,
    plannedMinutes: 0,
    doneMinutes: 0,
    byCategory: {},
    missedBlocks: [],
  }
  for (const b of week) {
    const d = durationMin(b)
    const credit = b.status === 'done' ? d : b.status === 'partial' ? d / 2 : 0
    s.plannedMinutes += d
    s.doneMinutes += credit
    const c = (s.byCategory[b.category] ??= { planned: 0, done: 0 })
    c.planned += d
    c.done += credit
  }
  for (const b of past) {
    if (b.status === 'done') s.done++
    else if (b.status === 'partial') s.partial++
    else if (b.status === 'missed') {
      s.missed++
      s.missedBlocks.push(b)
    } else s.unmarked++
  }
  if (s.past) s.adherence = (s.done + s.partial / 2) / s.past
  return s
}

/** Past blocks that were never marked – the app nags about these. */
export const unmarkedBlocks = (blocks: Block[], now: Date) =>
  blocks
    .filter((b) => b.status === 'planned' && new Date(b.end) <= now)
    .sort((a, b) => a.start.localeCompare(b.start))
