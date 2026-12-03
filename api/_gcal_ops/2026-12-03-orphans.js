// The first connection attempts hit Google's rate limit before the new calendar's id was saved,
// leaving extra empty-ish "מומנטום" calendars. Delete every "מומנטום" calendar except the one in use.
export default {
  id: '2026-12-03-orphans',
  async run(g, meta) {
    const cals = (await g('GET', '/users/me/calendarList')).items ?? []
    const out = []
    for (const c of cals) {
      if (c.summary !== 'מומנטום' || c.accessRole !== 'owner' || c.id === meta.calendarId) continue
      await g('DELETE', `/calendars/${encodeURIComponent(c.id)}`)
      out.push(`deleted extra calendar ${c.id.slice(0, 8)}`)
    }
    out.push(`kept ${String(meta.calendarId).slice(0, 8)}; calendars now: ${cals.length - (out.length - 0)}`)
    return out
  },
}
