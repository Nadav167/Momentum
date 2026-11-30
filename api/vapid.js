// GET /api/vapid → { publicKey } for PushManager.subscribe
import { admin, fail, vapidKeys } from './_push.js'

export default async function handler(req, res) {
  try {
    const { publicKey } = await vapidKeys(admin().db)
    res.setHeader('Cache-Control', 'no-store')
    res.json({ publicKey })
  } catch (e) {
    fail(res, e)
  }
}
