# Leadsift

Lead qualification and outreach: import leads from LinkedIn exports and your company database,
score each one against your ideal customer profile (ICP), let AI research and judge the fit,
then draft the first message and track it through a pipeline.

UI structure modelled on clay.com; brand, copy and visuals are original.

## Run locally
Postgres must be running (this machine uses the shared cluster on port 5433):

    /usr/lib/postgresql/18/bin/pg_ctl -D ~/modelshot-studio/.pgdata -o "-p 5433 -k $HOME/modelshot-studio/.pgdata -c listen_addresses=localhost" -l ~/modelshot-studio/.pgdata/log start
    cd server && npm install && npm run dev      # API on http://localhost:4400 (schema applies itself)
    cd client && npm install && npx vite --port 5240   # app on http://localhost:5240

Copy `server/.env.example` to `server/.env` on a new machine and set `DATABASE_URL` and `JWT_SECRET`.

## Features
- **Lead tables** – one list per table, each scored against one ICP. Filter, search, sort, bulk actions, CSV export.
- **CSV import** – finds the header row (LinkedIn's Connections.csv has notes above it), auto-maps columns, lets you remap, keeps unmapped columns as extra fields, skips duplicates by LinkedIn URL / email, up to 5,000 rows.
- **Company database** – companies are created from imports (matched by name), fillable from a company CSV; the employer domain is taken from work emails (free-mail domains ignored).
- **ICPs** – title keywords, seniority (read from title), industries, company size, locations, exclusions, require-email, weights and thresholds. Saving rescores every table that uses it.
- **Rule scoring** – deterministic 0–100 with a pass / fail / unknown per rule. Runs on import and on any change.
- **Website research** – reads a company's public homepage (http/https only, private and local addresses refused, 10 s timeout, 1.5 MB cap).
- **AI qualification** (Claude, `claude-opus-5-5`, structured JSON output) – score, verdict, reasons, missing facts; background queue (3 at a time) that resumes after a restart.
- **Outreach** – AI drafts (LinkedIn note ≤ 300 chars, or email), templates with `{{first_name}}`, `{{company}}` etc., copy & mark sent, message history, pipeline board (to contact → contacted → replied → meeting / not interested).

## Not connected (shown disabled in the app)
- AI features need `ANTHROPIC_API_KEY` in `server/.env`. Without it, rule scoring, templates, import/export and research still work.
- Sending email from a mailbox, CRM sync, paid enrichment providers.
- Billing (pricing page says so; plans are not enforced).

## LinkedIn
Leadsift does **not** scrape LinkedIn (against LinkedIn's terms and risky for the user's account).
Use the official export: LinkedIn → Settings & Privacy → Data privacy → Get a copy of your data → Connections.
Profiles can also be added by hand with their URL.

## Local test account
`demo@leadsift.test` / `demo-pass-2026` (created during development; contains a 6-lead test table).
