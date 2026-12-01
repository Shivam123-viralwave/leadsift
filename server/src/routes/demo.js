// "Request a demo" leads from the marketing site, saved to demo_requests.
import { Router } from 'express'
import { q } from '../lib/db.js'

const r = Router()
const s = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || ''

// At most 5 requests per visitor every 10 minutes
const recent = new Map()
const limited = (ip) => {
  const now = Date.now(), list = (recent.get(ip) || []).filter((t) => now - t < 600_000)
  list.push(now); recent.set(ip, list)
  return list.length > 5
}
setInterval(() => { const now = Date.now(); for (const [k, v] of recent) if (!v.some((t) => now - t < 600_000)) recent.delete(k) }, 600_000).unref()

r.post('/demo-requests', async (req, res, next) => {
  try {
    const b = req.body || {}
    if (s(b.website, 200)) return res.json({ ok: true }) // honeypot: bots fill every field
    if (limited(clientIp(req))) return res.status(429).json({ error: 'You’ve sent a few requests already. Please try again in a few minutes.' })
    const name = s(b.name, 80), email = s(b.email, 200).toLowerCase(), phone = s(b.phone, 30)
    const digits = phone.replace(/[\s()+.-]/g, '')
    const errors = {}
    if (!name) errors.name = 'Enter your name'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address'
    if (!/^\d{7,15}$/.test(digits)) errors.phone = 'Enter a valid phone number, with country code if outside your country'
    if (Object.keys(errors).length) return res.status(400).json({ error: Object.values(errors)[0], fields: errors })
    await q('INSERT INTO demo_requests (name, email, phone, company, message, page, ip, user_agent) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [name, email, phone, s(b.company, 120), s(b.message, 2000), s(b.page, 500) || null, clientIp(req).slice(0, 64), s(req.headers['user-agent'], 300)])
    res.json({ ok: true })
  } catch (e) { next(e) }
})

export default r
