import { Router } from 'express'
import { q } from '../lib/db.js'
import { auth } from '../lib/auth.js'
import { h, bad, notFound, str, int } from '../lib/http.js'
import { rescore, leadOut, LEAD_SELECT, log, icpRow } from '../lib/leads.js'
import { cleanLinkedin, cleanEmail, upsertCompany } from '../lib/csv.js'
import { aiEnabled, draftOutreach } from '../lib/ai.js'
import { enqueue } from '../lib/queue.js'

const r = Router()
r.use(['/leads', '/pipeline', '/messages', '/templates'], auth)
export const STAGES = ['none', 'to_contact', 'contacted', 'replied', 'meeting', 'lost']
const STATUSES = ['new', 'qualified', 'review', 'disqualified']

async function own(req, id = req.params.id) {
  const { rows: [l] } = await q(`${LEAD_SELECT} WHERE l.id = $1 AND l.user_id = $2`, [id, req.userId])
  if (!l) throw notFound('That lead doesn’t exist')
  return l
}

const msgOut = (m) => ({ id: m.id, channel: m.channel, subject: m.subject, body: m.body, byAi: m.by_ai, sentAt: m.sent_at, createdAt: m.created_at })

r.get('/leads/:id', h(async (req, res) => {
  const l = await own(req)
  const [{ rows: [company] }, { rows: messages }, { rows: activity }, { rows: [table] }] = await Promise.all([
    l.company_id ? q('SELECT * FROM companies WHERE id = $1', [l.company_id]) : { rows: [] },
    q('SELECT * FROM messages WHERE lead_id = $1 ORDER BY created_at DESC', [l.id]),
    q('SELECT kind, detail, created_at FROM activity WHERE lead_id = $1 ORDER BY created_at DESC LIMIT 50', [l.id]),
    q('SELECT t.id, t.name, t.icp_id, i.name AS icp_name, i.qualify_at, i.review_at FROM lead_tables t LEFT JOIN icps i ON i.id = t.icp_id WHERE t.id = $1', [l.table_id]),
  ])
  res.json({
    lead: leadOut(l),
    company: company ? { id: company.id, name: company.name, domain: company.domain, linkedinUrl: company.linkedin_url, industry: company.industry, employees: company.employees, location: company.location, description: company.description, siteTitle: company.site_title, siteStatus: company.site_status, siteExcerpt: company.site_text?.slice(0, 600) || null, researchedAt: company.researched_at } : null,
    table: { id: table.id, name: table.name, icpId: table.icp_id, icpName: table.icp_name, qualifyAt: table.qualify_at, reviewAt: table.review_at },
    messages: messages.map(msgOut),
    activity: activity.map((a) => ({ kind: a.kind, detail: a.detail, at: a.created_at })),
  })
}))

r.patch('/leads/:id', h(async (req, res) => {
  const l = await own(req)
  const b = req.body; const sets = []; const params = [l.id]
  const set = (col, v) => { params.push(v); sets.push(`${col} = $${params.length}`) }
  let rescoreNeeded = false
  for (const [k, col, max] of [['firstName', 'first_name', 80], ['lastName', 'last_name', 120], ['title', 'title', 200], ['location', 'location', 160], ['phone', 'phone', 40], ['notes', 'notes', 5000]]) {
    if (b[k] !== undefined) { set(col, str(b[k], max)); if (['title', 'location'].includes(k)) rescoreNeeded = true }
  }
  if (b.email !== undefined) { const e = b.email ? cleanEmail(b.email) : null; if (b.email && !e) throw bad('Enter a valid email address'); set('email', e); rescoreNeeded = true }
  if (b.linkedinUrl !== undefined) { const u = b.linkedinUrl ? cleanLinkedin(b.linkedinUrl) : null; if (b.linkedinUrl && !u) throw bad('That doesn’t look like a LinkedIn profile URL'); set('linkedin_url', u) }
  if (b.company !== undefined) {
    const name = str(b.company, 160)
    set('company_id', name ? await upsertCompany(q, req.userId, { name }) : null); rescoreNeeded = true
  }
  if (b.status !== undefined) {
    if (b.status === 'auto') set('status_locked', false), (rescoreNeeded = true)
    else { if (!STATUSES.includes(b.status)) throw bad('Unknown status'); set('status', b.status); set('status_locked', true); await log(req.userId, l.id, 'status', `Marked ${b.status} by hand`) }
  }
  if (b.stage !== undefined) {
    if (!STAGES.includes(b.stage)) throw bad('Unknown stage')
    set('stage', b.stage)
    if (b.stage !== l.stage) await log(req.userId, l.id, 'stage', b.stage)
  }
  if (sets.length) await q(`UPDATE leads SET ${sets.join(', ')}, updated_at = now() WHERE id = $1`, params)
  if (rescoreNeeded) await rescore(l.table_id, [l.id])
  res.json({ lead: leadOut(await own(req)) })
}))

