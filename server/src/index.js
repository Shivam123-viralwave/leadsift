import express from 'express'
import { readFile } from 'node:fs/promises'
import { pool, q, SCHEMA } from './lib/db.js'
import { auth } from './lib/auth.js'
import { aiEnabled, aiModel } from './lib/ai.js'
import { recover } from './lib/queue.js'
import { SENIORITY } from './lib/score.js'
import account from './routes/account.js'
import icps from './routes/icps.js'
import tables from './routes/tables.js'
import leads from './routes/leads.js'
import companies from './routes/companies.js'
import demo from './routes/demo.js'

for (const k of ['DATABASE_URL', 'JWT_SECRET']) {
  if (!process.env[k]) { console.error(`${k} is not set — copy server/.env.example to server/.env`); process.exit(1) }
}
const app = express()
app.set('trust proxy', 1)
// Big CSV routes parse their own bodies with a higher limit
app.use((req, res, next) => (/\/import(\/preview)?$/.test(req.path) ? next() : express.json({ limit: '200kb' })(req, res, next)))
app.get('/api/health', (_q, res) => res.json({ ok: true }))
app.get('/api/meta', (_q, res) => res.json({ ai: aiEnabled(), model: aiEnabled() ? aiModel() : null, seniority: SENIORITY.map(({ id, label }) => ({ id, label })) }))
app.get('/api/overview', auth, async (req, res, next) => {
  try {
    const { rows: [c] } = await q(`SELECT count(*)::int AS leads,
      count(*) FILTER (WHERE status = 'qualified')::int AS qualified, count(*) FILTER (WHERE status = 'review')::int AS review,
      count(*) FILTER (WHERE status = 'disqualified')::int AS disqualified,
      count(*) FILTER (WHERE stage = 'to_contact')::int AS to_contact, count(*) FILTER (WHERE stage = 'contacted')::int AS contacted,
      count(*) FILTER (WHERE stage = 'replied')::int AS replied, count(*) FILTER (WHERE stage = 'meeting')::int AS meeting
      FROM leads WHERE user_id = $1`, [req.userId])
    const { rows: [k] } = await q('SELECT (SELECT count(*) FROM companies WHERE user_id = $1)::int AS companies, (SELECT count(*) FROM icps WHERE user_id = $1)::int AS icps, (SELECT count(*) FROM lead_tables WHERE user_id = $1)::int AS tables', [req.userId])
    res.json({ ...c, ...k })
  } catch (e) { next(e) }
})
for (const r of [account, icps, tables, leads, companies, demo]) app.use('/api', r)
app.use('/api', (_q, res) => res.status(404).json({ error: 'Not found' }))
app.use((err, _q, res, _n) => {
  if (err.type === 'entity.too.large') return res.status(400).json({ error: 'That file is too big. Import up to 8 MB of CSV at a time.' })
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message })
  console.error(err); res.status(500).json({ error: 'Something went wrong on our side. Try again.' })
})
const port = Number(process.env.PORT) || 4400
const schemaSql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
;(SCHEMA ? pool.query(`CREATE SCHEMA IF NOT EXISTS ${SCHEMA}`) : Promise.resolve())
  .then(() => pool.query(schemaSql))
  .then(() => app.listen(port, () => { console.log(`Leadsift API on http://localhost:${port}`); recover() }))
  .catch((e) => { console.error('Database connection failed:', e.message); process.exit(1) })
