import { describe, expect, it } from 'vitest'
import { replan } from './replan'
import { DEFAULT_SETTINGS, type Block, type Task } from '../types'

const settings = { ...DEFAULT_SETTINGS, dayStartHour: 9, dayEndHour: 25, freeFromHour: 22, breakMinutes: 0, maxPlannedHoursPerDay: 7 }
const task = (id: string, deadline: string, done = false): Task => ({
  id, title: id, deadline, estimateHours: 4, sessionMinutes: 120, bufferDays: 1, category: 'study', done, createdAt: '2026-11-30T00:00:00Z',
})
const block = (id: string, taskId: string | undefined, start: string, end: string, extra: Partial<Block> = {}): Block => ({
  id, title: id, start: new Date(start).toISOString(), end: new Date(end).toISOString(), category: 'study', status: 'planned', taskId, ...extra,
})
const hm = (iso: string) => new Date(iso).toTimeString().slice(0, 5)
const wd = (iso: string) => new Date(iso).getDay()

// Friday 4.12.2026 17:00
const now = new Date('2026-12-04T17:00:00')

describe('replan', () => {
  it('removes what is left of a finished task', () => {
    const r = replan([block('a', 'T', '2026-12-06T17:30', '2026-12-06T19:30')], [], [task('T', '2026-12-09', true)], settings, now)
    expect(r.removed).toBe(1)
    expect(r.blocks).toHaveLength(0)
  })

  it('keeps Saturday 13–16 and mornings free, touching what is there', () => {
    const blocks = [
      block('gym', undefined, '2026-12-06T15:30', '2026-12-06T17:30', { habitId: 'h' }), // Sunday
      block('sat', 'T', '2026-12-05T12:00', '2026-12-05T14:00'), // runs into Saturday 13–16
      block('mon-morning', 'T', '2026-12-07T09:00', '2026-12-07T11:00'),
    ]
    const r = replan(blocks, [], [task('T', '2026-12-20')], settings, now)
    const sat = r.blocks.find((b) => b.id === 'sat')!
    const mon = r.blocks.find((b) => b.id === 'mon-morning')!
    expect(wd(sat.start)).toBe(6) // stays on Saturday…
    expect(hm(sat.start)).toBe('16:00') // …after the free afternoon
    expect(wd(mon.start)).toBe(1) // stays on Monday…
    expect(hm(mon.start)).toBe('12:00') // …but not in the morning
    expect(r.moved).toBe(2)
  })

  it('keeps Friday to 10–18', () => {
    const r = replan([block('fri', 'T', '2026-12-11T18:30', '2026-12-11T20:30')], [], [task('T', '2026-12-20')], settings, now)
    const fri = r.blocks[0]
    expect(Date.parse(fri.end) <= Date.parse('2026-12-11T18:00') || wd(fri.start) !== 5).toBe(true)
  })

  it('keeps the order of a task\'s blocks and uses the weekend when nothing else fits', () => {
    // due Saturday: Friday evening/Saturday are the only room left
    const blocks = [block('q1', 'T', '2026-12-05T18:00', '2026-12-05T20:00'), block('q2', 'T', '2026-12-05T20:00', '2026-12-05T21:00')]
    const r = replan(blocks, [], [task('T', '2026-12-05')], settings, now)
    const [q1, q2] = ['q1', 'q2'].map((id) => r.blocks.find((b) => b.id === id)!)
    expect(Date.parse(q1.end)).toBeLessThanOrEqual(Date.parse(q2.start))
    expect(Date.parse(q2.end)).toBeLessThanOrEqual(Date.parse('2026-12-05T22:00'))
  })

  it('leaves Zoom sessions, recordings and done blocks alone', () => {
    const blocks = [
      block('zoom', 'T', '2026-12-05T10:00', '2026-12-05T12:00', { title: 'זום עם השותף' }),
      block('rec', undefined, '2026-12-05T13:00', '2026-12-05T15:00', { title: 'הרצאה (הקלטה)' }),
    ]
    const r = replan(blocks, [], [task('T', '2026-12-20')], settings, now)
    expect(r.moved).toBe(0)
  })
})

describe('replan after ticking a question', () => {
  it('removes the blocks of checked questions only', () => {
    const t: Task = { ...task('T', '2026-12-20'), items: [
      { id: '1', text: 'שאלה 1', done: true },
      { id: '2', text: 'שאלה 2', done: false },
    ] }
    const blocks = [
      block('b1', 'T', '2026-12-07T12:00', '2026-12-07T14:00', { title: 'מטלה – שאלה 1' }),
      block('b2', 'T', '2026-12-08T12:00', '2026-12-08T14:00', { title: 'מטלה – שאלה 2' }),
      block('b12', 'T', '2026-12-09T12:00', '2026-12-09T14:00', { title: 'מטלה – שאלות 1–2' }),
    ]
    const r = replan(blocks, [], [t], settings, now)
    expect(r.blocks.map((b) => b.id).sort()).toEqual(['b12', 'b2'])
    expect(r.removed).toBe(1)
  })
})
