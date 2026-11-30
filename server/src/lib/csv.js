// CSV import: finds the header row (LinkedIn exports start with a few lines of notes),
// guesses which column is which, and turns rows into lead/company records.
import { parse } from 'csv-parse/sync'
import { int } from './http.js'
import { normaliseDomain } from './research.js'

export const LEAD_FIELDS = [
  ['first_name', 'First name', ['first name', 'firstname', 'given name', 'first']],
  ['last_name', 'Last name', ['last name', 'lastname', 'surname', 'family name', 'last']],
  ['full_name', 'Full name', ['full name', 'name', 'contact name', 'person name', 'contact']],
  ['title', 'Job title', ['position', 'title', 'job title', 'headline', 'role', 'designation', 'current title']],
  ['email', 'Email', ['email address', 'email', 'e-mail', 'work email', 'business email']],
  ['phone', 'Phone', ['phone', 'phone number', 'mobile', 'telephone']],
  ['linkedin_url', 'LinkedIn URL', ['url', 'linkedin url', 'linkedin', 'profile url', 'linkedin profile', 'person linkedin url']],
  ['location', 'Location', ['location', 'city', 'geography', 'region', 'country']],
  ['company', 'Company', ['company', 'company name', 'organization', 'organisation', 'account', 'account name', 'current company']],
  ['company_domain', 'Company website', ['website', 'domain', 'company website', 'company domain', 'company url']],
  ['company_industry', 'Industry', ['industry', 'company industry', 'sector', 'vertical']],
  ['company_employees', 'Employees', ['employees', 'company size', 'headcount', 'employee count', '# employees', 'number of employees', 'size']],
  ['company_location', 'Company location', ['company location', 'hq', 'headquarters', 'company city', 'company country']],
  ['company_linkedin', 'Company LinkedIn', ['company linkedin', 'company linkedin url', 'company url linkedin']],
]
export const COMPANY_FIELDS = [
  ['name', 'Company name', ['company', 'company name', 'name', 'organization', 'account', 'account name']],
  ['domain', 'Website', ['website', 'domain', 'url', 'company website', 'company domain']],
  ['industry', 'Industry', ['industry', 'sector', 'vertical']],
  ['employees', 'Employees', ['employees', 'company size', 'headcount', 'employee count', 'size', 'number of employees']],
  ['location', 'Location', ['location', 'hq', 'headquarters', 'city', 'country']],
  ['linkedin_url', 'LinkedIn URL', ['linkedin', 'linkedin url', 'company linkedin', 'company linkedin url']],
  ['description', 'Description', ['description', 'about', 'overview', 'summary', 'short description']],
]

const norm = (s) => String(s || '').toLowerCase().replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim()

export function readCsv(text, fields) {
  if (typeof text !== 'string' || !text.trim()) throw Object.assign(new Error('The file is empty'), { status: 400 })
  let rows
  try { rows = parse(text.replace(/^﻿/, ''), { relax_column_count: true, relax_quotes: true, skip_empty_lines: true, bom: true }) }
  catch (e) { throw Object.assign(new Error(`That file isn’t valid CSV (${e.message.split('\n')[0]})`), { status: 400 }) }
  // Header row = first of the first 15 rows where at least two cells look like known columns
  const known = new Set(fields.flatMap((f) => f[2]))
  let hi = rows.slice(0, 15).findIndex((r) => r.filter((c) => known.has(norm(c))).length >= 2)
  if (hi < 0) hi = 0
  const headers = rows[hi].map((h, i) => String(h).trim() || `Column ${i + 1}`)
  const data = rows.slice(hi + 1).filter((r) => r.some((c) => String(c).trim()))
  return { headers, data }
}

export function guessMapping(headers, fields) {
  const used = new Set(); const map = {}
  for (const [key, , syn] of fields) {
    const i = headers.findIndex((h, idx) => !used.has(idx) && syn.includes(norm(h)))
    if (i >= 0) { map[key] = i; used.add(i) }
  }
  return map
}

