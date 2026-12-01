/**
 * Shared code for the push-notification functions (Vercel serverless, Node).
 *
 * - Firebase Admin reads every user's state (users/{uid}.data, a JSON string)
 *   and their devices' push subscriptions (users/{uid}/push/{deviceId}).
 *   Needs FIREBASE_SERVICE_ACCOUNT (the service-account JSON) in Vercel.
 * - The VAPID key pair used to sign Web Push messages is created on first use
 *   and kept in Firestore at config/vapid, which only the server can read.
 */
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import * as webpush from 'web-push'

export function admin() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!raw) throw Object.assign(new Error('FIREBASE_SERVICE_ACCOUNT is not set'), { status: 503 })
  if (!getApps().length) initializeApp({ credential: cert(JSON.parse(raw)) })
  return { db: getFirestore() }
}

// Public web API key of the Firebase project (it is in the site's code too).
const WEB_API_KEY = 'AIzaSyAFbA3KmwN-hywwPfRZpUaYnCq_qE6Xp7k'

/**
 * Checks a Firebase ID token with the Identity Toolkit REST API and returns the uid.
 * (firebase-admin/auth can't load on Vercel: it require()s an ES-module-only package.)
 */
export async function uidFromToken(token) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${WEB_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: token }),
  })
  const uid = r.ok ? (await r.json()).users?.[0]?.localId : null
  if (!uid) throw Object.assign(new Error('not signed in'), { status: 401 })
  return uid
}

let vapid = null
export async function vapidKeys(db) {
  if (vapid) return vapid
  const ref = db.doc('config/vapid')
  vapid = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    if (snap.exists) return snap.data()
    const keys = webpush.generateVAPIDKeys()
    tx.set(ref, keys)
    return keys
  })
  webpush.setVapidDetails('https://momentum-il.vercel.app', vapid.publicKey, vapid.privateKey)
  return vapid
}

/** Sends a notification to every device of one user; forgets subscriptions the browser dropped. */
export async function sendToUser(db, uid, payload) {
  await vapidKeys(db)
  const subs = await db.collection(`users/${uid}/push`).get()
  let sent = 0
  await Promise.all(
    subs.docs.map(async (d) => {
      try {
        await webpush.sendNotification(d.data().sub, JSON.stringify(payload), { TTL: 600, urgency: 'high' })
        sent++
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) await d.ref.delete()
        else console.error('push failed', uid, d.id, e.statusCode, e.body)
      }
    }),
  )
  return sent
}

export const hhmm = (iso) =>
  new Date(iso).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', hour12: false })

export function fail(res, e) {
  console.error(e)
  res.status(e.status ?? 500).json({ error: e.message })
}
