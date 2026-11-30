/**
 * Checklist helpers + the "paste from Claude" import format.
 *
 * Import format (JSON):
 * {
 *   "tasks": [
 *     {
 *       "title": "תרגיל בית 3",
 *       "course": "מבוא ללמידת מכונה",
 *       "deadline": "2026-12-08",
 *       "estimateHours": 8,
 *       "items": ["שאלה 1", "שאלה 2 – סעיפים א-ג"]
 *     }
 *   ]
 * }
 * A bare array of tasks is accepted too. Tasks are matched by course + title,
 * so pasting an updated version only changes deadline/estimate and adds new items.
 */
import { differenceInCalendarDays, startOfDay } from 'date-fns'
import type { Task } from '../types'
import { fromDayKey, uid } from './time'

export interface ImportedTask {
  title: string
  course?: string
  deadline: string
  estimateHours?: number
  items?: string[]
}

const norm = (s?: string) => (s ?? '').trim().replace(/\s+/g, ' ')
const sameTask = (a: { title: string; course?: string }, b: { title: string; course?: string }) =>
  norm(a.title) === norm(b.title) && norm(a.course) === norm(b.course)

export function parseImport(text: string): ImportedTask[] {
  // tolerate a ```json fenced block pasted straight from the chat
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '')
  const data = JSON.parse(cleaned)
  const list: unknown = Array.isArray(data) ? data : data?.tasks
  if (!Array.isArray(list)) throw new Error('לא מצאתי רשימת משימות בטקסט')
  return list.map((t, i) => {
    if (typeof t?.title !== 'string' || !t.title.trim()) throw new Error(`למשימה ${i + 1} אין כותרת`)
    if (typeof t.deadline !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t.deadline))
      throw new Error(`דדליין לא תקין ב"${t.title}" (צריך yyyy-mm-dd)`)
    return {
      title: norm(t.title),
      course: t.course ? norm(t.course) : undefined,
      deadline: t.deadline,
      estimateHours: typeof t.estimateHours === 'number' && t.estimateHours > 0 ? t.estimateHours : undefined,
      items: Array.isArray(t.items) ? t.items.filter((x: unknown) => typeof x === 'string' && x.trim()).map(norm) : [],
    }
  })
}

/** Merge imported tasks into the existing list. Returns the new list + what happened. */
export function mergeImport(existing: Task[], incoming: ImportedTask[], now = new Date()) {
  const tasks: (Task & { items: NonNullable<Task['items']> })[] = existing.map((t) => ({ ...t, items: [...(t.items ?? [])] }))
  const added: Task[] = []
  let updated = 0
  for (const inc of incoming) {
    const found = tasks.find((t) => sameTask(t, inc))
    if (found) {
      found.deadline = inc.deadline
      if (inc.estimateHours) found.estimateHours = inc.estimateHours
      for (const text of inc.items ?? []) {
        if (!found.items.some((it) => norm(it.text) === text)) found.items.push({ id: uid(), text, done: false })
      }
      updated++
    } else {
      const t: Task & { items: NonNullable<Task['items']> } = {
        id: uid(),
        title: inc.title,
        course: inc.course,
        deadline: inc.deadline,
        estimateHours: inc.estimateHours ?? 4,
        sessionMinutes: 90,
        bufferDays: 1,
        category: 'study',
        done: false,
        createdAt: now.toISOString(),
        items: (inc.items ?? []).map((text) => ({ id: uid(), text, done: false })),
      }
      tasks.push(t)
      added.push(t)
    }
  }
  return { tasks, added, updated }
}

export function deadlineLabel(deadline: string, now: Date) {
  const d = differenceInCalendarDays(fromDayKey(deadline), startOfDay(now))
  if (d < 0) return { text: `באיחור ${-d} ${-d === 1 ? 'יום' : 'ימים'}`, level: 'late' as const }
  if (d === 0) return { text: 'היום!', level: 'hot' as const }
  if (d === 1) return { text: 'מחר', level: 'hot' as const }
  if (d <= 3) return { text: `עוד ${d} ימים`, level: 'soon' as const }
  return { text: `עוד ${d} ימים`, level: 'ok' as const }
}

/** Open tasks first (by deadline), then done tasks (most recently done first). */
export function sortForChecklist(tasks: Task[]) {
  const open = tasks.filter((t) => !t.done).sort((a, b) => a.deadline.localeCompare(b.deadline))
  const done = tasks
    .filter((t) => t.done)
    .sort((a, b) => (b.doneAt ?? b.deadline).localeCompare(a.doneAt ?? a.deadline))
  return { open, done }
}
