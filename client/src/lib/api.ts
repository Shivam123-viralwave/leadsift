const KEY = 'leadsift_token'
export const getToken = () => { try { return localStorage.getItem(KEY) } catch { return null } }
export const setToken = (t: string | null) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY) } catch { /* storage unavailable */ } }

// The API runs on a free Render instance that sleeps when idle and takes ~20-50 s to wake.
// While it boots, the Vercel proxy answers 502/503/504 without reaching the API, so those
// responses are safe to retry.
const WAKING = new Set([502, 503, 504])
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function fetchAwake(url: string, init?: RequestInit): Promise<Response> {
  const until = Date.now() + 90_000
  for (let wait = 2000; ; wait = Math.min(wait * 1.5, 8000)) {
    let res: Response | null = null
    try { res = await fetch(url, init) } catch (e) { if (Date.now() > until) throw e }
    if (res && !WAKING.has(res.status)) return res
    if (Date.now() > until) { if (res) return res; throw new Error('Can’t reach the server. Check your connection and try again.') }
    await sleep(wait)
  }
}

export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  let res: Response
  try { res = await fetchAwake(`/api${path}`, { method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'), headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined }) }
  catch { throw new Error('Can’t reach the server. Check your connection and try again.') }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`)
  return data as T
}

// Authenticated file download (CSV export)
export async function download(path: string, fallbackName: string) {
  const res = await fetchAwake(`/api${path}`, { headers: { Authorization: `Bearer ${getToken() || ''}` } })
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error((d as { error?: string }).error || 'Download failed') }
  const name = res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] || fallbackName
  const url = URL.createObjectURL(await res.blob())
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export type Status = 'new' | 'qualified' | 'review' | 'disqualified'
export type Stage = 'none' | 'to_contact' | 'contacted' | 'replied' | 'meeting' | 'lost'
export type Seniority = 'owner' | 'c_level' | 'vp' | 'director' | 'manager' | 'senior' | 'individual'
export type Rules = {
  titles: { keywords: string[]; weight: number }
  seniority: { levels: Seniority[]; weight: number }
  industries: { keywords: string[]; weight: number }
  size: { min: number | null; max: number | null; weight: number }
  locations: { keywords: string[]; weight: number }
  exclude: { keywords: string[] }
  requireEmail: boolean
}
export type Icp = { id: number; name: string; description: string; rules: Rules; qualifyAt: number; reviewAt: number; tables: number; createdAt: string; updatedAt: string }
export type Counts = { total: number; qualified: number; review: number; disqualified: number; unscored: number; aiPending: number; aiDone: number; aiErrors: number; inOutreach: number }
export type LeadTable = { id: number; name: string; icpId: number | null; icpName: string | null; createdAt: string; updatedAt: string; counts: Counts }
export type Check = { key: string; label: string; weight: number; result: 'pass' | 'fail' | 'unknown'; detail: string }
export type Lead = {
  id: number; tableId: number; companyId: number | null
  firstName: string; lastName: string; title: string; email: string | null; phone: string | null; linkedinUrl: string | null; location: string | null; source: string; extra: Record<string, string>
  ruleScore: number | null; ruleChecks: Check[]
  ai: { status: 'queued' | 'running' | 'done' | 'error'; score: number | null; verdict: Status | null; reasons: string[]; missing: string[]; error: string | null; at: string | null } | null
  score: number | null; status: Status; statusLocked: boolean; stage: Stage; notes: string
  company: { id: number; name: string; domain: string | null; industry: string | null; employees: number | null; location: string | null } | null
  createdAt: string; updatedAt: string
  tableName?: string; lastMessageAt?: string | null
}
export type Company = { id: number; name: string; domain: string | null; linkedinUrl: string | null; industry: string | null; employees: number | null; location: string | null; description: string | null; siteTitle: string | null; siteStatus: string | null; siteExcerpt: string | null; researchedAt: string | null; leads?: number; qualified?: number; updatedAt?: string }
export type Message = { id: number; channel: 'linkedin' | 'email'; subject: string | null; body: string; byAi: boolean; sentAt: string | null; createdAt: string }
export type Template = { id: number; name: string; channel: 'linkedin' | 'email'; subject: string | null; body: string; createdAt: string }
export type Meta = { ai: boolean; model: string | null; seniority: { id: Seniority; label: string }[] }
export type ImportPreview = { headers: string[]; sample: string[][]; rows: number; mapping: Record<string, number>; fields: { key: string; label: string }[]; linkedinExport?: boolean; tooMany: boolean; maxRows: number }
