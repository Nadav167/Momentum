import { describe, expect, it } from 'vitest'
import { deadlineLabel, mergeImport, parseImport, sortForChecklist } from './checklist'
import type { Task } from '../types'

const json = `\`\`\`json
{"tasks":[{"title":"תרגיל בית 3","course":"מבוא ללמידת מכונה","deadline":"2026-12-08","estimateHours":8,"items":["שאלה 1","שאלה 2"]}]}
\`\`\``

describe('parseImport', () => {
  it('accepts a fenced JSON block from the chat', () => {
    const t = parseImport(json)
    expect(t).toHaveLength(1)
    expect(t[0].items).toEqual(['שאלה 1', 'שאלה 2'])
  })
  it('rejects a bad deadline', () => {
    expect(() => parseImport('[{"title":"x","deadline":"8.12"}]')).toThrow()
  })
})

describe('mergeImport', () => {
  it('adds new tasks and merges updates by course + title', () => {
    const first = mergeImport([], parseImport(json))
    expect(first.added).toHaveLength(1)
    const tasks: Task[] = first.tasks
    tasks[0].items![0].done = true

    const again = mergeImport(
      tasks,
      parseImport(
        '[{"title":"תרגיל בית 3","course":"מבוא ללמידת מכונה","deadline":"2026-12-10","items":["שאלה 1","שאלה 3"]}]',
      ),
    )
    expect(again.added).toHaveLength(0)
    expect(again.updated).toBe(1)
    expect(again.tasks[0].deadline).toBe('2026-12-10')
    expect(again.tasks[0].items!.map((i) => [i.text, i.done])).toEqual([
      ['שאלה 1', true],
      ['שאלה 2', false],
      ['שאלה 3', false],
    ])
  })
})

describe('deadlineLabel / sort', () => {
  const now = new Date('2026-11-30T12:00')
  it('labels deadlines', () => {
    expect(deadlineLabel('2026-11-30', now).level).toBe('hot')
    expect(deadlineLabel('2026-11-28', now).text).toBe('באיחור 2 ימים')
    expect(deadlineLabel('2026-12-10', now).level).toBe('ok')
  })
  it('puts open tasks first by deadline', () => {
    const base = { estimateHours: 1, sessionMinutes: 60, bufferDays: 0, category: 'study' as const, createdAt: '' }
    const { open, done } = sortForChecklist([
      { ...base, id: 'a', title: 'a', deadline: '2026-12-09', done: false },
      { ...base, id: 'b', title: 'b', deadline: '2026-12-01', done: false },
      { ...base, id: 'c', title: 'c', deadline: '2026-11-29', done: true, doneAt: '2026-11-29T10:00:00Z' },
    ])
    expect(open.map((t) => t.id)).toEqual(['b', 'a'])
    expect(done.map((t) => t.id)).toEqual(['c'])
  })
})
