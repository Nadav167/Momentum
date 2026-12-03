/**
 * GET /api/tick — called every minute by an outside scheduler (cron-job.org).
 *
 * For every user: each block still "planned" that starts within the user's
 * lead time (settings.notifyMinutes, default 10) gets one notification.
 * Anything in the window that wasn't sent yet is sent, so a late or skipped
 * tick still notifies before the block starts. What was sent is remembered in
 * users/{uid}/meta/push (server-only), keyed by block id + start time, so a
 * block moved to a new time notifies again.
 */
import { admin, fail, hhmm, sendToUser } from './_push.js'
import { syncChanged } from './_gcal.js'

export const config = { maxDuration: 60 }

export default async function handler(req, res) {
  try {
    const { db } = admin()
    const now = Date.now()
    const users = await db.collection('users').get()
    let sent = 0
    for (const u of users.docs) {
      let state
      try {
        state = JSON.parse(u.get('data') ?? 'null')
      } catch {
        continue
      }
      if (!state?.blocks) continue
      const lead = (state.settings?.notifyMinutes ?? 10) * 60_000
      if (lead <= 0) continue
      const due = state.blocks.filter((b) => {
        const t = Date.parse(b.start)
        return b.status === 'planned' && t - lead <= now && now < t
      })
      if (!due.length) continue
      const metaRef = db.doc(`users/${u.id}/meta/push`)
      const meta = (await metaRef.get()).data()?.sent ?? {}
      const fresh = due.filter((b) => !meta[`${b.id}@${b.start}`])
      for (const b of fresh) {
        const mins = Math.max(1, Math.round((Date.parse(b.start) - now) / 60_000))
        sent += await sendToUser(db, u.id, {
          title: b.title,
          body: `מתחיל בעוד ${mins} דק׳ · ${hhmm(b.start)}–${hhmm(b.end)}`,
          tag: b.id,
          url: '/',
        })
        meta[`${b.id}@${b.start}`] = now
      }
      if (fresh.length) {
        // keep only the last two days of history
        for (const [k, at] of Object.entries(meta)) if (now - at > 2 * 86_400_000) delete meta[k]
        await metaRef.set({ sent: meta })
      }
    }
    // and copy any changed blocks to Google Calendar
    const gcal = process.env.GOOGLE_CLIENT_SECRET ? await syncChanged(db).catch((e) => ({ error: e.message })) : null
    res.setHeader('Cache-Control', 'no-store')
    res.json({ ok: true, sent, gcal })
  } catch (e) {
    fail(res, e)
  }
}
