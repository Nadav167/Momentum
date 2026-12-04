import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Block, BlockStatus, BusyEvent, Habit, Settings, StreakHabit, Task, WeeklyReview } from './types'
import { mergeImport, parseImport } from './lib/checklist'
import { DEFAULT_SETTINGS } from './types'
import { uid } from './lib/time'

interface State {
  blocks: Block[]
  habits: Habit[]
  streaks: StreakHabit[]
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

  addStreak: (name: string, startAt: string) => string
  logSlip: (id: string) => void
  undoSlip: (id: string) => void
  deleteStreak: (id: string) => void

  addTask: (t: Omit<Task, 'id' | 'done' | 'createdAt'>) => string
  updateTask: (id: string, patch: Partial<Task>) => void
  deleteTask: (id: string) => void
  setTaskDone: (id: string, done: boolean) => void
  /** replace the blocks with a re-arranged set (see lib/replan) */
  setBlocks: (blocks: Block[]) => void
  addItem: (taskId: string, text: string) => void
  toggleItem: (taskId: string, itemId: string) => void
  deleteItem: (taskId: string, itemId: string) => void
  /** paste-from-Claude import; returns ids of newly added tasks */
  importTasks: (text: string) => { added: string[]; updated: number }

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
      streaks: [],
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

      addStreak: (name, startAt) => {
        const id = uid()
        set((s) => ({ streaks: [...s.streaks, { id, name, startAt, slips: [], createdAt: new Date().toISOString() }] }))
        return id
      },
      logSlip: (id) =>
        set((s) => ({
          streaks: s.streaks.map((h) => (h.id === id ? { ...h, slips: [...h.slips, new Date().toISOString()] } : h)),
        })),
      undoSlip: (id) =>
        set((s) => ({
          streaks: s.streaks.map((h) => (h.id === id ? { ...h, slips: [...h.slips].sort().slice(0, -1) } : h)),
        })),
      deleteStreak: (id) => set((s) => ({ streaks: s.streaks.filter((h) => h.id !== id) })),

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

      setBlocks: (blocks) => set({ blocks }),
      setTaskDone: (id, done) =>
        set((s) => ({
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, done, doneAt: done ? new Date().toISOString() : undefined } : t)),
        })),
      addItem: (taskId, text) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId ? { ...t, items: [...(t.items ?? []), { id: uid(), text, done: false }] } : t,
          ),
        })),
      toggleItem: (taskId, itemId) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId
              ? { ...t, items: (t.items ?? []).map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) }
              : t,
          ),
        })),
      deleteItem: (taskId, itemId) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId ? { ...t, items: (t.items ?? []).filter((i) => i.id !== itemId) } : t,
          ),
        })),
      importTasks: (text) => {
        const { tasks, added, updated } = mergeImport(useStore.getState().tasks, parseImport(text))
        set({ tasks })
        return { added: added.map((t) => t.id), updated }
      },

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
          streaks: d.streaks ?? [],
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
  const { blocks, habits, streaks, tasks, busy, reviews, settings } = useStore.getState()
  return JSON.stringify({ blocks, habits, streaks, tasks, busy, reviews, settings }, null, 2)
}
