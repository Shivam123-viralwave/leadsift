import { Router } from 'express'
import express from 'express'
import { stringify } from 'csv-stringify/sync'
import { q, pool } from '../lib/db.js'
import { auth } from '../lib/auth.js'
import { h, bad, notFound, str, int } from '../lib/http.js'
import { rescore, leadOut, LEAD_SELECT, log } from '../lib/leads.js'
import { readCsv, guessMapping, leadFromRow, upsertCompany, LEAD_FIELDS, cleanLinkedin, cleanEmail, parseEmployees } from '../lib/csv.js'
import { normaliseDomain } from '../lib/research.js'
import { aiEnabled } from '../lib/ai.js'
import { enqueue } from '../lib/queue.js'

const r = Router()
r.use('/tables', auth)
const MAX_ROWS = 5000

async function own(req) {
  const { rows: [t] } = await q('SELECT * FROM lead_tables WHERE id = $1 AND user_id = $2', [req.params.id, req.userId])
  if (!t) throw notFound('That table doesn’t exist')
  return t
}

const COUNTS = `count(*)::int AS total,
  count(*) FILTER (WHERE status = 'qualified')::int AS qualified,
  count(*) FILTER (WHERE status = 'review')::int AS review,
  count(*) FILTER (WHERE status = 'disqualified')::int AS disqualified,
  count(*) FILTER (WHERE status = 'new')::int AS unscored,
  count(*) FILTER (WHERE ai_status IN ('queued','running'))::int AS ai_pending,
  count(*) FILTER (WHERE ai_status = 'done')::int AS ai_done,
  count(*) FILTER (WHERE ai_status = 'error')::int AS ai_errors,
  count(*) FILTER (WHERE stage <> 'none')::int AS in_outreach`

const tableOut = (t, c = {}) => ({
  id: t.id, name: t.name, icpId: t.icp_id, icpName: t.icp_name || null, createdAt: t.created_at, updatedAt: t.updated_at,
  counts: { total: c.total || 0, qualified: c.qualified || 0, review: c.review || 0, disqualified: c.disqualified || 0, unscored: c.unscored || 0, aiPending: c.ai_pending || 0, aiDone: c.ai_done || 0, aiErrors: c.ai_errors || 0, inOutreach: c.in_outreach || 0 },
})

r.get('/tables', h(async (req, res) => {
  const { rows } = await q(`SELECT t.*, i.name AS icp_name, s.* , t.id AS id, t.created_at AS created_at FROM lead_tables t LEFT JOIN icps i ON i.id = t.icp_id
    LEFT JOIN LATERAL (SELECT ${COUNTS} FROM leads l WHERE l.table_id = t.id) s ON true WHERE t.user_id = $1 ORDER BY t.updated_at DESC`, [req.userId])
  res.json({ tables: rows.map((t) => tableOut(t, t)) })
}))

async function checkIcp(userId, icpId) {
  if (icpId == null) return null
  const { rowCount } = await q('SELECT 1 FROM icps WHERE id = $1 AND user_id = $2', [icpId, userId])
  if (!rowCount) throw bad('Pick one of your ideal customer profiles')
  return icpId
}

r.post('/tables', h(async (req, res) => {
  const name = str(req.body.name, 100)
  if (!name) throw bad('Give the table a name')
  const icpId = await checkIcp(req.userId, int(req.body.icpId))
  const { rows: [t] } = await q('INSERT INTO lead_tables (user_id, name, icp_id) VALUES ($1,$2,$3) RETURNING *', [req.userId, name, icpId])
  res.json({ table: tableOut(t) })
}))

r.get('/tables/:id', h(async (req, res) => {
  const t = await own(req)
  const { rows: [c] } = await q(`SELECT ${COUNTS} FROM leads WHERE table_id = $1`, [t.id])
  const { rows: [i] } = t.icp_id ? await q('SELECT name FROM icps WHERE id = $1', [t.icp_id]) : { rows: [] }
  res.json({ table: tableOut({ ...t, icp_name: i?.name }, c) })
}))

r.patch('/tables/:id', h(async (req, res) => {
  const t = await own(req)
  const name = req.body.name === undefined ? t.name : str(req.body.name, 100)
  if (!name) throw bad('Give the table a name')
  const icpId = req.body.icpId === undefined ? t.icp_id : await checkIcp(req.userId, int(req.body.icpId))
  await q('UPDATE lead_tables SET name = $2, icp_id = $3, updated_at = now() WHERE id = $1', [t.id, name, icpId])
  if (icpId !== t.icp_id) {
    await q(`UPDATE leads SET ai_status = NULL, ai_score = NULL, ai_verdict = NULL, ai_reasons = NULL, ai_error = NULL WHERE table_id = $1 AND ai_status IN ('done','error')`, [t.id])
    await rescore(t.id)
  }
  res.json({ ok: true })
}))

