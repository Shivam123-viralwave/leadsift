import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Plus, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { api, type Icp, type LeadTable } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { useMeta } from '@/lib/meta'
import { num } from '@/lib/format'
import { Stat } from '@/components/app/bits'
import { NewTableDialog, TableCard } from './Tables'

type Overview = { leads: number; qualified: number; review: number; disqualified: number; to_contact: number; contacted: number; replied: number; meeting: number; companies: number; icps: number; tables: number }

export default function OverviewPage() {
  const { user } = useAuth()
  const meta = useMeta()
  const [o, setO] = useState<Overview | null>(null)
  const [tables, setTables] = useState<LeadTable[]>([])
  const [icps, setIcps] = useState<Icp[]>([])
  const [sent, setSent] = useState(0)
  const [newTable, setNewTable] = useState(false)
  useEffect(() => {
    api<Overview>('/overview').then(setO).catch((e) => toast.error(e.message))
    api<{ tables: LeadTable[] }>('/tables').then((r) => setTables(r.tables)).catch(() => {})
    api<{ icps: Icp[] }>('/icps').then((r) => setIcps(r.icps)).catch(() => {})
    api<{ leads: { lastMessageAt: string | null }[] }>('/pipeline').then((r) => setSent(r.leads.filter((l) => l.lastMessageAt).length)).catch(() => {})
  }, [])
  if (!o) return null
  const scored = o.qualified + o.review + o.disqualified
  const steps = [
    { done: o.icps > 0, title: 'Describe your ideal customer', text: 'Titles, seniority, industries, size and regions that fit.', to: '/app/icps/new', cta: 'Create profile' },
    { done: o.tables > 0, title: 'Create a lead table', text: 'One table per list, scored against a profile.', onClick: () => setNewTable(true), cta: 'New table' },
    { done: o.leads > 0, title: 'Import leads', text: 'Upload your LinkedIn connections export or any CSV.', to: tables[0] ? `/app/tables/${tables[0].id}` : '/app/tables', cta: 'Import' },
    { done: scored > 0, title: 'Review the qualified leads', text: 'Check the score breakdown and fix any verdicts by hand.', to: tables[0] ? `/app/tables/${tables[0].id}` : '/app/tables', cta: 'Open table' },
    { done: sent > 0, title: 'Send your first message', text: 'Draft a LinkedIn note or email from a lead’s details.', to: '/app/outreach', cta: 'Outreach' },
  ]
  const left = steps.filter((s) => !s.done).length
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-semibold sm:text-4xl">Hi {user?.name.split(' ')[0]}</h1>
      <p className="mt-1.5 text-muted-foreground">{o.leads ? `${num(o.qualified)} of your ${num(o.leads)} leads fit your ideal customer profiles.` : 'Let’s get your first list qualified.'}</p>

      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Leads" value={num(o.leads)} />
        <Stat label="Qualified" value={num(o.qualified)} tone="bg-ok-soft/60 border-ok/15" />
        <Stat label="Need review" value={num(o.review)} tone="bg-warn-soft/60 border-warn/15" />
        <Stat label="Replied or meeting" value={num(o.replied + o.meeting)} tone="bg-violet-soft/60 border-violet/15" />
      </div>

      {left > 0 && (
        <section className="mt-8 rounded-3xl bg-cream p-5 sm:p-6">
          <div className="flex items-baseline justify-between"><h2 className="text-xl font-semibold">Get set up</h2><span className="text-sm text-muted-foreground">{steps.length - left} of {steps.length} done</span></div>
          <ol className="mt-4 grid gap-2">
            {steps.map((s, i) => (
              <li key={s.title} className={cn('flex items-center gap-4 rounded-2xl bg-white p-4', s.done && 'opacity-60')}>
                <span className={cn('grid size-8 flex-none place-items-center rounded-full text-sm font-semibold', s.done ? 'bg-ok text-white' : 'bg-secondary')}>{s.done ? <Check className="size-4" /> : i + 1}</span>
                <span className="min-w-0 flex-1"><span className={cn('block font-medium', s.done && 'line-through')}>{s.title}</span><span className="block text-sm text-muted-foreground">{s.text}</span></span>
                {!s.done && (s.to ? <Link to={s.to} className="inline-flex h-8 flex-none items-center gap-1 rounded-lg bg-ink px-3 text-sm font-medium text-white hover:bg-ink/85">{s.cta} <ArrowRight className="size-3.5" /></Link> : <Button size="sm" onClick={s.onClick}>{s.cta}</Button>)}
              </li>
            ))}
          </ol>
        </section>
      )}

      {meta && !meta.ai && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl bg-violet-soft p-4 text-sm text-violet-deep">
          <Sparkles className="mt-0.5 size-4 flex-none" />
          <p>Rule scoring is working. AI qualification, company research verdicts and AI message drafts are off until an Anthropic API key is added to the server. <Link to="/app/settings#ai" className="font-medium underline">How to turn them on</Link></p>
        </div>
      )}

      <section className="mt-10">
        <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Recent tables</h2>{tables.length > 0 && <Button variant="outline" size="sm" onClick={() => setNewTable(true)}><Plus /> New table</Button>}</div>
        {tables.length ? <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{tables.slice(0, 6).map((t) => <TableCard key={t.id} t={t} />)}</div>
          : <p className="mt-3 text-sm text-muted-foreground">No tables yet.</p>}
      </section>

      <section className="mt-10 grid gap-3 sm:grid-cols-4">
        {[['To contact', o.to_contact], ['Contacted', o.contacted], ['Replied', o.replied], ['Meeting booked', o.meeting]].map(([l, n]) => (
          <Link key={l} to="/app/outreach" className="rounded-2xl border border-border p-4 hover:bg-cream/60"><p className="text-xs font-medium text-muted-foreground">{l}</p><p className="mt-1 font-heading text-2xl font-semibold tabular">{num(Number(n))}</p></Link>
        ))}
      </section>
      <NewTableDialog open={newTable} onOpenChange={setNewTable} icps={icps} />
    </div>
  )
}
