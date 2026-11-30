// Marketing copy for Leadsift
export const FAQ = [
  { q: 'Do you scrape LinkedIn?', a: 'No. LinkedIn’s terms don’t allow automated scraping, and accounts that do it get restricted. Leadsift works with data you’re allowed to use: your own LinkedIn connections export (Settings → Data privacy → Get a copy of your data → Connections), CSV exports from your CRM or a data provider, and profiles you add by hand. You can paste a profile URL with each lead so you can open it in one click.' },
  { q: 'What’s the difference between rule scoring and AI qualification?', a: 'Rule scoring is instant and free: it checks each lead’s title, seniority, industry, company size, location and exclusions against your ideal customer profile and gives a 0–100 score with a pass or fail per rule. AI qualification sends one lead at a time, with the company’s public homepage text, to DeepSeek, which returns a score, a verdict and its reasons. Use rules for the whole list and AI for the leads that need judgement.' },
  { q: 'Where does company information come from?', a: 'From your imports. Industry, headcount and location columns in a lead or company CSV fill your company database, and Leadsift reads the public homepage of any company with a website when you ask it to research the company or run AI qualification. Nothing is bought from a data broker behind your back.' },
  { q: 'Which CSV columns do I need?', a: 'Only a name. Leadsift recognises common headers such as First Name, Last Name, Position, Company, Email Address and URL (LinkedIn’s export) and lets you map anything else by hand. Columns you don’t map are kept on the lead as extra fields, and the AI can read them.' },
  { q: 'Does Leadsift send messages for me?', a: 'Not yet. It drafts the LinkedIn note or email, you copy it and send it from your own LinkedIn or inbox, then mark it as sent. That keeps your accounts safe and your messages personal. Sending through a connected mailbox is on the roadmap.' },
  { q: 'What happens to duplicate leads?', a: 'Within a table, a lead with the same LinkedIn URL or email as an existing one is skipped on import and counted in the import summary. Companies are matched by name, so two lists that mention the same company share one company record.' },
  { q: 'Can I export the qualified leads?', a: 'Yes. Export any table as CSV, either everything or only qualified, review or disqualified leads, with scores, AI reasons, stage and notes included.' },
]

export const PLANS = [
  { id: 'free', name: 'Free', price: 0, note: 'Try it on a real list', features: ['1,000 leads', '2 ideal customer profiles', 'Rule scoring', 'CSV import and export', 'Message templates'] },
  { id: 'pro', name: 'Pro', price: 2499, note: 'For founders and individual reps', popular: true, features: ['25,000 leads', 'Unlimited profiles and tables', 'AI qualification', 'AI company research', 'AI message drafts', 'Outreach pipeline'] },
  { id: 'team', name: 'Team', price: null, note: 'For sales teams', features: ['Everything in Pro', 'Shared tables and profiles', 'Team seats', 'Invoice billing'] },
] as const

const DRAFT = 'leadsift_icp_draft'
export const saveIcpDraft = (t: string) => { try { t ? sessionStorage.setItem(DRAFT, t) : sessionStorage.removeItem(DRAFT) } catch { /* storage unavailable */ } }
export const loadIcpDraft = () => { try { return sessionStorage.getItem(DRAFT) || '' } catch { return '' } }
