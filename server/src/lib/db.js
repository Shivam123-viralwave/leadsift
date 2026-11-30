import pg from 'pg'

// DB_SCHEMA lets Leadsift live in its own schema inside a shared Postgres database
// (on Render's free plan only one database is allowed per workspace).
export const SCHEMA = process.env.DB_SCHEMA && /^[a-z_][a-z0-9_]*$/.test(process.env.DB_SCHEMA) ? process.env.DB_SCHEMA : null
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5, ...(SCHEMA && { options: `-c search_path=${SCHEMA}` }) })
export const q = (text, params) => pool.query(text, params)
