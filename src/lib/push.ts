/**
 * Block reminders through Web Push.
 *
 * This device subscribes with the server's VAPID public key (/api/vapid) and the
 * subscription is saved to Firestore at users/{uid}/push/{deviceId}. Every minute
 * /api/tick looks for planned blocks starting soon and sends a notification to
 * every subscribed device of that user.
 *
 * On iPhone this works only in the app opened from the home-screen icon (iOS 16.4+).
 */
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { DEVICE_ID, firebase, useCloud } from './cloud'

export const pushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent)

/** Why notifications can't be turned on here, or null if they can. */
export function pushBlocker(): string | null {
  if (isIOS() && !isStandalone()) return 'באייפון ההתראות עובדות רק כשפותחים את מומנטום מהאייקון במסך הבית.'
  if (!pushSupported()) return 'הדפדפן הזה לא תומך בהתראות.'
  if (!useCloud.getState().user) return 'צריך להתחבר לחשבון כדי לקבל התראות.'
  return null
}

function keyBytes(b64: string) {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

async function subRef() {
  const fb = firebase()
  const user = useCloud.getState().user
  if (!fb || !user) throw new Error('צריך להתחבר לחשבון')
  return doc(fb.db, 'users', user.uid, 'push', DEVICE_ID)
}

export async function pushEnabled() {
  if (!pushSupported() || Notification.permission !== 'granted') return false
  const reg = await navigator.serviceWorker.getRegistration()
  return Boolean(await reg?.pushManager.getSubscription())
}

/** Must be called from a tap (iOS asks for permission only then). */
export async function enablePush() {
  const why = pushBlocker()
  if (why) throw new Error(why)
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('ההתראות נחסמו. אפשר להפעיל אותן בהגדרות הטלפון ← התראות ← מומנטום.')
  const reg = await navigator.serviceWorker.ready
  const r = await fetch('/api/vapid')
  if (!r.ok) throw new Error('שרת ההתראות עוד לא מוכן')
  const { publicKey } = (await r.json()) as { publicKey: string }
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }))
  await setDoc(await subRef(), { sub: sub.toJSON(), ua: navigator.userAgent, at: serverTimestamp() })
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration()
  await (await reg?.pushManager.getSubscription())?.unsubscribe()
  await deleteDoc(await subRef())
}

/** Keeps Firestore's copy of this device's subscription current (it can change). */
export async function refreshPush() {
  if (!(await pushEnabled())) return
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (sub) await setDoc(await subRef(), { sub: sub.toJSON(), ua: navigator.userAgent, at: serverTimestamp() })
}

export async function sendTestPush() {
  const user = useCloud.getState().user
  if (!user) throw new Error('צריך להתחבר לחשבון')
  const r = await fetch('/api/test', { method: 'POST', headers: { Authorization: 'Bearer ' + (await user.getIdToken()) } })
  const j = (await r.json().catch(() => ({}))) as { sent?: number; error?: string }
  if (!r.ok) throw new Error(j.error ?? 'השליחה נכשלה')
  if (!j.sent) throw new Error('אין מכשיר עם התראות פעילות')
}
