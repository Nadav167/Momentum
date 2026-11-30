import { addDays, format, parseISO, startOfDay, startOfWeek } from 'date-fns'

export const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']
export const DAY_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳']

export const MIN = 60_000
export const DAY_MS = 24 * 60 * MIN

/** Local calendar day key, yyyy-MM-dd */
export const dayKey = (d: Date | string) => format(typeof d === 'string' ? parseISO(d) : d, 'yyyy-MM-dd')

/** yyyy-MM-dd → local midnight */
export const fromDayKey = (k: string) => startOfDay(parseISO(k))

export const weekStartOf = (d: Date, weekStartsOn: 0 | 1) => startOfWeek(d, { weekStartsOn })

export const weekDays = (weekStart: Date) => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

export const durationMin = (b: { start: string; end: string }) =>
  (parseISO(b.end).getTime() - parseISO(b.start).getTime()) / MIN

export const fmtTime = (iso: string) => format(parseISO(iso), 'HH:mm')

export const fmtDate = (d: Date) => format(d, 'd.M')

export const dayName = (d: Date) => DAY_NAMES[d.getDay()]

export const fmtHours = (minutes: number) => {
  const h = minutes / 60
  return Number.isInteger(h) ? `${h}` : h.toFixed(1)
}

/** Date at a given "HH:mm" on the given day */
export const atTime = (day: Date, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  const d = startOfDay(day)
  d.setHours(h, m, 0, 0)
  return d
}

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)

/** "09:00–10:30", isolated as LTR so it doesn't flip inside Hebrew text */
export const fmtRange = (start: string, end: string) => `⁦${fmtTime(start)}–${fmtTime(end)}⁩`
