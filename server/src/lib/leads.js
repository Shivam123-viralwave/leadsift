// Shared lead logic: scoring a table, serialising rows, logging activity.
import { q } from './db.js'
import { cleanRules, scoreLead, statusFor } from './score.js'

export const icpRow = (r) => r && ({ ...r, rules: cleanRules(r.rules) })

export async function loadIcpForTable(tableId) {
  const { rows } = await q('SELECT i.* FROM lead_tables t JOIN icps i ON i.id = t.icp_id WHERE t.id = $1', [tableId])
  return icpRow(rows[0])
}

export const log = (userId, leadId, kind, detail = '') => q('INSERT INTO activity (user_id, lead_id, kind, detail) VALUES ($1,$2,$3,$4)', [userId, leadId, kind, detail])

// Re-run rule scoring for a table (or some of its leads). Status follows the AI verdict
// when one exists, and is left alone when the user set it by hand.
export async function rescore(tableId, ids = null) {
  const icp = await loadIcpForTable(tableId)
  const { rows } = await q(
    `SELECT l.*, c.name AS c_name, c.industry AS c_industry, c.employees AS c_employees, c.location AS c_location, c.description AS c_description
     FROM leads l LEFT JOIN companies c ON c.id = l.company_id WHERE l.table_id = $1 ${ids ? 'AND l.id = ANY($2)' : ''}`,
    ids ? [tableId, ids] : [tableId])
  for (const l of rows) {
    if (!icp) { await q(`UPDATE leads SET rule_score = NULL, rule_checks = NULL, status = CASE WHEN status_locked THEN status ELSE 'new' END WHERE id = $1`, [l.id]); continue }
    const company = l.company_id ? { name: l.c_name, industry: l.c_industry, employees: l.c_employees, location: l.c_location, description: l.c_description } : null
    const r = scoreLead(l, company, icp.rules)
    const status = l.ai_status === 'done' && l.ai_verdict ? l.ai_verdict : statusFor(r.score, icp, r)
    await q(`UPDATE leads SET rule_score = $2, rule_checks = $3, status = CASE WHEN status_locked THEN status ELSE $4 END, updated_at = now() WHERE id = $1`, [l.id, r.score, JSON.stringify(r.checks), status])
  }
  return rows.length
}

export const leadOut = (l) => ({
  id: l.id, tableId: l.table_id, companyId: l.company_id,
  firstName: l.first_name, lastName: l.last_name, title: l.title, email: l.email, phone: l.phone,
  linkedinUrl: l.linkedin_url, location: l.location, source: l.source, extra: l.extra,
  ruleScore: l.rule_score, ruleChecks: l.rule_checks || [],
  ai: l.ai_status ? { status: l.ai_status, score: l.ai_score, verdict: l.ai_verdict, reasons: l.ai_reasons?.reasons || [], missing: l.ai_reasons?.missing || [], error: l.ai_error, at: l.ai_at } : null,
  score: l.ai_status === 'done' ? l.ai_score : l.rule_score,
  status: l.status, statusLocked: l.status_locked, stage: l.stage, notes: l.notes,
  company: l.company_id ? { id: l.company_id, name: l.c_name, domain: l.c_domain, industry: l.c_industry, employees: l.c_employees, location: l.c_location } : null,
  createdAt: l.created_at, updatedAt: l.updated_at,
})

export const LEAD_SELECT = `SELECT l.*, c.name AS c_name, c.domain AS c_domain, c.industry AS c_industry, c.employees AS c_employees, c.location AS c_location
  FROM leads l LEFT JOIN companies c ON c.id = l.company_id`