export function parseEmployees(v) {
  const s = String(v ?? '').replace(/,/g, '').trim()
  if (!s) return null
  const range = s.match(/(\d+)\s*[-–to]+\s*(\d+)/)
  if (range) return Math.round((Number(range[1]) + Number(range[2])) / 2)
  const plus = s.match(/(\d+)\s*\+/)
  if (plus) return Number(plus[1])
  const k = s.match(/^(\d+(?:\.\d+)?)\s*k$/i)
  if (k) return Math.round(Number(k[1]) * 1000)
  return int(s.match(/\d+/)?.[0])
}

export const cleanLinkedin = (v) => {
  const s = String(v || '').trim()
  if (!s) return null
  const m = s.match(/linkedin\.com\/(in|company|pub|sales\/lead|sales\/people)\/[^\s?#]+/i)
  return m ? `https://www.${m[0].replace(/\/+$/, '')}` : null
}
export const cleanEmail = (v) => { const s = String(v || '').trim().toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null }

export function rowToRecord(row, mapping, fields) {
  const rec = {}
  for (const [key] of fields) { const i = mapping[key]; rec[key] = i == null || i === '' ? '' : String(row[i] ?? '').trim() }
  const mapped = new Set(Object.values(mapping).filter((v) => v !== '' && v != null).map(Number))
  return { rec, mapped }
}

export function leadFromRow(row, mapping, headers) {
  const { rec, mapped } = rowToRecord(row, mapping, LEAD_FIELDS)
  let first = rec.first_name, last = rec.last_name
  if (!first && !last && rec.full_name) { const parts = rec.full_name.split(/\s+/); first = parts.shift() || ''; last = parts.join(' ') }
  const extra = {}
  headers.forEach((h, i) => { if (!mapped.has(i) && String(row[i] ?? '').trim()) extra[h.slice(0, 60)] = String(row[i]).trim().slice(0, 500) })
  return {
    first_name: first.slice(0, 80), last_name: last.slice(0, 120), title: rec.title.slice(0, 200),
    email: cleanEmail(rec.email), phone: rec.phone.slice(0, 40) || null, linkedin_url: cleanLinkedin(rec.linkedin_url), location: rec.location.slice(0, 160) || null,
    company: rec.company.slice(0, 160) ? {
      name: rec.company.slice(0, 160), domain: normaliseDomain(rec.company_domain) || (cleanEmail(rec.email) && !FREEMAIL.has(rec.email.split('@')[1].toLowerCase()) ? normaliseDomain(rec.email.split('@')[1]) : null),
      industry: rec.company_industry.slice(0, 120) || null, employees: parseEmployees(rec.company_employees), location: rec.company_location.slice(0, 160) || null, linkedin_url: cleanLinkedin(rec.company_linkedin),
    } : null,
    extra: Object.fromEntries(Object.entries(extra).slice(0, 30)),
  }
}

export function companyFromRow(row, mapping) {
  const { rec } = rowToRecord(row, mapping, COMPANY_FIELDS)
  if (!rec.name) return null
  return { name: rec.name.slice(0, 160), domain: normaliseDomain(rec.domain), industry: rec.industry.slice(0, 120) || null, employees: parseEmployees(rec.employees), location: rec.location.slice(0, 160) || null, linkedin_url: cleanLinkedin(rec.linkedin_url), description: rec.description.slice(0, 2000) || null }
}

// Personal mailbox domains never identify the employer
export const FREEMAIL = new Set(['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.in', 'hotmail.com', 'outlook.com', 'live.com', 'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com', 'rediffmail.com', 'gmx.com', 'zoho.com', 'yandex.com', 'mail.com'])

// Insert-or-fill a company by name; existing values win, blanks get filled
export async function upsertCompany(q, userId, c) {
  const { rows: [row] } = await q(
    `INSERT INTO companies (user_id, name, domain, industry, employees, location, linkedin_url, description)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (user_id, lower(name)) DO UPDATE SET
       domain = COALESCE(companies.domain, EXCLUDED.domain), industry = COALESCE(companies.industry, EXCLUDED.industry),
       employees = COALESCE(companies.employees, EXCLUDED.employees), location = COALESCE(companies.location, EXCLUDED.location),
       linkedin_url = COALESCE(companies.linkedin_url, EXCLUDED.linkedin_url), description = COALESCE(companies.description, EXCLUDED.description), updated_at = now()
     RETURNING id`,
    [userId, c.name, c.domain || null, c.industry || null, c.employees ?? null, c.location || null, c.linkedin_url || null, c.description || null])
  return row.id
}