r.delete('/tables/:id', h(async (req, res) => {
  const t = await own(req)
  await q('DELETE FROM lead_tables WHERE id = $1', [t.id])
  res.json({ ok: true })
}))

const SORTS = { score: `COALESCE(CASE WHEN l.ai_status = 'done' THEN l.ai_score END, l.rule_score) DESC NULLS LAST, l.id`, name: 'l.first_name, l.last_name, l.id', company: 'c.name NULLS LAST, l.id', newest: 'l.id DESC' }

r.get('/tables/:id/leads', h(async (req, res) => {
  const t = await own(req)
  const where = ['l.table_id = $1']; const params = [t.id]
  const status = str(req.query.status, 20)
  if (['qualified', 'review', 'disqualified', 'new'].includes(status)) { params.push(status); where.push(`l.status = $${params.length}`) }
  const search = str(req.query.q, 100)
  if (search) { params.push(`%${search}%`); where.push(`(l.first_name || ' ' || l.last_name || ' ' || l.title || ' ' || COALESCE(c.name,'') || ' ' || COALESCE(l.email,'')) ILIKE $${params.length}`) }
  const limit = Math.min(500, int(req.query.limit) || 200), offset = Math.max(0, int(req.query.offset) || 0)
  const { rows } = await q(`${LEAD_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${SORTS[req.query.sort] || SORTS.score} LIMIT ${limit} OFFSET ${offset}`, params)
  const { rows: [{ n }] } = await q(`SELECT count(*)::int AS n FROM leads l LEFT JOIN companies c ON c.id = l.company_id WHERE ${where.join(' AND ')}`, params)
  res.json({ leads: rows.map(leadOut), total: n })
}))

// Add one lead by hand (e.g. from a LinkedIn profile you're looking at)
r.post('/tables/:id/leads', h(async (req, res) => {
  const t = await own(req)
  const b = req.body
  const first = str(b.firstName, 80), last = str(b.lastName, 120)
  if (!first && !last) throw bad('Enter the person’s name')
  const linkedin = b.linkedinUrl ? cleanLinkedin(b.linkedinUrl) : null
  if (b.linkedinUrl && !linkedin) throw bad('That doesn’t look like a LinkedIn profile URL')
  const email = b.email ? cleanEmail(b.email) : null
  if (b.email && !email) throw bad('Enter a valid email address')
  if (linkedin) {
    const dupe = await q('SELECT 1 FROM leads WHERE table_id = $1 AND lower(linkedin_url) = lower($2)', [t.id, linkedin])
    if (dupe.rowCount) throw bad('That person is already in this table')
  }
  let companyId = null
  const cname = str(b.company, 160)
  if (cname) companyId = await upsertCompany(q, req.userId, { name: cname, domain: normaliseDomain(b.companyDomain), industry: str(b.industry, 120) || null, employees: parseEmployees(b.employees), location: null })
  const { rows: [l] } = await q(`INSERT INTO leads (user_id, table_id, company_id, first_name, last_name, title, email, phone, linkedin_url, location, source)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'manual') RETURNING id`, [req.userId, t.id, companyId, first, last, str(b.title, 200), email, str(b.phone, 40) || null, linkedin, str(b.location, 160) || null])
  await rescore(t.id, [l.id])
  await q('UPDATE lead_tables SET updated_at = now() WHERE id = $1', [t.id])
  await log(req.userId, l.id, 'created', 'Added by hand')
  const { rows: [out] } = await q(`${LEAD_SELECT} WHERE l.id = $1`, [l.id])
  res.json({ lead: leadOut(out) })
}))

const big = express.json({ limit: '8mb' })

r.post('/tables/:id/import/preview', big, h(async (req, res) => {
  await own(req)
  const { headers, data } = readCsv(req.body.csv, LEAD_FIELDS)
  const mapping = guessMapping(headers, LEAD_FIELDS)
  const linkedinExport = ['First Name', 'Last Name', 'URL', 'Company', 'Position', 'Connected On'].every((x) => headers.includes(x))
  res.json({ headers, sample: data.slice(0, 5), rows: data.length, mapping, fields: LEAD_FIELDS.map(([key, label]) => ({ key, label })), linkedinExport, tooMany: data.length > MAX_ROWS, maxRows: MAX_ROWS })
}))

