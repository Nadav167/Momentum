import { useRef, useState, type ChangeEvent } from 'react'
import { useStore, exportData } from '../store'
import { Modal } from '../components/ui'
import { toast } from '../components/Toast'
import * as gcal from '../lib/gcal'
import { exportWeek, syncCalendar } from '../actions'
import { weekStartOf } from '../lib/time'

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { settings, updateSettings, importData } = useStore()
  const [connected, setConnected] = useState(gcal.isConnected())
  const file = useRef<HTMLInputElement>(null)
  const num = (k: 'dayStartHour' | 'dayEndHour' | 'maxPlannedHoursPerDay' | 'breakMinutes') => ({
    value: settings[k],
    onChange: (e: ChangeEvent<HTMLInputElement>) => updateSettings({ [k]: Number(e.target.value) }),
  })
  const ws = weekStartOf(new Date(), settings.weekStartsOn)

  const connect = async () => {
    try {
      await gcal.getToken(settings.googleClientId)
      setConnected(true)
      await syncCalendar(ws, 21)
    } catch (e) {
      toast((e as Error).message, 8000)
    }
  }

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
        <h3 className="section-title">שעות וקיבולת</h3>
        <div className="row">
          <label>
            היום מתחיל
            <input type="number" min={0} max={23} {...num('dayStartHour')} />
          </label>
          <label>
            היום נגמר
            <input type="number" min={1} max={24} {...num('dayEndHour')} />
          </label>
        </div>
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

        <h3 className="section-title">Google Calendar</h3>
        <label>
          OAuth Client ID
          <input
            dir="ltr"
            value={settings.googleClientId}
            onChange={(e) => updateSettings({ googleClientId: e.target.value.trim() })}
            onBlur={() => settings.googleClientId && gcal.loadGis().catch(() => {})}
            placeholder="xxxx.apps.googleusercontent.com"
          />
        </label>
        <p className="small muted">איך משיגים Client ID: ראה README. האירועים שלך נכנסים כזמן תפוס, ואפשר לייצא אליו את הבלוקים.</p>
        <div className="actions">
          {connected ? (
            <>
              <button className="btn primary sm" onClick={() => syncCalendar(ws, 21)}>
                סנכרן 3 שבועות
              </button>
              <button className="btn ghost sm" onClick={() => exportWeek(ws)}>
                ייצא את השבוע
              </button>
              <button
                className="btn ghost sm danger-text"
                onClick={() => {
                  gcal.disconnect()
                  setConnected(false)
                }}
              >
                נתק
              </button>
            </>
          ) : (
            <button className="btn primary sm" disabled={!settings.googleClientId} onClick={connect}>
              התחבר ל-Google Calendar
            </button>
          )}
        </div>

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
