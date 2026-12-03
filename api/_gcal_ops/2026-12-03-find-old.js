// Read-only: find the events Claude put in Nadav's calendars before Momentum synced on its own
// (gym, AI project, free time, homework blocks), so they can be removed after he says yes.
const LOOK = /חדר כושר|הליכון|משקולות|פרויקט בבינה|פנאי|זמן חופשי|📚|📤|✍️|🏋️|🚶|🤖|תרגיל|יבש|רטוב|אחסון מידע ת/

export default {
  id: '2026-12-03-find-old',
  async run(g, meta) {
    const out = []
    const cals = (await g('GET', '/users/me/calendarList')).items ?? []
    const from = new Date(Date.now() - 7 * 86_400_000).toISOString()
    const to = new Date(Date.now() + 70 * 86_400_000).toISOString()
    for (const c of cals) {
      if (c.id === meta.calendarId) continue
      out.push(`CAL ${c.summary} [${c.accessRole}]`)
      let page
      const found = {}
      do {
        const q = new URLSearchParams({ timeMin: from, timeMax: to, singleEvents: 'true', maxResults: '2500', ...(page && { pageToken: page }) })
        const r = await g('GET', `/calendars/${encodeURIComponent(c.id)}/events?${q}`)
        for (const e of r.items ?? []) {
          const t = e.summary ?? ''
          if (!LOOK.test(t)) continue
          const k = `${t}${e.recurringEventId ? ' (recurring)' : ''}`
          found[k] = (found[k] ?? 0) + 1
        }
        page = r.nextPageToken
      } while (page)
      for (const [k, n] of Object.entries(found)) out.push(`  ${n}× ${k}`)
    }
    return out
  },
}
