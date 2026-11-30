// Rule-based qualification: scores a lead 0–100 against an ICP's criteria.
// Deterministic and free, so it runs on every import. AI qualification (ai.js) can refine it.
import { list, int } from './http.js'

export const SENIORITY = [
  { id: 'owner', label: 'Founder / Owner', re: /\b(founder|co-?founder|owner|proprietor)\b/ },
  { id: 'c_level', label: 'C-level', re: /\b(ceo|cto|cfo|coo|cmo|cro|cio|ciso|cpo|chief|president|managing director)\b/ },
  { id: 'vp', label: 'VP', re: /\b(vp|svp|evp|avp|vice[- ]president)\b/ },
  { id: 'director', label: 'Director / Head', re: /\b(director|head of|head)\b/ },
  { id: 'manager', label: 'Manager / Lead', re: /\b(manager|mgr|lead|team lead)\b/ },
  { id: 'senior', label: 'Senior IC', re: /\b(senior|sr\.?|staff|principal)\b/ },
  { id: 'individual', label: 'Individual contributor', re: /.*/ },
]
export const seniorityOf = (title) => {
  const t = (title || '').toLowerCase()
  if (!t.trim()) return null
  return SENIORITY.find((s) => s.re.test(t)).id
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const hit = (text, keywords) => {
  const t = (text || '').toLowerCase()
  return keywords.find((k) => new RegExp(`(^|[^a-z0-9])${esc(k.toLowerCase())}([^a-z0-9]|$)`).test(t)) || null
}

// Normalise whatever the client sends into a rules object we trust
export function cleanRules(r = {}) {
  const w = (v, d) => { const n = int(v); return n == null ? d : Math.max(0, Math.min(10, n)) }
  const levels = list(r.seniority?.levels).filter((l) => SENIORITY.some((s) => s.id === l))
  return {
    titles: { keywords: list(r.titles?.keywords), weight: w(r.titles?.weight, 3) },
    seniority: { levels, weight: w(r.seniority?.weight, 2) },
    industries: { keywords: list(r.industries?.keywords), weight: w(r.industries?.weight, 2) },
    size: { min: int(r.size?.min), max: int(r.size?.max), weight: w(r.size?.weight, 2) },
    locations: { keywords: list(r.locations?.keywords), weight: w(r.locations?.weight, 1) },
    exclude: { keywords: list(r.exclude?.keywords) },
    requireEmail: !!r.requireEmail,
  }
}

// lead: { title, email, location }, company: { name, industry, employees, location, description } | null
export function scoreLead(lead, company, rules) {
  const checks = []
  const add = (key, label, weight, result, detail) => checks.push({ key, label, weight, result, detail })
  const c = company || {}

  const excluded = rules.exclude.keywords.length ? (hit(lead.title, rules.exclude.keywords) || hit(c.name, rules.exclude.keywords) || hit(c.industry, rules.exclude.keywords)) : null
  if (excluded) add('exclude', 'Exclusions', 0, 'fail', `Matches excluded keyword “${excluded}”`)

  if (rules.titles.keywords.length && rules.titles.weight) {
    if (!lead.title) add('titles', 'Job title', rules.titles.weight, 'unknown', 'No job title')
    else { const m = hit(lead.title, rules.titles.keywords); add('titles', 'Job title', rules.titles.weight, m ? 'pass' : 'fail', m ? `Title contains “${m}”` : `“${lead.title}” has none of the target keywords`) }
  }
  if (rules.seniority.levels.length && rules.seniority.weight) {
    const s = seniorityOf(lead.title)
    const label = SENIORITY.find((x) => x.id === s)?.label
    if (!s) add('seniority', 'Seniority', rules.seniority.weight, 'unknown', 'No job title to judge seniority')
    else add('seniority', 'Seniority', rules.seniority.weight, rules.seniority.levels.includes(s) ? 'pass' : 'fail', `Reads as ${label}`)
  }
  if (rules.industries.keywords.length && rules.industries.weight) {
    const text = [c.industry, c.description].filter(Boolean).join(' ')
    if (!text) add('industries', 'Industry', rules.industries.weight, 'unknown', company ? 'Company has no industry yet' : 'No company linked')
    else { const m = hit(text, rules.industries.keywords); add('industries', 'Industry', rules.industries.weight, m ? 'pass' : 'fail', m ? `Industry matches “${m}”` : `${c.industry || 'Industry'} is outside the target list`) }
  }
  if ((rules.size.min != null || rules.size.max != null) && rules.size.weight) {
    const n = c.employees
    const range = `${rules.size.min ?? 0}–${rules.size.max ?? '∞'}`
    if (n == null) add('size', 'Company size', rules.size.weight, 'unknown', 'Headcount unknown')
    else { const ok = (rules.size.min == null || n >= rules.size.min) && (rules.size.max == null || n <= rules.size.max); add('size', 'Company size', rules.size.weight, ok ? 'pass' : 'fail', `${n.toLocaleString('en-US')} employees (target ${range})`) }
  }
  if (rules.locations.keywords.length && rules.locations.weight) {
    const text = [lead.location, c.location].filter(Boolean).join(' · ')
    if (!text) add('locations', 'Location', rules.locations.weight, 'unknown', 'No location')
    else { const m = hit(text, rules.locations.keywords); add('locations', 'Location', rules.locations.weight, m ? 'pass' : 'fail', m ? `Based in ${m}` : `${text} is outside the target regions`) }
  }
  if (rules.requireEmail) add('email', 'Email', 0, lead.email ? 'pass' : 'fail', lead.email ? 'Has an email address' : 'No email address')

  const total = checks.reduce((s, x) => s + x.weight, 0)
  const got = checks.filter((x) => x.result === 'pass').reduce((s, x) => s + x.weight, 0)
  let score = total ? Math.round((got / total) * 100) : null
  if (excluded) score = 0
  return { score, checks, excluded: !!excluded, missingEmail: rules.requireEmail && !lead.email }
}

export function statusFor(score, icp, { excluded = false, missingEmail = false } = {}) {
  if (score == null) return 'new'
  if (excluded) return 'disqualified'
  let s = score >= icp.qualify_at ? 'qualified' : score >= icp.review_at ? 'review' : 'disqualified'
  if (s === 'qualified' && missingEmail) s = 'review'
  return s
}
