export type Category = 'study' | 'project' | 'workout' | 'work' | 'personal'

export const CATEGORIES: Record<Category, { label: string; color: string }> = {
  study: { label: 'לימודים', color: '#3a6ea5' },
  project: { label: 'פרויקט', color: '#7a4fb3' },
  workout: { label: 'אימון', color: '#2f8f5b' },
  work: { label: 'עבודה', color: '#c77d1a' },
  personal: { label: 'אישי', color: '#b5476b' },
}

/** planned = not marked yet. Only blocks that already started can be marked. */
export type BlockStatus = 'planned' | 'done' | 'partial' | 'missed'

export interface Block {
  id: string
  title: string
  /** ISO timestamps */
  start: string
  end: string
  category: Category
  status: BlockStatus
  taskId?: string
  habitId?: string
  /** set by hand ("I want it exactly here"): re-arranging never moves it */
  pinned?: boolean
  /** id of the missed block this one replaces */
  rescheduledFrom?: string
  /** id of the event this block was exported to in Google Calendar */
  gcalEventId?: string
  note?: string
}

export interface Habit {
  id: string
  name: string
  targetPerWeek: number
  durationMin: number
  /** "HH:mm" – tried first when scheduling */
  preferredTime?: string
  category: Category
  /** manual check-ins, yyyy-MM-dd (done habit blocks also count) */
  checkins: string[]
  createdAt: string
}

/** "Days without X" tracker: counts time since the start or since the last slip. */
export interface StreakHabit {
  id: string
  name: string
  /** ISO timestamp the streak started */
  startAt: string
  /** ISO timestamps of slips; each one restarts the count */
  slips: string[]
  createdAt: string
}

export interface ChecklistItem {
  id: string
  text: string
  done: boolean
}

export interface Task {
  id: string
  title: string
  /** e.g. "מבוא ללמידת מכונה" */
  course?: string
  /** sub-steps (questions of a homework, etc.) */
  items?: ChecklistItem[]
  /** ISO timestamp when marked done */
  doneAt?: string
  /** yyyy-MM-dd */
  deadline: string
  estimateHours: number
  sessionMinutes: number
  /** finish this many days before the real deadline */
  bufferDays: number
  category: Category
  done: boolean
  createdAt: string
}

/** Read-only event coming from Google Calendar – treated as busy time. */
export interface BusyEvent {
  id: string
  title: string
  start: string
  end: string
}

export interface Settings {
  dayStartHour: number
  /** may go past midnight: 25 = 01:00 the next morning */
  dayEndHour: number
  /** from this hour the day is free time: shown on the timeline, never planned automatically */
  freeFromHour: number
  maxPlannedHoursPerDay: number
  /** hours when homework is never placed automatically, per weekday (0 = Sunday): [from, to) pairs */
  noHomework?: Record<number, [number, number][]>
  /** minutes of breathing room kept around every block / event */
  breakMinutes: number
  weekStartsOn: 0 | 1
  /** minutes before a planned block to send a notification; 0 = none */
  notifyMinutes: number
}

export interface WeeklyReview {
  worked: string
  blocked: string
  change: string
}

export const DEFAULT_SETTINGS: Settings = {
  dayStartHour: 8,
  dayEndHour: 23,
  freeFromHour: 23,
  maxPlannedHoursPerDay: 7,
  // Friday 10–18 only; Saturday from 10, with 13–16 kept free
  noHomework: { 5: [[0, 10], [18, 24]], 6: [[0, 10], [13, 16]] },
  breakMinutes: 10,
  weekStartsOn: 0,
  notifyMinutes: 10,
}
