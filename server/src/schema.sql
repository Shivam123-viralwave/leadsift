-- Leadsift schema. Applied on every server start; every statement is idempotent.
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  -- What the user sells; used to write outreach and to judge fit
  offer TEXT NOT NULL DEFAULT '',
  signature TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ideal customer profiles: the criteria a lead is qualified against
CREATE TABLE IF NOT EXISTS icps (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  rules JSONB NOT NULL DEFAULT '{}',
  qualify_at INT NOT NULL DEFAULT 70,
  review_at INT NOT NULL DEFAULT 40,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS companies (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  domain TEXT,
  linkedin_url TEXT,
  industry TEXT,
  employees INT,
  location TEXT,
  description TEXT,
  site_title TEXT,
  site_text TEXT,
  site_status TEXT,           -- null | ok | error message
  researched_at TIMESTAMPTZ,
  ai_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS companies_key ON companies (user_id, lower(name));

-- A table is a list of leads qualified against one ICP
CREATE TABLE IF NOT EXISTS lead_tables (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  icp_id INT REFERENCES icps(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leads (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  table_id INT NOT NULL REFERENCES lead_tables(id) ON DELETE CASCADE,
  company_id INT REFERENCES companies(id) ON DELETE SET NULL,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  email TEXT,
  phone TEXT,
  linkedin_url TEXT,
  location TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  extra JSONB NOT NULL DEFAULT '{}',
  rule_score INT,
  rule_checks JSONB,
  ai_status TEXT,             -- null | queued | running | done | error
  ai_score INT,
  ai_verdict TEXT,
  ai_reasons JSONB,
  ai_error TEXT,
  ai_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'new',     -- new | qualified | review | disqualified
  status_locked BOOLEAN NOT NULL DEFAULT false,
  stage TEXT NOT NULL DEFAULT 'none',     -- none | to_contact | contacted | replied | meeting | lost
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS leads_table ON leads (table_id);
CREATE INDEX IF NOT EXISTS leads_user_stage ON leads (user_id, stage);
CREATE UNIQUE INDEX IF NOT EXISTS leads_linkedin ON leads (table_id, lower(linkedin_url)) WHERE linkedin_url IS NOT NULL AND linkedin_url <> '';

CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lead_id INT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,      -- linkedin | email
  subject TEXT,
  body TEXT NOT NULL,
  by_ai BOOLEAN NOT NULL DEFAULT false,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS templates (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  channel TEXT NOT NULL,
  subject TEXT,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS activity (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lead_id INT REFERENCES leads(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS activity_lead ON activity (lead_id);

-- "Request a demo" leads from the marketing site
CREATE TABLE IF NOT EXISTS demo_requests (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  page TEXT,
  ip TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
