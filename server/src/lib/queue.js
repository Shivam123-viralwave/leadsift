// In-process queue for AI qualification. Leads are marked ai_status='queued' in the
// database, so a restart picks up where it left off (see recover()).
import { q } from './db.js'
import { aiEnabled, qualifyLead } from './ai.js'
import { readSite } from './research.js'
import { icpRow, log } from './leads.js'

const CONCURRENCY = 3
let running = 0
const waiting = []

export function enqueue(ids) {
  for (const id of ids) if (!waiting.includes(id)) waiting.push(id)
  pump()
}

function pump() {
  while (running < CONCURRENCY && waiting.length) {
    const id = waiting.shift()
    running++
    work(id).catch((e) => console.error('AI job', id, e)).finally(() => { running--; pump() })
  }
}

export async function researchCompany(companyId) {
  const { rows: [c] } = await q('SELECT * FROM companies WHERE id = $1', [companyId])
  if (!c?.domain) throw new Error('Add the company’s website domain first')
  try {
    const site = await readSite(c.domain)
    await q(`UPDATE companies SET site_title = $2, site_text = $3, site_status = 'ok', researched_at = now(), updated_at = now() WHERE id = $1`, [c.id, site.title, site.text])
  } catch (e) {
    await q('UPDATE companies SET site_status = $2, researched_at = now(), updated_at = now() WHERE id = $1', [c.id, e.message.slice(0, 200)])
    throw e
  }
}

async function work(id) {
  const { rows: [lead] } = await q(`UPDATE leads SET ai_status = 'running' WHERE id = $1 AND ai_status = 'queued' RETURNING *`, [id])
  if (!lead) return
  try {
    if (!aiEnabled()) throw new Error('AI is not set up on this server')
    const { rows: [icp] } = await q('SELECT i.* FROM lead_tables t JOIN icps i ON i.id = t.icp_id WHERE t.id = $1', [lead.table_id])
    if (!icp) throw new Error('Pick an ICP for this table first')
    const { rows: [user] } = await q('SELECT * FROM users WHERE id = $1', [lead.user_id])
    let company = null
    if (lead.company_id) {
      ({ rows: [company] } = await q('SELECT * FROM companies WHERE id = $1', [lead.company_id]))
      // Read the homepage once per company so the verdict has real context
      if (company?.domain && !company.researched_at) {
        await researchCompany(company.id).catch(() => {})
        ;({ rows: [company] } = await q('SELECT * FROM companies WHERE id = $1', [lead.company_id]))
      }
    }
    const out = await qualifyLead({ lead, company, icp: icpRow(icp), user })
    await q(`UPDATE leads SET ai_status = 'done', ai_score = $2, ai_verdict = $3, ai_reasons = $4, ai_error = NULL, ai_at = now(),
             status = CASE WHEN status_locked THEN status ELSE $3 END, updated_at = now() WHERE id = $1`,
      [id, out.score, out.verdict, JSON.stringify({ reasons: out.reasons, missing: out.missing })])
    await log(lead.user_id, id, 'ai_qualified', `${out.verdict} · ${out.score}`)
  } catch (e) {
    const msg = e?.status === 401 ? 'The Anthropic API key was rejected' : e?.status === 429 ? 'AI rate limit reached. Try again in a minute.' : String(e.message || e).slice(0, 300)
    await q(`UPDATE leads SET ai_status = 'error', ai_error = $2, updated_at = now() WHERE id = $1`, [id, msg])
  }
}

export async function recover() {
  const { rows } = await q(`UPDATE leads SET ai_status = 'queued' WHERE ai_status IN ('queued','running') RETURNING id`)
  if (rows.length) { console.log(`Resuming ${rows.length} AI qualification job(s)`); enqueue(rows.map((r) => r.id)) }
}
