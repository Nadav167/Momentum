// POST /api/test (Authorization: Bearer <Firebase ID token>) → a test notification to the user's devices
import { admin, fail, sendToUser, uidFromToken } from './_push.js'

export default async function handler(req, res) {
  try {
    const { db } = admin()
    const uid = await uidFromToken((req.headers.authorization ?? '').replace(/^Bearer /, ''))
    const sent = await sendToUser(db, uid, { title: 'מומנטום', body: 'ההתראות עובדות ✓', tag: 'test', url: '/' })
    res.json({ sent })
  } catch (e) {
    fail(res, e)
  }
}
