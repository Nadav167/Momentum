/**
 * Re-arranging the homework blocks (runs when a task is marked done, or from "סדר מחדש").
 *
 * 1. Blocks still planned for tasks that are done are removed, and so are blocks whose checklist
 *    items are all checked (see lib/links); one already under way is marked done instead.
 * 2. Every coming homework block (has a taskId, still planned, not a Zoom session, starts at least
 *    10 minutes from now) is lifted out and placed again, most urgent task first, keeping the order of
 *    each task's blocks and their lengths and titles. Everything else stays put: lectures, gym,
 *    recordings, Zoom sessions, blocks already done, and blocks placed by hand (pinned).
 * 3. Where a block goes, in order of preference:
 *    - never in the hours settings.noHomework keeps free (Friday only 10–18; Saturday from 10, not 13–16);
 *    - afternoons before mornings (mornings only when nothing else fits before the deadline);
 *    - the day closest to where the block was (the plan keeps its shape: work stays spread
 *      over the weeks, after the lectures it needs), earlier rather than later on a tie;
 *    - touching what is already there that day, so the day has no gaps;
 *    - finished `bufferDays` before the deadline; only if that's impossible, up to the deadline itself.
 *    No more than `maxPlannedHoursPerDay` of homework on one day, unless nothing else fits.
 */
import { addDays, differenceInCalendarDays, startOfDay } from 'date-fns'
import { DEFAULT_SETTINGS, type Block, type BusyEvent, type Settings, type Task } from '../types'
import { freeSlotsInDay, type Interval } from './scheduler'
import { dayKey, fromDayKey, MIN } from './time'
import { itemsAllDone } from './links'

export interface ReplanResult {
  blocks: Block[]
  removed: number
  moved: number
  /** titles of blocks that found no place and were left where they were */
  unplaced: string[]
}

const NOON = 12

/** lexicographic a < b */
const less = (a: number[], b: number[]) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]
  return false
}
const LEAD = 10 * MIN

export const isMovable = (b: Block, now: number, open: Set<string>) =>
  !!b.taskId &&
  open.has(b.taskId) &&
  b.status === 'planned' &&
  !b.pinned &&
  !/זום|הקלטה|השלמת הרצאה/.test(b.title) &&
  new Date(b.start).getTime() >= now + LEAD

export function replan(blocks: Block[], busy: BusyEvent[], tasks: Task[], settings: Settings, nowDate: Date): ReplanResult {
  const now = nowDate.getTime()
  const done = new Set(tasks.filter((t) => t.done).map((t) => t.id))
  const open = new Set(tasks.filter((t) => !t.done).map((t) => t.id))

  // 1. leftovers of finished tasks and of finished questions
  const taskById = new Map(tasks.map((t) => [t.id, t]))
  const finished = (b: Block) => {
    if (!b.taskId || b.status !== 'planned' || Date.parse(b.end) <= now) return false
    if (done.has(b.taskId)) return true
    const t = taskById.get(b.taskId)
    return !!t?.items?.length && itemsAllDone(b, t.items)
  }
  let removed = 0
  const kept: Block[] = []
  for (const b of blocks) {
    if (!finished(b)) kept.push(b)
    else if (Date.parse(b.start) < now) kept.push({ ...b, status: 'done' }) // under way: count it as done
    else removed++
  }

  // 2. lift the movable blocks out
  const movable = kept.filter((b) => isMovable(b, now, open))
  const fixed = kept.filter((b) => !isMovable(b, now, open))
  const taken: Interval[] = [
    ...fixed.filter((b) => b.status !== 'missed').map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) })),
    ...busy.map((e) => ({ start: Date.parse(e.start), end: Date.parse(e.end) })),
  ]
  const homeworkMin: Record<string, number> = {}
  const addMin = (day: string, m: number) => (homeworkMin[day] = (homeworkMin[day] ?? 0) + m)
  for (const b of fixed) if (b.taskId && b.status !== 'missed') addMin(dayKey(b.start), (Date.parse(b.end) - Date.parse(b.start)) / MIN)

  const taskOf = new Map(tasks.map((t) => [t.id, t]))
  const order = [...movable].sort((a, b) => {
    const ta = taskOf.get(a.taskId!)!
    const tb = taskOf.get(b.taskId!)!
    return ta.deadline.localeCompare(tb.deadline) || ta.createdAt.localeCompare(tb.createdAt) || a.start.localeCompare(b.start)
  })

  const placed = new Map<string, Interval>()
  const unplaced: string[] = []
  const lastEnd = new Map<string, number>() // per task: where its previous block ends
  const today = startOfDay(nowDate)

  for (const b of order) {
    const task = taskOf.get(b.taskId!)!
    const len = Date.parse(b.end) - Date.parse(b.start)
    const notBefore = Math.max(now + LEAD, lastEnd.get(task.id) ?? 0)
    const deadline = fromDayKey(task.deadline)
    const wasDay = differenceInCalendarDays(new Date(b.start), today)
    const pick = (lastDay: Date, capped: boolean) => {
      let best: { slot: Interval; score: number[] } | null = null
      const days = differenceInCalendarDays(lastDay, today)
      for (let i = 0; i <= days; i++) {
        const day = addDays(today, i)
        const k = dayKey(day)
        if (capped && (homeworkMin[k] ?? 0) + len / MIN > settings.maxPlannedHoursPerDay * 60) continue
        const noon = new Date(day).setHours(NOON, 0, 0, 0)
        const closed = (settings.noHomework ?? DEFAULT_SETTINGS.noHomework ?? {})[day.getDay()] ?? []
        const dayTaken = closed.length
          ? [...taken, ...closed.map(([a, z]) => ({ start: new Date(day).setHours(a, 0, 0, 0), end: new Date(day).setHours(z, 0, 0, 0) }))]
          : taken
        for (const s of freeSlotsInDay(day, dayTaken, settings, notBefore)) {
          if (s.end - s.start < len) continue
          const touchesBefore = taken.some((t) => t.end === s.start)
          const touchesAfter = taken.some((t) => t.start === s.end)
          const options: [number, boolean][] = [
            [s.start, touchesBefore],
            [s.end - len, touchesAfter],
          ]
          if (noon > s.start && noon + len <= s.end) options.push([noon, false])
          for (const [start, touching] of options) {
            const tier = start < noon ? 1 : 0
            const score = [tier, Math.abs(i - wasDay), i > wasDay ? 1 : 0, touching ? 0 : 1, start]
            if (!best || less(score, best.score)) best = { slot: { start, end: start + len }, score }
          }
        }
      }
      return best?.slot ?? null
    }
    const buffered = addDays(deadline, -Math.max(0, task.bufferDays ?? 0))
    const slot = pick(buffered, true) ?? pick(deadline, true) ?? pick(deadline, false)
    if (!slot) {
      unplaced.push(b.title)
      const keep = { start: Date.parse(b.start), end: Date.parse(b.end) }
      taken.push(keep)
      lastEnd.set(task.id, keep.end)
      continue
    }
    placed.set(b.id, slot)
    taken.push(slot)
    addMin(dayKey(new Date(slot.start)), len / MIN)
    lastEnd.set(task.id, slot.end)
  }

  let moved = 0
  const out = kept.map((b) => {
    const s = placed.get(b.id)
    if (!s) return b
    const start = new Date(s.start).toISOString()
    if (start === new Date(b.start).toISOString()) return b
    moved++
    return { ...b, start, end: new Date(s.end).toISOString() }
  })
  return { blocks: out, removed, moved, unplaced }
}
