// Illustrations for the marketing site. They are drawings of the product, built from
// fictional example rows, not live data.
import { Check, CircleHelp, Globe, IdCard, Mail, Sparkles, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const EXAMPLE_ROWS = [
  { name: 'Priya Natarajan', title: 'VP Sales', company: 'Ledgerline', industry: 'Fintech software', size: 140, loc: 'Bengaluru', score: 92, status: 'qualified' },
  { name: 'Marcus Feld', title: 'Head of Revenue Ops', company: 'Shipyard Labs', industry: 'Logistics SaaS', size: 85, loc: 'Berlin', score: 88, status: 'qualified' },
  { name: 'Aiko Tanaka', title: 'Account Executive', company: 'Brightdesk', industry: 'HR software', size: 320, loc: 'Singapore', score: 61, status: 'review' },
  { name: 'Rahul Verma', title: 'Founder', company: 'Chai & Co', industry: 'Restaurants', size: 12, loc: 'Pune', score: 18, status: 'disqualified' },
  { name: 'Elena Ruiz', title: 'Director of Sales', company: 'Quanta Health', industry: 'Healthtech software', size: 210, loc: 'Madrid', score: 84, status: 'qualified' },
  { name: 'Tom Okafor', title: 'Sales Manager', company: 'Northbeam', industry: 'Marketing software', size: 48, loc: 'Lagos', score: 74, status: 'qualified' },
  { name: 'Sara Lind', title: 'Student', company: '—', industry: '—', size: null, loc: 'Stockholm', score: 4, status: 'disqualified' },
] as const

const STATUS_CLS = { qualified: 'bg-ok-soft text-ok', review: 'bg-warn-soft text-warn', disqualified: 'bg-bad-soft text-bad' } as const
const STATUS_LABEL = { qualified: 'Qualified', review: 'Review', disqualified: 'Disqualified' } as const

export function StatusPill({ s, className }: { s: keyof typeof STATUS_CLS; className?: string }) {
  return <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold', STATUS_CLS[s], className)}>{STATUS_LABEL[s]}</span>
}

export function ScoreDot({ n }: { n: number }) {
  const c = n >= 70 ? 'var(--ok)' : n >= 40 ? 'var(--warn)' : 'var(--bad)'
  return (
    <span className="inline-flex items-center gap-1.5 tabular">
      <svg viewBox="0 0 20 20" className="size-4 -rotate-90" aria-hidden><circle cx="10" cy="10" r="8" fill="none" stroke="var(--border)" strokeWidth="3" /><circle cx="10" cy="10" r="8" fill="none" stroke={c} strokeWidth="3" strokeDasharray={`${(n / 100) * 50.3} 50.3`} strokeLinecap="round" /></svg>
      <span className="font-semibold">{n}</span>
    </span>
  )
}

// The big table card under the use-case tabs
export function TableMock({ focus }: { focus: string }) {
  const cols = ['Name', 'Job title', 'Company', 'Industry', 'Employees', 'Score', 'Status']
  const hl: Record<string, number[]> = { import: [0, 1, 2], criteria: [1, 3, 4], score: [5, 6], research: [2, 3], outreach: [0, 6] }
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#CFE0FF] to-[#EAF1FF] p-3 sm:p-6">
      <div className="overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_24px_60px_-30px_rgba(27,42,107,.45)]">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <span className="text-sm font-semibold">Q4 outbound · SaaS sales leaders</span>
          <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">7 leads</span>
          <span className="ml-auto hidden items-center gap-1.5 rounded-lg bg-ink px-2.5 py-1 text-[11px] font-medium text-white sm:inline-flex"><Sparkles className="size-3" /> Qualify with AI</span>
        </div>
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-border bg-cream/60 text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="w-10 px-3 py-2.5 font-medium">#</th>
                {cols.map((c, i) => <th key={c} className={cn('px-3 py-2.5 font-medium transition-colors', hl[focus]?.includes(i) && 'bg-blue-soft text-blue-deep')}>{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {EXAMPLE_ROWS.map((r, ri) => (
                <tr key={r.name} className="border-b border-border/70 last:border-0">
                  <td className="px-3 py-2.5 text-muted-foreground tabular">{ri + 1}</td>
                  {[r.name, r.title, r.company, r.industry, r.size ?? '—'].map((v, i) => (
                    <td key={i} className={cn('whitespace-nowrap px-3 py-2.5 transition-colors', i === 0 && 'font-medium', hl[focus]?.includes(i) && 'bg-blue-soft/50')}>{v}</td>
                  ))}
                  <td className={cn('px-3 py-2.5', hl[focus]?.includes(5) && 'bg-blue-soft/50')}><ScoreDot n={r.score} /></td>
                  <td className={cn('px-3 py-2.5', hl[focus]?.includes(6) && 'bg-blue-soft/50')}><StatusPill s={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <FocusCard focus={focus} />
    </div>
  )
}

function FocusCard({ focus }: { focus: string }) {
  const base = 'pointer-events-none absolute hidden w-72 rounded-2xl border border-border bg-white p-4 text-[13px] shadow-[0_20px_50px_-20px_rgba(0,0,0,.35)] animate-pop md:block'
  if (focus === 'criteria') return (
    <div key={focus} className={cn(base, 'right-10 top-20')}>
      <p className="font-semibold">Ideal customer profile</p>
      {[['Title has', 'sales, revenue'], ['Seniority', 'Manager → VP'], ['Industry', 'software, SaaS'], ['Employees', '20 – 500'], ['Exclude', 'student, intern']].map(([k, v]) => (
        <div key={k} className="mt-2 flex justify-between gap-3 border-t border-border pt-2"><span className="text-muted-foreground">{k}</span><span className="font-medium">{v}</span></div>
      ))}
    </div>
  )
  if (focus === 'score') return (
    <div key={focus} className={cn(base, 'right-10 top-24')}>
      <div className="flex items-center justify-between"><p className="font-semibold">Priya Natarajan</p><ScoreDot n={92} /></div>
      {[['Job title', 'contains “sales”', 'pass'], ['Seniority', 'VP', 'pass'], ['Industry', 'Fintech software', 'pass'], ['Employees', '140 (20–500)', 'pass'], ['Location', 'not in target list', 'fail']].map(([k, v, r]) => (
        <div key={k} className="mt-2 flex items-center gap-2 border-t border-border pt-2">
          {r === 'pass' ? <Check className="size-3.5 text-ok" /> : <X className="size-3.5 text-bad" />}<span className="w-20 text-muted-foreground">{k}</span><span>{v}</span>
        </div>
      ))}
    </div>
  )
  if (focus === 'research') return (
    <div key={focus} className={cn(base, 'right-10 top-20')}>
      <p className="flex items-center gap-1.5 font-semibold"><Globe className="size-3.5" /> ledgerline.example</p>
      <p className="mt-2 rounded-lg bg-cream p-2 text-[12px] text-muted-foreground">“Accounts-payable automation for mid-size finance teams…”</p>
      <p className="mt-3 flex items-center gap-1.5 font-semibold"><Sparkles className="size-3.5 text-violet" /> Why it fits</p>
      <ul className="mt-1 list-disc space-y-1 pl-4 text-[12px]"><li>Sells B2B software to finance teams</li><li>VP Sales owns the outbound budget</li></ul>
    </div>
  )
  if (focus === 'outreach') return (
    <div key={focus} className={cn(base, 'right-10 top-20')}>
      <p className="flex items-center gap-1.5 font-semibold"><IdCard className="size-3.5" /> Connection note</p>
      <p className="mt-2 rounded-lg bg-cream p-2.5 text-[12px] leading-relaxed">Hi Priya, saw Ledgerline is growing its finance-team pipeline. We help SaaS sales teams sort lead lists before outbound. Open to connecting?</p>
      <p className="mt-2 text-right text-[11px] text-muted-foreground">162 / 300</p>
    </div>
  )
  return (
    <div key={focus} className={cn(base, 'right-10 top-20')}>
      <p className="flex items-center gap-1.5 font-semibold"><IdCard className="size-3.5" /> Connections.csv</p>
      {[['First Name', 'First name'], ['Position', 'Job title'], ['Company', 'Company'], ['URL', 'LinkedIn URL'], ['Email Address', 'Email']].map(([a, b]) => (
        <div key={a} className="mt-2 flex items-center justify-between border-t border-border pt-2"><span className="text-muted-foreground">{a}</span><span className="font-medium">→ {b}</span></div>
      ))}
    </div>
  )
}

// Visuals for the four colour sections
export function ImportVisual() {
  return (
    <div className="w-full max-w-md space-y-3">
      {[{ icon: IdCard, t: 'Connections.csv', d: '1,284 rows · LinkedIn export', tag: 'Detected' }, { icon: Mail, t: 'hubspot-contacts.csv', d: '3,410 rows · CRM export', tag: 'Mapped' }, { icon: Globe, t: 'target-accounts.csv', d: '612 companies', tag: 'Company database' }].map((f, i) => (
        <div key={f.t} className="flex items-center gap-3 rounded-2xl border border-white bg-white/90 p-4 shadow-[0_12px_30px_-18px_rgba(27,42,107,.5)]" style={{ marginLeft: `${i * 22}px` }}>
          <span className="grid size-10 place-items-center rounded-xl bg-blue-soft text-blue"><f.icon className="size-5" /></span>
          <span className="min-w-0"><span className="block truncate text-sm font-semibold">{f.t}</span><span className="block text-xs text-muted-foreground">{f.d}</span></span>
          <span className="ml-auto rounded-full bg-blue-soft px-2.5 py-1 text-[11px] font-semibold text-blue-deep">{f.tag}</span>
        </div>
      ))}
    </div>
  )
}

export function QualifyVisual() {
  return (
    <div className="w-full max-w-md rounded-3xl border border-white bg-white/90 p-5 shadow-[0_20px_50px_-24px_rgba(107,40,16,.45)]">
      <div className="flex items-center justify-between"><p className="text-sm font-semibold">Marcus Feld · Head of Revenue Ops</p><ScoreDot n={88} /></div>
      <div className="mt-4 space-y-2">
        {[['Job title', 'contains “revenue”', 'pass'], ['Seniority', 'Director / Head', 'pass'], ['Industry', 'Logistics SaaS', 'pass'], ['Employees', '85 · target 20–500', 'pass'], ['Email', 'missing', 'unknown']].map(([k, v, r]) => (
          <div key={k} className="flex items-center gap-3 rounded-xl bg-orange-soft/70 px-3 py-2 text-[13px]">
            {r === 'pass' ? <Check className="size-4 text-ok" /> : <CircleHelp className="size-4 text-warn" />}
            <span className="w-24 font-medium">{k}</span><span className="text-muted-foreground">{v}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-2">{(['qualified', 'review', 'disqualified'] as const).map((s, i) => <span key={s} className={cn('flex-1 rounded-xl px-3 py-2 text-center text-xs font-semibold', STATUS_CLS[s])}>{STATUS_LABEL[s]} · {[412, 186, 686][i]}</span>)}</div>
    </div>
  )
}

export function ResearchVisual() {
  return (
    <div className="w-full max-w-md rounded-3xl border border-white bg-white/90 p-5 shadow-[0_20px_50px_-24px_rgba(62,74,12,.45)]">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-lime-soft font-heading text-lg font-semibold text-lime-deep">S</span>
        <span><span className="block text-sm font-semibold">Shipyard Labs</span><span className="block text-xs text-muted-foreground">shipyard.example · Logistics SaaS · 85 people</span></span>
      </div>
      <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">From their homepage</p>
      <p className="mt-1 rounded-xl bg-cream p-3 text-[13px] leading-relaxed">“Route planning and live tracking for regional freight carriers. Trusted by fleets across the EU.”</p>
      <p className="mt-4 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"><Sparkles className="size-3.5 text-violet" /> AI verdict · Qualified 88</p>
      <ul className="mt-2 space-y-1.5 text-[13px]">
        <li className="flex gap-2"><Check className="mt-0.5 size-4 flex-none text-ok" /> B2B software company inside the target size</li>
        <li className="flex gap-2"><Check className="mt-0.5 size-4 flex-none text-ok" /> Revenue Ops lead decides on sales tooling</li>
        <li className="flex gap-2"><CircleHelp className="mt-0.5 size-4 flex-none text-warn" /> No work email yet</li>
      </ul>
    </div>
  )
}

export function OutreachVisual() {
  const cols = [['To contact', 14], ['Contacted', 9], ['Replied', 4], ['Meeting', 2]] as const
  return (
    <div className="w-full max-w-md space-y-3">
      <div className="rounded-3xl border border-white bg-white/90 p-5 shadow-[0_20px_50px_-24px_rgba(52,32,110,.45)]">
        <p className="flex items-center gap-1.5 text-sm font-semibold"><Mail className="size-4" /> Quick question about Brightdesk’s outbound</p>
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">Hi Aiko — Brightdesk sells HR software to 300-person teams, so your reps probably work long lead lists. We help teams cut those lists to the accounts that fit before anyone writes a message…</p>
        <div className="mt-3 flex gap-2"><span className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white">Copy & mark sent</span><span className="rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium">Rewrite</span></div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {cols.map(([l, n]) => <div key={l} className="rounded-2xl border border-white bg-white/90 p-3 text-center"><p className="font-heading text-2xl font-semibold tabular">{n}</p><p className="text-[11px] text-muted-foreground">{l}</p></div>)}
      </div>
    </div>
  )
}
