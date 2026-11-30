import { Router } from 'express'
import express from 'express'
import { q, pool } from '../lib/db.js'
import { auth } from '../lib/auth.js'
import { h, bad, notFound, str, int } from '../lib/http.js'
import { readCsv, guessMapping, companyFromRow, upsertCompany, COMPANY_FIELDS, cleanLinkedin, parseEmployees } from '../lib/csv.js'
import { normaliseDomain } from '../lib/research.js'
import { researchCompany } from '../lib/queue.js'
import { rescore } from '../lib/leads.js'

const r = Router()
r.use('/companies', auth)

const out = (c) => ({ id: c.id, name: c.name, domain: c.domain, linkedinUrl: c.linkedin_url, industry: c.industry, employees: c.employees, location: c.location, description: c.description, siteTitle: c.site_title, siteStatus: c.site_status, siteExcerpt: c.site_text?.slice(0, 600) || null, researchedAt: c.researched_at, leads: Number(c.leads || 0), qualified: Number(c.qualified || 0), updatedAt: c.updated_at })
const SELECT = `SELECT c.*, (SELECT count(*) FROM leads l WHERE l.company_id = c.id) AS leads, (SELECT count(*) FROM leads l WHERE l.company_id = c.id AND l.status = 'qualified') AS qualified FROM companies c`

async function own(req) {
  const { rows: [c] } = await q(`${SELECT} WHERE c.id = $1 AND c.user_id = $2`, [req.params.id, req.userId])
  if (!c) throw notFound('That company doesn’t exist')
  return c
}
// Rescore every table that has a lead at this company
async function rescoreFor(companyId) {
  const { rows } = await q('SELECT DISTINCT table_id FROM leads WHERE company_id = $1', [companyId])
  for (const t of rows) {
    const { rows: ids } = await q('SELECT id FROM leads WHERE table_id = $1 AND company_id = $2', [t.table_id, companyId])
    await rescore(t.table_id, ids.map((x) => x.id))
  }
}

r.get('/companies', h(async (req, res) => {
  const params = [req.userId]; let where = 'c.user_id = $1'
  const search = str(req.query.q, 100)
  if (search) { params.push(`%${search}%`); where += ` AND (c.name || ' ' || COALESCE(c.domain,'') || ' ' || COALESCE(c.industry,'') || ' ' || COALESCE(c.location,'')) ILIKE $2` }
  const limit = Math.min(500, int(req.query.limit) || 200), offset = Math.max(0, int(req.query.offset) || 0)
  const { rows } = await q(`${SELECT} WHERE ${where} ORDER BY c.updated_at DESC LIMIT ${limit} OFFSET ${offset}`, params)
  const { rows: [{ n }] } = await q(`SELECT count(*)::int AS n FROM companies c WHERE ${where}`, params)
  res.json({ companies: rows.map(out), total: n })
}))

function read(b, partial = false) {
  const v = {}
  if (!partial || b.name !== undefined) { v.name = str(b.name, 160); if (!v.name) throw bad('Enter the company name') }
  if (!partial || b.domain !== undefined) { v.domain = b.domain ? normaliseDomain(b.domain) : null; if (b.domain && !v.domain) throw bad('Enter a website like acme.com') }
  if (!partial || b.linkedinUrl !== undefined) { v.linkedin_url = b.linkedinUrl ? cleanLinkedin(b.linkedinUrl) : null; if (b.linkedinUrl && !v.linkedin_url) throw bad('That doesn’t look like a LinkedIn URL') }
  for (const [k, col, max] of [['industry', 'industry', 120], ['location', 'location', 160], ['description', 'description', 2000]]) if (!partial || b[k] !== undefined) v[col] = str(b[k], max) || null
  if (!partial || b.employees !== undefined) v.employees = parseEmployees(b.employees)
  return v
}

r.post('/companies', h(async (req, res) => {
  const v = read(req.body)
  const dupe = await q('SELECT 1 FROM companies WHERE user_id = $1 AND lower(name) = lower($2)', [req.userId, v.name])
  if (dupe.rowCount) throw bad('That company is already in your database')
  const id = await upsertCompany(q, req.userId, v)
  req.params.id = id
  res.json({ company: out(await own(req)) })
}))

r.patch('/companies/:id', h(async (req, res) => {
  const c = await own(req)
  const v = read(req.body, true)
  const cols = Object.keys(v)
  if (cols.length) {
    if (v.name && v.name.toLowerCase() !== c.name.toLowerCase()) {
      const dupe = await q('SELECT 1 FROM companies WHERE user_id = $1 AND lower(name) = lower($2) AND id <> $3', [req.userId, v.name, c.id])
      if (dupe.rowCount) throw bad('Another company already has that name')
    }
    const domainChanged = 'domain' in v && v.domain !== c.domain
    await q(`UPDATE companies SET ${cols.map((k, i) => `${k} = $${i + 2}`).join(', ')}${domainChanged ? ', site_text = NULL, site_title = NULL, site_status = NULL, researched_at = NULL' : ''}, updated_at = now() WHERE id = $1`, [c.id, ...cols.map((k) => v[k])])
    await rescoreFor(c.id)
  }
  res.json({ company: out(await own(req)) })
}))

r.delete('/companies/:id', h(async (req, res) => {
  const c = await own(req)
  const { rows } = await q('SELECT DISTINCT table_id FROM leads WHERE company_id = $1', [c.id])
  await q('DELETE FROM companies WHERE id = $1', [c.id])
  for (const t of rows) await rescore(t.table_id)
  res.json({ ok: true })
}))

r.post('/companies/:id/research', h(async (req, res) => {
  const c = await own(req)
  try { await researchCompany(c.id) } catch (e) { throw bad(`Couldn’t read ${c.domain || 'the website'}: ${e.message}`) }
  res.json({ company: out(await own(req)) })
}))

const big = express.json({ limit: '8mb' })
r.post('/companies/import/preview', big, h(async (req, res) => {
  const { headers, data } = readCsv(req.body.csv, COMPANY_FIELDS)
  res.json({ headers, sample: data.slice(0, 5), rows: data.length, mapping: guessMapping(headers, COMPANY_FIELDS), fields: COMPANY_FIELDS.map(([key, label]) => ({ key, label })), maxRows: 10000, tooMany: data.length > 10000 })
}))

r.post('/companies/import', big, h(async (req, res) => {
  const { headers, data } = readCsv(req.body.csv, COMPANY_FIELDS)
  if (data.length > 10000) throw bad('Import up to 10,000 companies at a time')
  const mapping = {}
  for (const [key] of COMPANY_FIELDS) { const v = req.body.mapping?.[key]; if (v !== '' && v != null && Number(v) >= 0 && Number(v) < headers.length) mapping[key] = Number(v) }
  if (mapping.name == null) throw bad('Map a column to Company name')
  const client = await pool.connect()
  const ids = new Set(); let skipped = 0
  try {
    await client.query('BEGIN')
    for (const row of data) {
      const c = companyFromRow(row, mapping)
      if (!c) { skipped++; continue }
      ids.add(await upsertCompany((t, p) => client.query(t, p), req.userId, c))
    }
    await client.query('COMMIT')
  } catch (e) { await client.query('ROLLBACK'); throw e } finally { client.release() }
  // Fresh company facts can change lead scores
  const { rows } = await q('SELECT DISTINCT table_id FROM leads WHERE company_id = ANY($1)', [[...ids]])
  for (const t of rows) await rescore(t.table_id)
  res.json({ saved: ids.size, skipped })
}))

export default r
