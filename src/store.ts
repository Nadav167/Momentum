import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Block, BlockStatus, BusyEvent, Habit, Settings, Task, WeeklyReview } from './types'
import { DEFAULT_SETTINGS } from './types'
import { uid } from './lib/time'

interface State {
  blocks: Block[]
  habits: Habit[]
  tasks: Task[]
  busy: BusyEvent[]
  reviews: Record<string, WeeklyReview>
  settings: Settings

  addBlocks: (b: Block[]) => void
  updateBlock: (id: string, patch: Partial<Block>) => void
  deleteBlock: (id: string) => void
  setStatus: (id: string, status: BlockStatus) => void

  addHabit: (h: Omit<Habit, 'id' | 'checkins' | 'createdAt'>) => void
  updateHabit: (id: string, patch: Partial<Habit>) => void
  deleteHabit: (id: string) => void
  toggleCheckin: (habitId: string, day: string) => void

  addTask: (t: Omit<Task, 'id' | 'done' | 'createdAt'>) => string
  updateTask: (id: string, patch: Partial<Task>) => void
  deleteTask: (id: string) => void

  setBusy: (events: BusyEvent[], rangeStart: string, rangeEnd: string) => void
  setReview: (weekKey: string, r: WeeklyReview) => void
  updateSettings: (patch: Partial<Settings>) => void
  importData: (json: string) => void
}

const isFuturePlanned = (b: Block) => b.status === 'planned' && new Date(b.start) > new Date()

export const useStore = create<State>()(
  persist(
    (set) => ({
      blocks: [],
      habits: [],
      tasks: [],
      busy: [],
      reviews: {},
      settings: DEFAULT_SETTINGS,

      addBlocks: (b) => set((s) => ({ blocks: [...s.blocks, ...b] })),
      updateBlock: (id, patch) => set((s) => ({ blocks: s.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) })),
      deleteBlock: (id) => set((s) => ({ blocks: s.blocks.filter((b) => b.id !== id) })),
      setStatus: (id, status) =>
        set((s) => ({ blocks: s.blocks.map((b) => (b.id === id ? { ...b, status } : b)) })),

      addHabit: (h) =>
        set((s) => ({ habits: [...s.habits, { ...h, id: uid(), checkins: [], createdAt: new Date().toISOString() }] })),
      updateHabit: (id, patch) => set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) })),
      deleteHabit: (id) =>
        set((s) => ({
          habits: s.habits.filter((h) => h.id !== id),
          blocks: s.blocks.filter((b) => !(b.habitId === id && isFuturePlanned(b))),
        })),
      toggleCheckin: (habitId, day) =>
        set((s) => ({
          habits: s.habits.map((h) =>
            h.id !== habitId
              ? h
              : { ...h, checkins: h.checkins.includes(day) ? h.checkins.filter((d) => d !== day) : [...h.checkins, day] },
          ),
        })),

      addTask: (t) => {
        const id = uid()
        set((s) => ({ tasks: [...s.tasks, { ...t, id, done: false, createdAt: new Date().toISOString() }] }))
        return id
      },
      updateTask: (id, patch) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      deleteTask: (id) =>
        set((s) => ({
          tasks: s.tasks.filter((t) => t.id !== id),
          blocks: s.blocks.filter((b) => !(b.taskId === id && isFuturePlanned(b))),
        })),

      // replace cached calendar events inside the synced range, keep the rest
      setBusy: (events, rangeStart, rangeEnd) =>
        set((s) => ({
          busy: [...s.busy.filter((e) => e.end <= rangeStart || e.start >= rangeEnd), ...events],
        })),
      setReview: (weekKey, r) => set((s) => ({ reviews: { ...s.reviews, [weekKey]: r } })),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      importData: (json) => {
        const d = JSON.parse(json)
        if (!Array.isArray(d.blocks) || !Array.isArray(d.habits) || !Array.isArray(d.tasks)) {
          throw new Error('קובץ לא תקין')
        }
        set({
          blocks: d.blocks,
          habits: d.habits,
          tasks: d.tasks,
          busy: d.busy ?? [],
          reviews: d.reviews ?? {},
          settings: { ...DEFAULT_SETTINGS, ...d.settings },
        })
      },
    }),
    { name: 'habit-planner', version: 1 },
  ),
)

export const exportData = () => {
  const { blocks, habits, tasks, busy, reviews, settings } = useStore.getState()
  return JSON.stringify({ blocks, habits, tasks, busy, reviews, settings }, null, 2)
}
