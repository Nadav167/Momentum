/**
 * Google Calendar sync, server side.
 *
 * Nadav connects once (Settings → "חבר יומן גוגל"): Google gives a refresh token, kept in
 * users/{uid}/meta/gcal (server-only). From then on every change to his Momentum blocks is copied
 * to a calendar of its own named "מומנטום" in his Google account: new blocks are added, changed
 * ones updated, deleted or missed ones removed. Lectures are not copied (they're already in Google
 * from Cheesefork).
 *
 * Sync runs: right after the app uploads a change (POST /api/gcal?action=sync), after a server edit
 * (/api/apply), and from /api/tick when the data changed since the last sync.
 * Needs GOOGLE_CLIENT_SECRET (OAuth "Web application" client "Momentum calendar sync") in Vercel.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { FieldValue } from 'firebase-admin/firestore'

export const REDIRECT = 'https://momentum-il.vercel.app/api/gcal'
export const SCOPE = 'https://www.googleapis.com/auth/calendar'
const CAL_NAME = 'מומנטום'
const TZ = 'Asia/Jerusalem'
const DAY = 86_400_000

function creds() {
  // the client id is public (it appears in Google's consent URL); the secret only lives in Vercel
  const id = process.env.GOOGLE_CLIENT_ID || '478731766177-ts3ggo4b8e8hksch1ttoub5q6uu8fkgb.apps.googleusercontent.com'
  const secret = process.env.GOOGLE_CLIENT_SECRET
  if (!secret) throw Object.assign(new Error('Google Calendar is not set up on the server yet'), { status: 503 })
  return { id, secret }
}

/** state = uid.time.signature, so the callback knows whose account it is and that we sent it */
export function makeState(uid) {
  const body = `${uid}.${Date.now()}`
  return `${body}.${createHmac('sha256', creds().secret).update(body).digest('base64url')}`
}
export function readState(state) {
  const [uid, at, sig] = String(state ?? '').split('.')
  const good = createHmac('sha256', creds().secret).update(`${uid}.${at}`).digest('base64url')
  if (!sig || sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) throw new Error('bad state')
  if (Date.now() - Number(at) > 15 * 60_000) throw new Error('the link expired, try again')
  return uid
}

export function authUrl(uid) {
  const q = new URLSearchParams({
    client_id: creds().id,
    redirect_uri: REDIRECT,
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state: makeState(uid),
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`
}

async function token(params) {
  const { id, secret } = creds()
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, ...params }),
  })
  const j = await r.json()
  if (!r.ok) throw Object.assign(new Error(`google token: ${j.error ?? r.status}`), { google: j.error })
  return j
}
export const exchangeCode = (code) => token({ code, redirect_uri: REDIRECT, grant_type: 'authorization_code' })
const refresh = (refresh_token) => token({ refresh_token, grant_type: 'refresh_token' })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Calendar API calls; Google limits how fast one calendar can be written to, so on "rate limit" wait and retry. */
function client(accessToken) {
  return async (method, path, body) => {
    for (let attempt = 0; ; attempt++) {
      const r = await fetch(`https://www.googleapis.com/calendar/v3${path}`, {
        method,
        headers: { Authorization: `Bearer ${accessToken}`, ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body),
      })
      if (r.status === 204) return null
      const j = await r.json().catch(() => null)
      if (r.ok) return j
      const limited = r.status === 429 || (r.status === 403 && /rate ?limit/i.test(JSON.stringify(j?.error ?? '')))
      if (limited && attempt < 5) {
        await sleep(1000 * 2 ** attempt + Math.random() * 500)
        continue
      }
      throw Object.assign(new Error(`google ${method} ${path}: ${r.status} ${j?.error?.message ?? ''}`), { status: r.status, limited })
    }
  }
}

const metaRef = (db, uid) => db.doc(`users/${uid}/meta/gcal`)

/** Called by the OAuth callback: keep the refresh token, make sure the calendar exists, first sync. */
export async function connect(db, uid, code) {
  const t = await exchangeCode(code)
  const ref = metaRef(db, uid)
  const old = (await ref.get()).data() ?? {}
  const refreshToken = t.refresh_token ?? old.refreshToken
  if (!refreshToken) throw new Error('Google did not return a refresh token')
  await ref.set({ ...old, refreshToken, connectedAt: Date.now(), error: FieldValue.delete() }, { merge: true })
  // the first copy can take a few rounds; connecting itself has succeeded either way
  return syncUser(db, uid, { force: true }).catch((e) => ({ error: e.message }))
}

export async function disconnect(db, uid) {
  const ref = metaRef(db, uid)
  const m = (await ref.get()).data()
  if (!m?.refreshToken) return
  try {
    const { access_token } = await refresh(m.refreshToken)
    if (m.calendarId) await client(access_token)('DELETE', `/calendars/${encodeURIComponent(m.calendarId)}`).catch(() => {})
    await fetch(`https://oauth2.googleapis.com/revoke?token=${m.refreshToken}`, { method: 'POST' }).catch(() => {})
  } finally {
    await ref.delete()
  }
}

export async function status(db, uid) {
  const m = (await metaRef(db, uid).get()).data()
  return m?.refreshToken
    ? { connected: true, lastSync: m.lastSync ?? null, events: Object.keys(m.events ?? {}).length, error: m.error ?? null }
    : { connected: false }
}

const colors = { study: '9', project: '3', workout: '10', work: '6', personal: '5' } // Google event color ids