r.post('/tables/:id/import', big, h(async (req, res) => {
  const t = await own(req)
  const { headers, data } = readCsv(req.body.csv, LEAD_FIELDS)
  if (data.length > MAX_ROWS) throw bad(`Import up to ${MAX_ROWS.toLocaleString('en-US')} rows at a time. Split the file and import it in parts.`)
  const mapping = {}
  for (const [key] of LEAD_FIELDS) { const v = req.body.mapping?.[key]; if (v !== '' && v != null && Number(v) >= 0 && Number(v) < headers.length) mapping[key] = Number(v) }
  if (mapping.first_name == null && mapping.full_name == null && mapping.last_name == null) throw bad('Map a column to First name or Full name')
  const source = req.body.source === 'linkedin' ? 'linkedin' : 'csv'

  const { rows: existing } = await q('SELECT lower(linkedin_url) AS li, lower(email) AS em FROM leads WHERE table_id = $1', [t.id])
  const seenLi = new Set(existing.map((e) => e.li).filter(Boolean)), seenEm = new Set(existing.map((e) => e.em).filter(Boolean))
  let added = 0, skippedDupes = 0, skippedEmpty = 0
  const ids = []
  const client = await pool.connect()
  const cq = (text, params) => client.query(text, params)
  const companyCache = new Map()
  try {
    await client.query('BEGIN')
    for (const row of data) {
      const l = leadFromRow(row, mapping, headers)
      if (!l.first_name && !l.last_name) { skippedEmpty++; continue }
      const li = l.linkedin_url?.toLowerCase(), em = l.email?.toLowerCase()
      if ((li && seenLi.has(li)) || (em && seenEm.has(em))) { skippedDupes++; continue }
      if (li) seenLi.add(li); if (em) seenEm.add(em)
      let companyId = null
      if (l.company) {
        const key = l.company.name.toLowerCase()
        companyId = companyCache.get(key) ?? await upsertCompany(cq, req.userId, l.company)
        companyCache.set(key, companyId)
      }
      const { rows: [n] } = await cq(`INSERT INTO leads (user_id, table_id, company_id, first_name, last_name, title, email, phone, linkedin_url, location, source, extra)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`, [req.userId, t.id, companyId, l.first_name, l.last_name, l.title, l.email, l.phone, l.linkedin_url, l.location, source, JSON.stringify(l.extra)])
      ids.push(n.id); added++
    }
    await cq('UPDATE lead_tables SET updated_at = now() WHERE id = $1', [t.id])
    await client.query('COMMIT')
  } catch (e) { await client.query('ROLLBACK'); throw e } finally { client.release() }
  if (ids.length) await rescore(t.id, ids)
  res.json({ added, skippedDupes, skippedEmpty })
}))

r.post('/tables/:id/score', h(async (req, res) => {
  const t = await own(req)
  if (!t.icp_id) throw bad('Pick an ideal customer profile for this table first')
  res.json({ scored: await rescore(t.id) })
}))

// Queue AI qualification. scope: 'unchecked' (default) | 'all' | 'review' | ids[]
r.post('/tables/:id/ai', h(async (req, res) => {
  const t = await own(req)
  if (!aiEnabled()) throw bad('AI qualification needs an Anthropic API key on the server. See Settings → AI.')
  if (!t.icp_id) throw bad('Pick an ideal customer profile for this table first')
  const scope = req.body.scope
  const where = Array.isArray(scope) ? 'AND id = ANY($2)' : scope === 'all' ? '' : scope === 'review' ? `AND status = 'review'` : `AND (ai_status IS NULL OR ai_status = 'error')`
  const { rows } = await q(`UPDATE leads SET ai_status = 'queued', ai_error = NULL WHERE table_id = $1 AND (ai_status IS NULL OR ai_status NOT IN ('queued','running')) ${where} RETURNING id`, Array.isArray(scope) ? [t.id, scope.map(Number).filter(Boolean)] : [t.id])
  enqueue(rows.map((x) => x.id))
  res.json({ queued: rows.length })
}))

r.get('/tables/:id/export', h(async (req, res) => {
  const t = await own(req)
  const status = str(req.query.status, 20)
  const params = [t.id]; let where = 'l.table_id = $1'
  if (['qualified', 'review', 'disqualified', 'new'].includes(status)) { params.push(status); where += ' AND l.status = $2' }
  const { rows } = await q(`${LEAD_SELECT} WHERE ${where} ORDER BY ${SORTS.score}`, params)
  const out = rows.map(leadOut).map((l) => ({
    'First name': l.firstName, 'Last name': l.lastName, 'Job title': l.title, Email: l.email || '', Phone: l.phone || '', 'LinkedIn URL': l.linkedinUrl || '', Location: l.location || '',
    Company: l.company?.name || '', Website: l.company?.domain || '', Industry: l.company?.industry || '', Employees: l.company?.employees ?? '',
    Status: l.status, Score: l.score ?? '', 'Rule score': l.ruleScore ?? '', 'AI score': l.ai?.score ?? '', 'AI reasons': (l.ai?.reasons || []).join(' | '), Stage: l.stage, Notes: l.notes,
  }))
  const csv = stringify(out, { header: true, columns: out.length ? undefined : ['First name', 'Last name', 'Job title', 'Email', 'Company', 'Status', 'Score'] })
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="${t.name.replace(/[^\w\- ]+/g, '').trim() || 'leads'}${status ? `-${status}` : ''}.csv"`)
  res.send('﻿' + csv)
}))

export default r
