/**
 * A date field that shows the date in Hebrew ("שבת, 5 בדצמבר") on every phone. The iPhone's own date field
 * writes the date in the phone's language; here it sits invisible on top, so a tap still opens the iPhone's
 * date wheel.
 */
import type { CSSProperties } from 'react'

const fmt = (v: string, withTime: boolean) => {
  if (!v) return 'בחר תאריך'
  const d = new Date(withTime ? v : `${v}T12:00`)
  if (Number.isNaN(d.getTime())) return v
  const sameYear = d.getFullYear() === new Date().getFullYear()
  const date = d.toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) })
  return withTime ? `${date}, ⁦${d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false })}⁩` : date
}

export function DateField({
  value,
  onChange,
  withTime = false,
  label,
  style,
}: {
  value: string
  onChange: (v: string) => void
  withTime?: boolean
  label?: string
  style?: CSSProperties
}) {
  return (
    <span className="date-field" style={style}>
      <span className="date-field-text">{fmt(value, withTime)}</span>
      <input type={withTime ? 'datetime-local' : 'date'} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
    </span>
  )
}
