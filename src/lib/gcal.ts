/**
 * Google Calendar, fully client-side (no backend):
 * Google Identity Services gives a short-lived access token, then we call the REST API.
 * Setup: see README → "Google Calendar".
 */
import type { Block, BusyEvent } from '../types'

const SCOPE = 'https://www.googleapis.com/auth/calendar.events'
const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
const APP_TAG = 'habitPlannerBlockId'

interface TokenResponse {
  access_token?: string
  expires_in?: number
  error?: string
}
interface TokenClient {
  requestAccessToken: (o?: { prompt?: string }) => void
  callback: (r: TokenResponse) => void
}
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: {
            client_id: string
            scope: string
            callback: (r: TokenResponse) => void
          }) => TokenClient
          revoke: (token: string, done?: () => void) => void
        }
      }
    }
  }
}

let token: { value: string; expires: number } | null = null
let client: TokenClient | null = null
let clientFor = ''

/** Call early (e.g. on app start) so the consent popup opens straight from the click. */
export function loadGis(): Promise<void> {
  if (window.google?.accounts) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('לא הצלחתי לטעון את Google Identity Services'))
    document.head.appendChild(s)
  })
}

export const isConnected = () => !!token && token.expires > Date.now()

/** Returns a valid access token, opening Google's consent popup if needed. */
export async function getToken(clientId: string, interactive = true): Promise<string> {
  if (token && token.expires > Date.now() + 60_000) return token.value
  if (!clientId) throw new Error('חסר Google Client ID (בהגדרות)')
  await loadGis()
  if (!client || clientFor !== clientId) {
    client = window.google!.accounts.oauth2.initTokenClient({ client_id: clientId, scope: SCOPE, callback: () => {} })
    clientFor = clientId
  }
  return new Promise((resolve, reject) => {
    client!.callback = (r) => {
      if (r.error || !r.access_token) return reject(new Error(r.error ?? 'ההתחברות נכשלה'))
      token = { value: r.access_token, expires: Date.now() + (r.expires_in ?? 3600) * 1000 }
      resolve(r.access_token)
    }
    // '' = show account chooser / consent only when Google needs it
    client!.requestAccessToken({ prompt: interactive ? '' : 'none' })
  })
}

export function disconnect() {
  if (token) window.google?.accounts.oauth2.revoke(token.value)
  token = null
}

async function api<T>(clientId: string, url: string, init: RequestInit = {}): Promise<T> {
  const t = await getToken(clientId)
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', ...init.headers },
  })
  if (res.status === 401) token = null
  if (!res.ok) throw new Error(`Google Calendar: ${res.status} ${await res.text()}`)
  return res.status === 204 ? (undefined as T) : res.json()
}

interface GEvent {
  id: string
  summary?: string
  status?: string
  transparency?: string
  start: { dateTime?: string; date?: string }
  end: { dateTime?: string; date?: string }
  extendedProperties?: { private?: Record<string, string> }
}

/** Timed, non-free events in [from, to) – excluding events this app exported itself. */
export async function fetchBusy(clientId: string, from: Date, to: Date): Promise<BusyEvent[]> {
  const out: BusyEvent[] = []
  let pageToken = ''
  do {
    const q = new URLSearchParams({
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '250',
    })
    if (pageToken) q.set('pageToken', pageToken)
    const page = await api<{ items: GEvent[]; nextPageToken?: string }>(clientId, `${API}?${q}`)
    for (const e of page.items) {
      if (e.status === 'cancelled' || e.transparency === 'transparent') continue
      if (!e.start.dateTime || !e.end.dateTime) continue // all-day events don't block time
      if (e.extendedProperties?.private?.[APP_TAG]) continue
      out.push({
        id: e.id,
        title: e.summary ?? '(ללא כותרת)',
        start: new Date(e.start.dateTime).toISOString(),
        end: new Date(e.end.dateTime).toISOString(),
      })
    }
    pageToken = page.nextPageToken ?? ''
  } while (pageToken)
  return out
}

/** Create or update the Google event mirroring a block. Returns the event id. */
export async function exportBlock(clientId: string, b: Block): Promise<string> {
  const body = JSON.stringify({
    summary: b.title,
    description: 'נוצר ע״י Habit Planner',
    start: { dateTime: b.start },
    end: { dateTime: b.end },
    extendedProperties: { private: { [APP_TAG]: b.id } },
  })
  if (b.gcalEventId) {
    try {
      const e = await api<GEvent>(clientId, `${API}/${b.gcalEventId}`, { method: 'PATCH', body })
      return e.id
    } catch {
      /* deleted on Google's side – create again */
    }
  }
  const e = await api<GEvent>(clientId, API, { method: 'POST', body })
  return e.id
}

export async function deleteExported(clientId: string, eventId: string) {
  await api<void>(clientId, `${API}/${eventId}`, { method: 'DELETE' })
}
