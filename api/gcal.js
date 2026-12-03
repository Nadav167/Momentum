/**
 * Google Calendar connection (see _gcal.js).
 *  GET  /api/gcal?code&state         — Google sends the browser back here after consent
 *  POST /api/gcal?action=start       — { url } to send the browser to Google's consent page
 *  POST /api/gcal?action=status      — { connected, lastSync, events, error }
 *  POST /api/gcal?action=sync        — copy changes now
 *  POST /api/gcal?action=disconnect  — remove the "מומנטום" calendar and forget the token
 * POSTs need "Authorization: Bearer <Firebase ID token>".
 */
import { admin, fail, uidFromToken } from './_push.js'
import { authUrl, connect, disconnect, readState, status, syncUser } from './_gcal.js'

export const config = { maxDuration: 60 }

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'GET') {
    // back from Google
    const { code, state, error } = req.query ?? {}
    let result = 'ok'
    try {
      if (error) throw new Error(String(error))
      const uid = readState(state)
      await connect(admin().db, uid, String(code))
    } catch (e) {
      console.error('gcal connect', e)
      result = e.message === 'access_denied' ? 'denied' : 'error'
    }
    res.setHeader('Location', `/?gcal=${result}#today`)
    return res.status(302).end()
  }
  try {
    const { db } = admin()
    const uid = await uidFromToken((req.headers.authorization ?? '').replace(/^Bearer /, ''))
    const action = req.query?.action
    if (action === 'start') return res.json({ url: authUrl(uid) })
    if (action === 'status') return res.json(await status(db, uid))
    if (action === 'sync') return res.json(await syncUser(db, uid))
    if (action === 'disconnect') {
      await disconnect(db, uid)
      return res.json({ ok: true })
    }
    res.status(400).json({ error: 'unknown action' })
  } catch (e) {
    fail(res, e)
  }
}