r.delete('/leads/:id', h(async (req, res) => {
  const l = await own(req)
  await q('DELETE FROM leads WHERE id = $1', [l.id])
  res.json({ ok: true })
}))

r.post('/leads/bulk', h(async (req, res) => {
  const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).map(Number).filter(Boolean).slice(0, 2000)
  if (!ids.length) throw bad('Select at least one lead')
  const { action, value } = req.body
  if (action === 'delete') { const d = await q('DELETE FROM leads WHERE id = ANY($1) AND user_id = $2', [ids, req.userId]); return res.json({ changed: d.rowCount }) }
  if (action === 'stage') {
    if (!STAGES.includes(value)) throw bad('Unknown stage')
    const u = await q('UPDATE leads SET stage = $3, updated_at = now() WHERE id = ANY($1) AND user_id = $2 AND stage <> $3 RETURNING id', [ids, req.userId, value])
    for (const row of u.rows) await log(req.userId, row.id, 'stage', value)
    return res.json({ changed: u.rowCount })
  }
  if (action === 'status') {
    if (!STATUSES.includes(value)) throw bad('Unknown status')
    const u = await q('UPDATE leads SET status = $3, status_locked = true, updated_at = now() WHERE id = ANY($1) AND user_id = $2', [ids, req.userId, value])
    return res.json({ changed: u.rowCount })
  }
  throw bad('Unknown action')
}))

r.post('/leads/:id/ai', h(async (req, res) => {
  const l = await own(req)
  if (!aiEnabled()) throw bad('AI qualification needs an Anthropic API key on the server. See Settings → AI.')
  const { rows: [t] } = await q('SELECT icp_id FROM lead_tables WHERE id = $1', [l.table_id])
  if (!t.icp_id) throw bad('Pick an ideal customer profile for this table first')
  if (['queued', 'running'].includes(l.ai_status)) return res.json({ queued: 0 })
  await q(`UPDATE leads SET ai_status = 'queued', ai_error = NULL WHERE id = $1`, [l.id])
  enqueue([l.id])
  res.json({ queued: 1 })
}))

// Fill {{placeholders}} in a template from the lead and the sender
export function fill(text, l, user) {
  const v = { first_name: l.first_name, last_name: l.last_name, full_name: `${l.first_name} ${l.last_name}`.trim(), title: l.title, company: l.c_name || 'your company', location: l.location || '', my_name: user.name, my_company: user.company }
  return String(text || '').replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k) => (k in v ? v[k] || '' : m))
}

// Draft a message: AI when available and asked for, otherwise from a saved template
r.post('/leads/:id/draft', h(async (req, res) => {
  const l = await own(req)
  const channel = req.body.channel === 'email' ? 'email' : 'linkedin'
  const { rows: [user] } = await q('SELECT * FROM users WHERE id = $1', [req.userId])
  if (req.body.templateId) {
    const { rows: [tpl] } = await q('SELECT * FROM templates WHERE id = $1 AND user_id = $2', [req.body.templateId, req.userId])
    if (!tpl) throw notFound('That template doesn’t exist')
    return res.json({ draft: { channel: tpl.channel, subject: tpl.subject ? fill(tpl.subject, l, user) : null, body: fill(tpl.body, l, user), byAi: false } })
  }
  if (!aiEnabled()) throw bad('AI drafts need an Anthropic API key on the server. Use a template instead, or see Settings → AI.')
  const { rows: [company] } = l.company_id ? await q('SELECT * FROM companies WHERE id = $1', [l.company_id]) : { rows: [] }
  const { rows: [icp] } = await q('SELECT i.* FROM lead_tables t JOIN icps i ON i.id = t.icp_id WHERE t.id = $1', [l.table_id])
  try {
    const d = await draftOutreach({ lead: l, company, icp: icpRow(icp), user, channel, instructions: str(req.body.instructions, 500) })
    res.json({ draft: { channel, subject: d.subject, body: d.body, byAi: true } })
  } catch (e) {
    throw bad(e?.status === 401 ? 'The Anthropic API key was rejected' : e?.status === 429 ? 'AI rate limit reached. Try again in a minute.' : e.message)
  }
}))

