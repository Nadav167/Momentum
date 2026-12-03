/**
 * Optional cloud sync with Firebase (Authentication + Firestore).
 *
 * Without the VITE_FIREBASE_* values the app works exactly as before:
 * everything stays in this browser's localStorage.
 *
 * With them, a signed-in user's whole state (blocks, habits, streaks, tasks,
 * reviews, settings) lives in one Firestore document, `users/{uid}`, and
 * every device that signs in follows it live:
 * - local change → uploaded ~1.5 s later (debounced);
 * - remote change from another device → applied here right away.
 * The last write wins, which is fine for one person using a phone and a laptop.
 *
 * Security rules (firestore.rules in the repo root) let each user read and
 * write only their own document.
 */
import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth'
import { doc, getFirestore, onSnapshot, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore'
import { create } from 'zustand'
import { exportData, useStore } from '../store'
import { uid } from './time'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
}

export const cloudEnabled = Boolean(config.apiKey && config.projectId)

let fb: { app: FirebaseApp; auth: Auth; db: Firestore } | null = null
export function firebase() {
  if (!cloudEnabled) return null
  if (!fb) {
    const app = initializeApp(config)
    fb = { app, auth: getAuth(app), db: getFirestore(app) }
  }
  return fb
}

export type SyncState = 'off' | 'signedOut' | 'syncing' | 'synced' | 'offline' | 'error'

export const useCloud = create<{ user: User | null; state: SyncState; lastSync: number | null }>(() => ({
  user: null,
  state: cloudEnabled ? 'signedOut' : 'off',
  lastSync: null,
}))

/** Identifies this browser, so its own uploads aren't applied back to it. */
export const DEVICE_ID = (() => {
  try {
    const k = 'habit-planner-device'
    const v = localStorage.getItem(k) ?? uid()
    localStorage.setItem(k, v)
    return v
  } catch {
    return uid()
  }
})()

let applyingRemote = false
let uploadTimer: ReturnType<typeof setTimeout> | null = null
let stopSnapshot: (() => void) | null = null
let stopStore: (() => void) | null = null

function hasLocalData() {
  const s = useStore.getState()
  return s.blocks.length + s.habits.length + s.tasks.length + s.streaks.length > 0
}

async function upload(user: User) {
  const f = firebase()
  if (!f) return
  useCloud.setState({ state: 'syncing' })
  try {
    await setDoc(doc(f.db, 'users', user.uid), {
      data: exportData(),
      device: DEVICE_ID,
      updatedAt: serverTimestamp(),
    })
    useCloud.setState({ state: 'synced', lastSync: Date.now() })
    scheduleCalendarSync(user)
  } catch {
    useCloud.setState({ state: navigator.onLine ? 'error' : 'offline' })
  }
}

// After a change is saved, ask the server to copy it to Google Calendar (does nothing if not connected).
let calTimer: ReturnType<typeof setTimeout> | undefined
function scheduleCalendarSync(user: User) {
  clearTimeout(calTimer)
  calTimer = setTimeout(async () => {
    try {
      await fetch('/api/gcal?action=sync', { method: 'POST', headers: { Authorization: 'Bearer ' + (await user.getIdToken()) } })
    } catch {
      /* the server's minute check will catch up */
    }
  }, 5000)
}

function start(user: User) {
  const f = firebase()!
  let first = true
  stopSnapshot = onSnapshot(
    doc(f.db, 'users', user.uid),
    (snap) => {
      const remote = snap.data() as { data?: string; device?: string } | undefined
      if (first) {
        first = false
        // First contact on this device: an empty account takes this device's
        // data; otherwise the account's data replaces what's here.
        if (!remote?.data) {
          if (hasLocalData()) void upload(user)
          else useCloud.setState({ state: 'synced', lastSync: Date.now() })
          return
        }
      } else if (snap.metadata.hasPendingWrites || remote?.device === DEVICE_ID) {
        return // our own write echoing back
      }
      if (remote?.data) {
        applyingRemote = true
        try {
          useStore.getState().importData(remote.data)
        } finally {
          applyingRemote = false
        }
        useCloud.setState({ state: 'synced', lastSync: Date.now() })
      }
    },
    () => useCloud.setState({ state: 'error' }),
  )
  stopStore = useStore.subscribe(() => {
    if (applyingRemote) return
    if (uploadTimer) clearTimeout(uploadTimer)
    uploadTimer = setTimeout(() => void upload(user), 1500)
  })
}

function stop() {
  stopSnapshot?.()
  stopStore?.()
  stopSnapshot = stopStore = null
  if (uploadTimer) clearTimeout(uploadTimer)
}

/** Call once on app start. */
export function initCloud() {
  const f = firebase()
  if (!f) return
  onAuthStateChanged(f.auth, (user) => {
    stop()
    useCloud.setState({ user, state: user ? 'syncing' : 'signedOut' })
    if (user) {
      start(user)
      import('./push').then((m) => m.refreshPush()).catch(() => {})
    }
  })
}

const ERRORS: Record<string, string> = {
  'auth/email-already-in-use': 'כבר יש חשבון עם המייל הזה. נסה להתחבר.',
  'auth/invalid-credential': 'מייל או סיסמה שגויים',
  'auth/invalid-email': 'כתובת מייל לא תקינה',
  'auth/weak-password': 'הסיסמה צריכה לפחות 6 תווים',
  'auth/too-many-requests': 'יותר מדי ניסיונות. נסה שוב בעוד כמה דקות.',
  'auth/network-request-failed': 'אין חיבור לאינטרנט',
}
const message = (e: unknown) => ERRORS[(e as { code?: string })?.code ?? ''] ?? 'משהו השתבש. נסה שוב.'

export async function signIn(email: string, password: string, isNew: boolean) {
  const f = firebase()
  if (!f) throw new Error('הסנכרון לא מוגדר')
  try {
    if (isNew) await createUserWithEmailAndPassword(f.auth, email.trim(), password)
    else await signInWithEmailAndPassword(f.auth, email.trim(), password)
  } catch (e) {
    throw new Error(message(e))
  }
}

export async function resetPassword(email: string) {
  const f = firebase()
  if (!f) return
  try {
    await sendPasswordResetEmail(f.auth, email.trim())
  } catch (e) {
    throw new Error(message(e))
  }
}

export async function signOutCloud() {
  const f = firebase()
  if (f) await signOut(f.auth)
}
