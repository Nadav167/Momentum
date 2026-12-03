import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useStore, exportData } from '../store'
import { Modal } from '../components/ui'
import { toast } from '../components/Toast'
import { cloudEnabled, resetPassword, signIn, signOutCloud, useCloud } from '../lib/cloud'
import { disablePush, enablePush, pushBlocker, pushEnabled, sendTestPush } from '../lib/push'

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { settings, updateSettings, importData } = useStore()
  const file = useRef<HTMLInputElement>(null)
  const num = (k: 'maxPlannedHoursPerDay' | 'breakMinutes') => ({
    value: settings[k],
    onChange: (e: ChangeEvent<HTMLInputElement>) => updateSettings({ [k]: Number(e.target.value) }),
  })
  const hourLabel = (h: number) => `${String(h % 24).padStart(2, '0')}:00${h >= 24 ? ' בלילה' : ''}`
  const hourSelect = (k: 'dayStartHour' | 'dayEndHour' | 'freeFromHour', from: number, to: number) => (
    <select value={settings[k]} onChange={(e) => updateSettings({ [k]: Number(e.target.value) })}>
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((h) => (
        <option key={h} value={h}>
          {hourLabel(h)}
        </option>
      ))}
    </select>
  )

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `habit-planner-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Modal title="הגדרות" onClose={onClose}>
      <div className="form">
        {cloudEnabled && <CloudAccount />}
        {cloudEnabled && <Notifications />}

        <h3 className="section-title">שעות וקיבולת</h3>
        <div className="row">
          <label>
            היום מתחיל
            {hourSelect('dayStartHour', 0, 23)}
          </label>
          <label>
            היום נגמר
            {hourSelect('dayEndHour', settings.dayStartHour + 1, Math.min(30, settings.dayStartHour + 24))}
          </label>
        </div>
        <label>
          זמן פנאי מ- (לא מתכננים אחרי השעה הזו)
          {hourSelect('freeFromHour', settings.dayStartHour + 1, settings.dayEndHour)}
        </label>
        <div className="row">
          <label>
            מקס׳ שעות מתוכננות ביום
            <input type="number" min={1} max={16} {...num('maxPlannedHoursPerDay')} />
          </label>
          <label>
            הפסקה בין בלוקים (דק׳)
            <input type="number" min={0} max={60} step={5} {...num('breakMinutes')} />
          </label>
        </div>
        <label>
          השבוע מתחיל ב-
          <select value={settings.weekStartsOn} onChange={(e) => updateSettings({ weekStartsOn: Number(e.target.value) as 0 | 1 })}>
            <option value={0}>ראשון</option>
            <option value={1}>שני</option>
          </select>
        </label>

        {cloudEnabled && <GoogleCalendar />}

        <h3 className="section-title">גיבוי</h3>
        <p className="small muted">הנתונים נשמרים במכשיר הזה בלבד. כדאי לייצא גיבוי מדי פעם.</p>
        <div className="actions">
          <button className="btn ghost sm" onClick={download}>
            ייצוא JSON
          </button>
          <button className="btn ghost sm" onClick={() => file.current?.click()}>
            ייבוא JSON
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              try {
                importData(await f.text())
                toast('הנתונים יובאו')
              } catch (err) {
                toast((err as Error).message)
              }
            }}
          />
        </div>
      </div>
    </Modal>
  )
}

const SYNC_LABEL = {
  off: '',
  signedOut: '',
  syncing: 'מסנכרן…',
  synced: 'מסונכרן ✓',
  offline: 'אין חיבור. יסונכרן כשיחזור',
  error: 'שגיאת סנכרון',
} as const

function CloudAccount() {
  const { user, state } = useCloud()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (fn: () => Promise<void>, ok?: string) => {
    setBusy(true)
    try {
      await fn()
      if (ok) toast(ok)
    } catch (e) {
      toast((e as Error).message, 6000)
    } finally {
      setBusy(false)
    }
  }

  if (user)
    return (
      <>
        <h3 className="section-title">חשבון וסנכרון</h3>
        <p className="small">
          מחובר כ-<b dir="ltr">{user.email}</b> · <span className={'sync-' + state}>{SYNC_LABEL[state]}</span>
        </p>
        <p className="small muted">כל שינוי נשמר בענן ומופיע בכל מכשיר שמחובר לאותו חשבון.</p>
        <div className="actions">
          <button className="btn ghost sm" onClick={() => run(signOutCloud)}>
            התנתק
          </button>
        </div>
      </>
    )

  return (
    <>
      <h3 className="section-title">חשבון וסנכרון</h3>
      <p className="small muted">התחבר כדי שהנתונים יישמרו בענן ויסתנכרנו בין הטלפון למחשב.</p>
      <input
        dir="ltr"
        type="email"
        autoComplete="email"
        placeholder="email@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        dir="ltr"
        type="password"
        autoComplete="current-password"
        placeholder="סיסמה"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <div className="actions">
        <button className="btn primary sm" disabled={busy || !email || !password} onClick={() => run(() => signIn(email, password, false))}>
          התחבר
        </button>
        <button
          className="btn ghost sm"
          disabled={busy || !email || !password}
          onClick={() => run(() => signIn(email, password, true), 'החשבון נוצר')}
        >
          צור חשבון
        </button>
        <button
          className="btn ghost sm"
          disabled={busy || !email}
          onClick={() => run(() => resetPassword(email), 'נשלח מייל לאיפוס סיסמה')}
        >
          שכחתי סיסמה
        </button>
      </div>
    </>
  )
}

function Notifications() {
  const { user } = useCloud()
  const { settings, updateSettings } = useStore()
  const [on, setOn] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    pushEnabled().then(setOn, () => setOn(false))
  }, [user])
  if (!user) return null
  const blocker = pushBlocker()

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true)
    try {
      await fn()
      toast(ok)
    } catch (e) {
      toast((e as Error).message, 7000)
    } finally {
      setBusy(false)
      setOn(await pushEnabled().catch(() => false))
    }
  }

  return (
    <>
      <h3 className="section-title">התראות</h3>
      <p className="small muted">התראה לפני כל בלוק מתוכנן (לימודים, אימון, הקלטות). לא מצלצלת כמו שעון מעורר.</p>
      {blocker ? (
        <p className="small">{blocker}</p>
      ) : (
        <>
          <label>
            כמה זמן לפני
            <select value={settings.notifyMinutes} onChange={(e) => updateSettings({ notifyMinutes: Number(e.target.value) })}>
              {[5, 10, 15, 30].map((m) => (
                <option key={m} value={m}>
                  {m} דקות
                </option>
              ))}
            </select>
          </label>
          <div className="actions">
            {on ? (
              <>
                <button className="btn ghost sm" disabled={busy} onClick={() => run(sendTestPush, 'נשלחה התראת בדיקה')}>
                  שלח התראת בדיקה
                </button>
                <button className="btn ghost sm" disabled={busy} onClick={() => run(disablePush, 'ההתראות כובו במכשיר הזה')}>
                  כבה במכשיר הזה
                </button>
              </>
            ) : (
              <button className="btn primary sm" disabled={busy || on === null} onClick={() => run(enablePush, 'ההתראות הופעלו')}>
                הפעל התראות
              </button>
            )}
          </div>
        </>
      )}
    </>
  )
}

interface GcalStatus {
  connected: boolean
  lastSync?: number | null
  events?: number
  error?: string | null
}

async function gcalCall(action: string) {
  const user = useCloud.getState().user
  if (!user) throw new Error('צריך להתחבר לחשבון')
  const r = await fetch(`/api/gcal?action=${action}`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + (await user.getIdToken()) },
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error ?? 'משהו השתבש')
  return j
}

function GoogleCalendar() {
  const { user } = useCloud()
  const [st, setSt] = useState<GcalStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const load = () => gcalCall('status').then(setSt, () => setSt({ connected: false, error: 'השרת לא זמין' }))
  useEffect(() => {
    if (user) load()
  }, [user])
  if (!user) return null

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      toast((e as Error).message, 7000)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h3 className="section-title">יומן גוגל</h3>
      <p className="small muted">כל הבלוקים נכנסים לבד ליומן נפרד בשם "מומנטום" בחשבון הגוגל שלך, וכל שינוי כאן מתעדכן שם תוך דקה.</p>
      {st?.connected ? (
        <>
          <p className="small">
            {st.error
              ? `⚠️ ${st.error}`
              : `מחובר ✓ ${st.events ?? 0} בלוקים ביומן` +
                (st.lastSync
                  ? ` · עודכן ב-${new Date(st.lastSync).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}`
                  : '')}
          </p>
          <div className="actions">
            <button
              className="btn ghost sm"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await gcalCall('sync')
                  await load()
                  toast('היומן עודכן')
                })
              }
            >
              עדכן עכשיו
            </button>
            <button
              className="btn ghost sm danger-text"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await gcalCall('disconnect')
                  await load()
                  toast('היומן נותק והיומן "מומנטום" נמחק')
                })
              }
            >
              נתק
            </button>
          </div>
        </>
      ) : (
        <div className="actions">
          <button
            className="btn primary sm"
            disabled={busy || !st}
            onClick={() =>
              run(async () => {
                location.href = (await gcalCall('start')).url
              })
            }
          >
            חבר יומן גוגל
          </button>
        </div>
      )}
    </>
  )
}
