// Sends "Book a demo" leads to Lead Hub, the central lead inbox.
// The site key is public by design: it can only add leads, not read them.
const API = (import.meta.env.VITE_LEADHUB_API_URL || '').replace(/\/$/, '')
const KEY = import.meta.env.VITE_LEADHUB_SITE_KEY || ''
const FALLBACK = 'Couldn’t send your request. Please try again.'

export type Lead = { name: string; email: string; phone: string; company?: string; message?: string; preferredTime?: string; consent: boolean }

/** Resolves when Lead Hub saved the lead (201); throws an Error with a message for the user otherwise. */
export async function sendToLeadHub(lead: Lead): Promise<void> {
  if (!API || !KEY) { console.warn('[leadhub] VITE_LEADHUB_API_URL / VITE_LEADHUB_SITE_KEY not set — lead not sent to Lead Hub'); return }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 20_000)
  let res: Response
  try {
    res = await fetch(`${API}/v1/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Site-Key': KEY },
      body: JSON.stringify({ ...lead, page: window.location.pathname }),
      signal: ctrl.signal,
    })
  } catch { throw new Error(FALLBACK) } finally { clearTimeout(timer) }
  if (res.status === 201) return
  const data = await res.json().catch(() => ({}))
  throw new Error((data as { error?: string }).error || FALLBACK)
}
