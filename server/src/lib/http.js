// Small helpers shared by the route files
export class HttpError extends Error { constructor(status, message) { super(message); this.status = status } }
export const bad = (msg) => new HttpError(400, msg)
export const notFound = (what = 'Not found') => new HttpError(404, what)
// Wrap async handlers so thrown errors reach the error middleware
export const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
export const str = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
export const int = (v) => { const n = Number(String(v ?? '').replace(/[, ]/g, '')); return Number.isFinite(n) && String(v ?? '').trim() !== '' ? Math.round(n) : null }
export const list = (v, max = 50) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,\n]/) : []).map((s) => String(s).trim().slice(0, 80)).filter(Boolean).slice(0, max)
