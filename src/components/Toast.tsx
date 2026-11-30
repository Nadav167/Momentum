import { create } from 'zustand'

interface ToastState {
  items: { id: number; text: string }[]
}
const useToasts = create<ToastState>(() => ({ items: [] }))

let n = 0
export function toast(text: string, ms = 5000) {
  const id = ++n
  useToasts.setState((s) => ({ items: [...s.items, { id, text }] }))
  setTimeout(() => useToasts.setState((s) => ({ items: s.items.filter((i) => i.id !== id) })), ms)
}

export function Toasts() {
  const items = useToasts((s) => s.items)
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          className="toast"
          onClick={() => useToasts.setState((s) => ({ items: s.items.filter((i) => i.id !== t.id) }))}
        >
          {t.text}
        </div>
      ))}
    </div>
  )
}
