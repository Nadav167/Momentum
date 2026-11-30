// POST /api/test (Authorization: Bearer <Firebase ID token>) → a test notification to the user's devices
import { admin, fail, sendToUser } from './_push.js'

export default async function handler(req, res) {
  try {
    const { db, auth } = admin()
    const token = (req.headers.authorization ?? '').replace(/^Bearer /, '')
    const { uid } = await auth.verifyIdToken(token).catch(() => {
      throw Object.assign(new Error('not signed in'), { status: 401 })
    })
    const sent = await sendToUser(db, uid, { title: 'מומנטום', body: 'ההתראות עובדות ✓', tag: 'test', url: '/' })
    res.json({ sent })
  } catch (e) {
    fail(res, e)
  }
}
