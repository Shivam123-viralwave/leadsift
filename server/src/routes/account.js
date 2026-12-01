import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { q } from '../lib/db.js'
import { auth } from '../lib/auth.js'
import { h, bad, str } from '../lib/http.js'

const r = Router()
const userOut = (u) => ({ id: u.id, name: u.name, email: u.email, company: u.company, offer: u.offer, signature: u.signature, createdAt: u.created_at })

// Sign-in is closed: the site only takes demo requests (see routes/demo.js).
const CLOSED = { error: 'Sign-in is closed. Request a demo instead.' }
r.post(['/auth/register', '/auth/login'], (_req, res) => res.status(410).json(CLOSED))

r.get('/auth/me', auth, h(async (req, res) => {
  const { rows: [u] } = await q('SELECT * FROM users WHERE id = $1', [req.userId])
  if (!u) return res.status(401).json({ error: 'Sign in to continue' })
  res.json({ user: userOut(u) })
}))

r.patch('/auth/me', auth, h(async (req, res) => {
  const b = req.body
  const name = b.name === undefined ? undefined : str(b.name, 80)
  if (name === '') throw bad('Name can’t be empty')
  const { rows: [u] } = await q(
    `UPDATE users SET name = COALESCE($2, name), company = COALESCE($3, company), offer = COALESCE($4, offer), signature = COALESCE($5, signature) WHERE id = $1 RETURNING *`,
    [req.userId, name ?? null, b.company === undefined ? null : str(b.company, 120), b.offer === undefined ? null : str(b.offer, 1500), b.signature === undefined ? null : str(b.signature, 500)])
  res.json({ user: userOut(u) })
}))

r.post('/auth/password', auth, h(async (req, res) => {
  const { rows: [u] } = await q('SELECT * FROM users WHERE id = $1', [req.userId])
  if (!(await bcrypt.compare(String(req.body.current || ''), u.password_hash))) throw bad('Your current password is wrong')
  if (String(req.body.next || '').length < 8) throw bad('Use at least 8 characters for your new password')
  await q('UPDATE users SET password_hash = $2 WHERE id = $1', [u.id, await bcrypt.hash(req.body.next, 10)])
  res.json({ ok: true })
}))

r.delete('/auth/me', auth, h(async (req, res) => {
  const { rows: [u] } = await q('SELECT * FROM users WHERE id = $1', [req.userId])
  if (!(await bcrypt.compare(String(req.body.password || ''), u.password_hash))) throw bad('Your password is wrong')
  await q('DELETE FROM users WHERE id = $1', [u.id])
  res.json({ ok: true })
}))

export default r
