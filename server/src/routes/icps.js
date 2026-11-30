import { Router } from 'express'
import { q } from '../lib/db.js'
import { auth } from '../lib/auth.js'
import { h, bad, notFound, str, int } from '../lib/http.js'
import { cleanRules, SENIORITY } from '../lib/score.js'
import { rescore } from '../lib/leads.js'

const r = Router()
r.use('/icps', auth)

const icpOut = (i) => ({ id: i.id, name: i.name, description: i.description, rules: cleanRules(i.rules), qualifyAt: i.qualify_at, reviewAt: i.review_at, tables: Number(i.tables || 0), createdAt: i.created_at, updatedAt: i.updated_at })

function read(b) {
  const name = str(b.name, 100)
  if (!name) throw bad('Give the profile a name')
  const qualifyAt = Math.max(1, Math.min(100, int(b.qualifyAt) ?? 70))
  const reviewAt = Math.max(0, Math.min(qualifyAt - 1, int(b.reviewAt) ?? 40))
  return { name, description: str(b.description, 3000), rules: cleanRules(b.rules), qualifyAt, reviewAt }
}

r.get('/icps', h(async (req, res) => {
  const { rows } = await q('SELECT i.*, (SELECT count(*) FROM lead_tables t WHERE t.icp_id = i.id) AS tables FROM icps i WHERE user_id = $1 ORDER BY updated_at DESC', [req.userId])
  res.json({ icps: rows.map(icpOut), seniority: SENIORITY.map(({ id, label }) => ({ id, label })) })
}))

r.post('/icps', h(async (req, res) => {
  const v = read(req.body)
  const { rows: [i] } = await q('INSERT INTO icps (user_id, name, description, rules, qualify_at, review_at) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *', [req.userId, v.name, v.description, JSON.stringify(v.rules), v.qualifyAt, v.reviewAt])
  res.json({ icp: icpOut(i) })
}))

r.get('/icps/:id', h(async (req, res) => {
  const { rows: [i] } = await q('SELECT * FROM icps WHERE id = $1 AND user_id = $2', [req.params.id, req.userId])
  if (!i) throw notFound('That profile doesn’t exist')
  res.json({ icp: icpOut(i) })
}))

r.put('/icps/:id', h(async (req, res) => {
  const v = read(req.body)
  const { rows: [i] } = await q('UPDATE icps SET name=$3, description=$4, rules=$5, qualify_at=$6, review_at=$7, updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING *', [req.params.id, req.userId, v.name, v.description, JSON.stringify(v.rules), v.qualifyAt, v.reviewAt])
  if (!i) throw notFound('That profile doesn’t exist')
  // Every table using this profile gets rescored straight away
  // AI verdicts were judged against the old criteria, so they are cleared.
  const { rows: tables } = await q('SELECT id FROM lead_tables WHERE icp_id = $1', [i.id])
  await q(`UPDATE leads SET ai_status = NULL, ai_score = NULL, ai_verdict = NULL, ai_reasons = NULL, ai_error = NULL WHERE table_id = ANY($1) AND ai_status IN ('done','error')`, [tables.map((t) => t.id)])
  for (const t of tables) await rescore(t.id)
  res.json({ icp: icpOut(i), rescoredTables: tables.length })
}))

r.delete('/icps/:id', h(async (req, res) => {
  const { rows: tables } = await q('SELECT id FROM lead_tables WHERE icp_id = $1 AND user_id = $2', [req.params.id, req.userId])
  const del = await q('DELETE FROM icps WHERE id = $1 AND user_id = $2', [req.params.id, req.userId])
  if (!del.rowCount) throw notFound('That profile doesn’t exist')
  for (const t of tables) await rescore(t.id)
  res.json({ ok: true })
}))

export default r
