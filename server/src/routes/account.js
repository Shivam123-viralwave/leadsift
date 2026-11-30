import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { q } from '../lib/db.js'
import { auth, sign } from '../lib/auth.js'
import { h, bad, str } from '../lib/http.js'

const r = Router()
const userOut = (u) => ({ id: u.id, name: u.name, email: u.email, company: u.company, offer: u.offer, signature: u.signature, createdAt: u.created_at })

r.post('/auth/register', h(async (req, res) => {
  const name = str(req.body.name, 80), email = str(req.body.email, 200).toLowerCase(), password = String(req.body.password || '')
  if (!name) throw bad('Enter your name')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw bad('Enter a valid email address')
  if (password.length < 8) throw bad('Use at least 8 characters for your password')
  const exists = await q('SELECT 1 FROM users WHERE email = $1', [email])
  if (exists.rowCount) throw bad('An account with that email already exists. Log in instead.')
  const { rows: [u] } = await q('INSERT INTO users (name, email, password_hash, company) VALUES ($1,$2,$3,$4) RETURNING *', [name, email, await bcrypt.hash(password, 10), str(req.body.company, 120)])
  res.json({ token: sign(u), user: userOut(u) })
}))

r.post('/auth/login', h(async (req, res) => {
  const { rows: [u] } = await q('SELECT * FROM users WHERE email = $1', [str(req.body.email, 200).toLowerCase()])
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.password_hash))) throw bad('That email and password don’t match')
  res.json({ token: sign(u), user: userOut(u) })
}))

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
