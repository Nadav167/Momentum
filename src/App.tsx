import { useEffect, useState } from 'react'
import { Today } from './screens/Today'
import { Week } from './screens/Week'
import { Tasks } from './screens/Tasks'
import { Checklist } from './screens/Checklist'
import { Streaks } from './screens/Streaks'
import { Habits } from './screens/Habits'
import { Review } from './screens/Review'
import { SettingsSheet } from './screens/Settings'
import { Toasts } from './components/Toast'
import { useStore } from './store'
import { loadGis } from './lib/gcal'
import { useCloud } from './lib/cloud'

const TABS = [
  { id: 'today', label: 'היום', icon: '◉' },
  { id: 'check', label: 'צ׳קליסט', icon: '☑' },
  { id: 'week', label: 'שבוע', icon: '▦' },
  { id: 'habits', label: 'הרגלים', icon: '↻' },
  { id: 'streaks', label: 'רצפים', icon: '✺' },
  { id: 'review', label: 'סיכום', icon: '◔' },
] as const
// 'tasks' (advanced deadline planning) is reachable from the checklist via #tasks
type Tab = (typeof TABS)[number]['id'] | 'tasks'

export default function App() {
  const [tab, setTab] = useState<Tab>(() => (location.hash.slice(1) as Tab) || 'today')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const clientId = useStore((s) => s.settings.googleClientId)
  const sync = useCloud((s) => s.state)

  useEffect(() => {
    const onHash = () => setTab((location.hash.slice(1) as Tab) || 'today')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    history.replaceState(null, '', `#${tab}`)
    window.scrollTo(0, 0)
  }, [tab])

  // preload Google's script so the consent popup opens directly from the click
  useEffect(() => {
    if (clientId) loadGis().catch(() => {})
  }, [clientId])

  return (
    <div className="app">
      <div className="topbar">
        <span className="brand">
          <span className="logo">◆</span> מומנטום
        </span>
        <button className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="הגדרות">
          ⚙{sync !== 'off' && <i className={'sync-dot ' + sync} />}
        </button>
      </div>

      <main>
        {tab === 'today' && <Today />}
        {tab === 'check' && <Checklist />}
        {tab === 'week' && <Week />}
        {tab === 'tasks' && <Tasks />}
        {tab === 'habits' && <Habits />}
        {tab === 'streaks' && <Streaks />}
        {tab === 'review' && <Review />}
      </main>

      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <span className="tab-icon">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>

      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
      <Toasts />
    </div>
  )
}