r.post('/leads/:id/messages', h(async (req, res) => {
  const l = await own(req)
  const channel = req.body.channel === 'email' ? 'email' : 'linkedin'
  const body = str(req.body.body, 5000)
  if (!body) throw bad('The message is empty')
  const sent = !!req.body.sent
  const { rows: [m] } = await q('INSERT INTO messages (user_id, lead_id, channel, subject, body, by_ai, sent_at) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [req.userId, l.id, channel, channel === 'email' ? str(req.body.subject, 200) : null, body, !!req.body.byAi, sent ? new Date() : null])
  if (sent) await markSent(req.userId, l)
  else await log(req.userId, l.id, 'draft_saved', channel)
  res.json({ message: msgOut(m) })
}))

async function markSent(userId, l) {
  await q(`UPDATE leads SET stage = CASE WHEN stage IN ('none','to_contact') THEN 'contacted' ELSE stage END, updated_at = now() WHERE id = $1`, [l.id])
  await log(userId, l.id, 'sent', 'Message marked as sent')
}

r.post('/messages/:id/sent', h(async (req, res) => {
  const { rows: [m] } = await q('UPDATE messages SET sent_at = COALESCE(sent_at, now()) WHERE id = $1 AND user_id = $2 RETURNING *', [req.params.id, req.userId])
  if (!m) throw notFound('That message doesn’t exist')
  await markSent(req.userId, await own(req, m.lead_id))
  res.json({ message: msgOut(m) })
}))

r.delete('/messages/:id', h(async (req, res) => {
  const d = await q('DELETE FROM messages WHERE id = $1 AND user_id = $2', [req.params.id, req.userId])
  if (!d.rowCount) throw notFound('That message doesn’t exist')
  res.json({ ok: true })
}))

r.get('/pipeline', h(async (req, res) => {
  const { rows } = await q(`${LEAD_SELECT} WHERE l.user_id = $1 AND l.stage <> 'none' ORDER BY l.updated_at DESC LIMIT 1000`, [req.userId])
  const { rows: last } = await q(`SELECT DISTINCT ON (lead_id) lead_id, sent_at, created_at FROM messages WHERE user_id = $1 ORDER BY lead_id, created_at DESC`, [req.userId])
  const lastBy = new Map(last.map((m) => [m.lead_id, m.sent_at || m.created_at]))
  const { rows: tables } = await q('SELECT id, name FROM lead_tables WHERE user_id = $1', [req.userId])
  const names = new Map(tables.map((t) => [t.id, t.name]))
  res.json({ leads: rows.map((l) => ({ ...leadOut(l), tableName: names.get(l.table_id), lastMessageAt: lastBy.get(l.id) || null })), stages: STAGES.filter((s) => s !== 'none') })
}))

// Templates
const tplOut = (t) => ({ id: t.id, name: t.name, channel: t.channel, subject: t.subject, body: t.body, createdAt: t.created_at })
function readTpl(b) {
  const name = str(b.name, 80), body = str(b.body, 5000)
  if (!name) throw bad('Give the template a name')
  if (!body) throw bad('The template is empty')
  const channel = b.channel === 'email' ? 'email' : 'linkedin'
  if (channel === 'linkedin' && body.length > 300) throw bad('LinkedIn connection notes are limited to 300 characters')
  return { name, body, channel, subject: channel === 'email' ? str(b.subject, 200) : null }
}
r.get('/templates', h(async (req, res) => {
  const { rows } = await q('SELECT * FROM templates WHERE user_id = $1 ORDER BY created_at DESC', [req.userId])
  res.json({ templates: rows.map(tplOut) })
}))
r.post('/templates', h(async (req, res) => {
  const v = readTpl(req.body)
  const { rows: [t] } = await q('INSERT INTO templates (user_id, name, channel, subject, body) VALUES ($1,$2,$3,$4,$5) RETURNING *', [req.userId, v.name, v.channel, v.subject, v.body])
  res.json({ template: tplOut(t) })
}))
r.put('/templates/:id', h(async (req, res) => {
  const v = readTpl(req.body)
  const { rows: [t] } = await q('UPDATE templates SET name=$3, channel=$4, subject=$5, body=$6 WHERE id=$1 AND user_id=$2 RETURNING *', [req.params.id, req.userId, v.name, v.channel, v.subject, v.body])
  if (!t) throw notFound('That template doesn’t exist')
  res.json({ template: tplOut(t) })
}))
r.delete('/templates/:id', h(async (req, res) => {
  const d = await q('DELETE FROM templates WHERE id = $1 AND user_id = $2', [req.params.id, req.userId])
  if (!d.rowCount) throw notFound('That template doesn’t exist')
  res.json({ ok: true })
}))

export default r