function wanted(data, now) {
  const from = now - 7 * DAY
  const to = now + 75 * DAY
  const out = {}
  for (const b of data.blocks ?? []) {
    const s = Date.parse(b.start)
    if (b.status === 'missed' || s < from || s > to) continue
    const ev = {
      summary: (b.status === 'done' ? '✓ ' : b.status === 'partial' ? '½ ' : '') + b.title,
      start: { dateTime: new Date(b.start).toISOString(), timeZone: TZ },
      end: { dateTime: new Date(b.end).toISOString(), timeZone: TZ },
      colorId: colors[b.category] ?? undefined,
      description: 'מומנטום · momentum-il.vercel.app',
      reminders: { useDefault: false, overrides: [] }, // reminders come from Momentum itself
      extendedProperties: { private: { momentumId: b.id } },
    }
    out[b.id] = { ev, hash: JSON.stringify([ev.summary, ev.start.dateTime, ev.end.dateTime, ev.colorId]) }
  }
  return out
}

/** Brings the "מומנטום" calendar in line with the user's blocks. Returns counts. */
export async function syncUser(db, uid, { force = false } = {}) {
  const ref = metaRef(db, uid)
  const userRef = db.doc(`users/${uid}`)
  // one sync at a time per user
  const claim = await db.runTransaction(async (tx) => {
    const [m, u] = await Promise.all([tx.get(ref), tx.get(userRef)])
    const meta = m.data()
    if (!meta?.refreshToken) return null
    if (meta.syncingAt && Date.now() - meta.syncingAt < 90_000) return null
    const updated = u.get('updatedAt')?.toMillis?.() ?? 0
    if (!force && meta.lastSync && updated <= meta.lastSync) return null
    tx.update(ref, { syncingAt: Date.now() })
    return { meta, raw: u.get('data') }
  })
  if (!claim) return { skipped: true }
  const { meta } = claim
  const startedAt = Date.now()
  const events = { ...(meta.events ?? {}) }
  const counts = { added: 0, updated: 0, removed: 0 }
  let calendarId = meta.calendarId
  try {
    const { access_token } = await refresh(meta.refreshToken)
    const g = client(access_token)
    if (calendarId) {
      try {
        await g('GET', `/calendars/${encodeURIComponent(calendarId)}`)
      } catch (e) {
        if (e.status !== 404) throw e
        calendarId = null // he deleted it: make a new one and send everything again
        for (const k of Object.keys(events)) delete events[k]
      }
    }
    if (!calendarId) {
      calendarId = (await g('POST', '/calendars', { summary: CAL_NAME, timeZone: TZ })).id
      await ref.update({ calendarId }) // saved at once, so a failed first sync doesn't leave an orphan calendar
    }
    const cal = `/calendars/${encodeURIComponent(calendarId)}/events`
    const want = wanted(JSON.parse(claim.raw ?? '{"blocks":[]}'), startedAt)
    const jobs = []
    for (const [id, w] of Object.entries(want)) {
      const have = events[id]
      if (!have)
        jobs.push(async () => {
          events[id] = { eventId: (await g('POST', cal, w.ev)).id, hash: w.hash }
          counts.added++
        })
      else if (have.hash !== w.hash)
        jobs.push(async () => {
          try {
            await g('PATCH', `${cal}/${have.eventId}`, w.ev)
          } catch (e) {
            if (e.status !== 404 && e.status !== 410) throw e
            events[id] = { eventId: (await g('POST', cal, w.ev)).id, hash: w.hash }
          }
          events[id] = { ...events[id], hash: w.hash }
          counts.updated++
        })
    }
    for (const [id, have] of Object.entries(events))
      if (!want[id])
        jobs.push(async () => {
          await g('DELETE', `${cal}/${have.eventId}`).catch((e) => {
            if (e.status !== 404 && e.status !== 410) throw e
          })
          delete events[id]
          counts.removed++
        })
    // one at a time and gently (a new calendar takes writes slowly); stop before the function's time limit,
    // the next sync carries on from where this one stopped
    for (const job of jobs) {
      if (Date.now() - startedAt > 45_000) break
      try {
        await job()
      } catch (e) {
        if (!e.limited) throw e
        break // still limited after retries: leave the rest for the next sync
      }
      await sleep(250)
    }
    // if it was cut short, lastSync stays behind so the next run continues
    const complete = Object.keys(want).every((id) => events[id]?.hash === want[id].hash) && Object.keys(events).every((id) => want[id])
    await ref.update({
      calendarId,
      events,
      lastSync: complete ? startedAt : 0,
      syncingAt: FieldValue.delete(),
      error: FieldValue.delete(),
    })
    return counts
  } catch (e) {
    const revoked = e.google === 'invalid_grant'
    await ref.update({
      ...(calendarId && { calendarId }),
      events,
      syncingAt: FieldValue.delete(),
      error: revoked ? 'החיבור לגוגל בוטל, צריך להתחבר מחדש' : String(e.message).slice(0, 200),
      ...(revoked && { refreshToken: FieldValue.delete() }),
    })
    throw e
  }
}

/** For /api/tick: sync everyone whose data changed since their last sync. */
export async function syncChanged(db) {
  const metas = await db.collectionGroup('meta').get()
  const out = []
  for (const m of metas.docs) {
    if (m.id !== 'gcal' || !m.get('refreshToken')) continue
    const uid = m.ref.parent.parent.id
    out.push(await syncUser(db, uid).catch((e) => ({ error: e.message })))
  }
  return out
}

/** Runs fn(g, meta) with a Calendar API client for this user (for one-off maintenance in api/_gcal_ops). */
export async function withGoogle(db, uid, fn) {
  const meta = (await metaRef(db, uid).get()).data()
  if (!meta?.refreshToken) return null
  const { access_token } = await refresh(meta.refreshToken)
  return fn(client(access_token), meta)
}
