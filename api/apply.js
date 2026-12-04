/**
 * GET /api/apply — applies the data edits committed in api/_edits/ to the users' Momentum data.
 *
 * This is how Claude changes Nadav's schedule when he asks from the phone: an edit is a small
 * function committed to the repo (so only someone who can push here can make one); after the
 * deploy, the "apply-edits" GitHub workflow calls this endpoint. Each edit runs once per user
 * (applied ids are kept in users/{uid}/meta/edits, server-only), inside a transaction, and the
 * result is written with device "server" so every open app picks it up live.
 */
import { FieldValue } from 'firebase-admin/firestore'
import { admin, fail } from './_push.js'
import edits from './_edits/index.js'
import { syncUser, withGoogle } from './_gcal.js'
import gcalOps from './_gcal_ops/index.js'

export const config = { maxDuration: 60 }

export const localDay = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' })

export default async function handler(req, res) {
  // the re-arranging code works in local time, like the app on his phone
  process.env.TZ = 'Asia/Jerusalem'
  try {
    const want = String(req.query?.sha ?? '')
    const have = process.env.VERCEL_GIT_COMMIT_SHA ?? ''
    if (want && have && want !== have) return res.status(425).json({ error: 'not deployed yet', have })
    const { db } = admin()
    const users = await db.collection('users').get()
    const report = []
    for (const u of users.docs) {
      const metaRef = db.doc(`users/${u.id}/meta/edits`)
      await db.runTransaction(async (tx) => {
        const [snap, meta] = await Promise.all([tx.get(u.ref), tx.get(metaRef)])
        const done = meta.data()?.applied ?? {}
        const raw = snap.get('data')
        if (!raw) return
        const data = JSON.parse(raw)
        const notes = []
        for (const e of edits) {
          if (done[e.id]) continue
          notes.push(`${e.id}: ${e.run(data, { localDay }).join('; ') || 'nothing to change'}`)
          done[e.id] = Date.now()
        }
        if (!notes.length) return
        tx.set(u.ref, { data: JSON.stringify(data, null, 2), device: 'server', updatedAt: FieldValue.serverTimestamp() })
        tx.set(metaRef, { applied: done })
        report.push({ user: u.id.slice(0, 6), notes })
      })
    }
    // one-off Google Calendar maintenance (each runs once per user)
    for (const u of users.docs) {
      const ref = db.doc(`users/${u.id}/meta/gcalOps`)
      const done = (await ref.get()).data()?.applied ?? {}
      for (const op of gcalOps) {
        if (done[op.id]) continue
        const notes = await withGoogle(db, u.id, (g, meta) => op.run(g, meta)).catch((e) => [`error: ${e.message}`])
        if (!notes) continue
        done[op.id] = Date.now()
        report.push({ user: u.id.slice(0, 6), notes: [`${op.id}: ${notes.join('; ')}`] })
      }
      await ref.set({ applied: done })
    }
    // copy the result to Google Calendar right away
    for (const r of report) {
      const uid = users.docs.find((d) => d.id.startsWith(r.user)).id
      if (process.env.GOOGLE_CLIENT_SECRET) r.gcal = await syncUser(db, uid).catch((e) => ({ error: e.message }))
    }
    res.setHeader('Cache-Control', 'no-store')
    res.json({ ok: true, report })
  } catch (e) {
    fail(res, e)
  }
}
