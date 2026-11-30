import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Plus, Target, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { api, type Icp, type Rules, type Seniority } from '@/lib/api'
import { useMeta } from '@/lib/meta'
import { ago } from '@/lib/format'
import { ChipInput, Empty, PageHeader } from '@/components/app/bits'
import { loadIcpDraft, saveIcpDraft } from '@/data/site'

const summary = (r: Rules) => [
  r.titles.keywords.length && `Titles: ${r.titles.keywords.slice(0, 3).join(', ')}${r.titles.keywords.length > 3 ? '…' : ''}`,
  r.industries.keywords.length && `Industries: ${r.industries.keywords.slice(0, 3).join(', ')}${r.industries.keywords.length > 3 ? '…' : ''}`,
  (r.size.min != null || r.size.max != null) && `${r.size.min ?? 0}–${r.size.max ?? '∞'} employees`,
  r.locations.keywords.length && r.locations.keywords.slice(0, 3).join(', '),
].filter(Boolean) as string[]

export default function Icps() {
  const [icps, setIcps] = useState<Icp[] | null>(null)
  useEffect(() => { api<{ icps: Icp[] }>('/icps').then((r) => setIcps(r.icps)).catch((e) => toast.error(e.message)) }, [])
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Ideal customers" sub="The criteria a lead must meet to count as qualified.">
        <Link to="/app/icps/new" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-ink px-3 text-sm font-medium text-white hover:bg-ink/85"><Plus className="size-4" /> New profile</Link>
      </PageHeader>
      <div className="mt-8">
        {icps == null ? <Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" />
          : !icps.length ? <Empty icon={<Target />} title="No profiles yet" action={<Link to="/app/icps/new" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-4 text-sm font-medium text-white"><Plus className="size-4" /> New profile</Link>}>Describe who you sell to: job titles, seniority, industries, company size and regions.</Empty>
          : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {icps.map((i) => (
                <Link key={i.id} to={`/app/icps/${i.id}`} className="group rounded-3xl border border-border bg-white p-5 hover:shadow-[0_12px_30px_-18px_rgba(0,0,0,.25)]">
                  <div className="flex items-start justify-between gap-2"><h3 className="text-lg font-semibold group-hover:underline">{i.name}</h3><span className="flex-none text-xs text-muted-foreground">{ago(i.updatedAt)}</span></div>
                  {i.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{i.description}</p>}
                  <div className="mt-4 flex flex-wrap gap-1.5">{summary(i.rules).map((s) => <span key={s} className="rounded-lg bg-secondary px-2 py-1 text-xs">{s}</span>)}</div>
                  <p className="mt-4 text-xs text-muted-foreground">Qualified at {i.qualifyAt}+ · used by {i.tables} table{i.tables === 1 ? '' : 's'}</p>
                </Link>
              ))}
            </div>
          )}
      </div>
    </div>
  )
}

const EMPTY: Rules = { titles: { keywords: [], weight: 3 }, seniority: { levels: [], weight: 2 }, industries: { keywords: [], weight: 2 }, size: { min: null, max: null, weight: 2 }, locations: { keywords: [], weight: 1 }, exclude: { keywords: [] }, requireEmail: false }

function Weight({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      Weight
      <input type="range" min={0} max={5} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={`${label} weight`} className="w-24 accent-ink" />
      <span className="w-4 font-semibold text-foreground tabular">{value}</span>
    </label>
  )
}

function Block({ title, hint, weight, children, tone }: { title: string; hint: string; weight?: React.ReactNode; children: React.ReactNode; tone: string }) {
  return (
    <section className={cn('rounded-3xl p-5 sm:p-6', tone)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="font-sans text-base font-semibold">{title}</h2><p className="text-sm text-muted-foreground">{hint}</p></div>
        {weight}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function IcpEdit() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const [params] = useSearchParams()
  const nav = useNavigate()
  const meta = useMeta()
  const [name, setName] = useState('')
  const [description, setDescription] = useState(() => (isNew && params.get('from') === 'draft' ? loadIcpDraft() : ''))
  const [rules, setRules] = useState<Rules>(EMPTY)
  const [qualifyAt, setQualifyAt] = useState(70)
  const [reviewAt, setReviewAt] = useState(40)
  const [tables, setTables] = useState(0)
  const [loading, setLoading] = useState(!isNew)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (isNew) return
    api<{ icp: Icp }>(`/icps/${id}`).then(({ icp }) => { setName(icp.name); setDescription(icp.description); setRules(icp.rules); setQualifyAt(icp.qualifyAt); setReviewAt(icp.reviewAt) })
      .catch((e) => { toast.error(e.message); nav('/app/icps') }).finally(() => setLoading(false))
    api<{ icps: Icp[] }>('/icps').then((r) => setTables(r.icps.find((x) => x.id === Number(id))?.tables || 0)).catch(() => {})
  }, [id, isNew, nav])

  const set = <K extends keyof Rules>(k: K, v: Partial<Rules[K]> | Rules[K]) => setRules((r) => ({ ...r, [k]: typeof v === 'object' && v && !Array.isArray(v) ? { ...(r[k] as object), ...v } : v }))
  const toggleLevel = (l: Seniority) => set('seniority', { levels: rules.seniority.levels.includes(l) ? rules.seniority.levels.filter((x) => x !== l) : [...rules.seniority.levels, l] })
  const active = [rules.titles.keywords.length, rules.seniority.levels.length, rules.industries.keywords.length, rules.size.min != null || rules.size.max != null, rules.locations.keywords.length].filter(Boolean).length

  const save = async () => {
    setBusy(true)
    try {
      const body = { name, description, rules, qualifyAt, reviewAt }
      if (isNew) { const r = await api<{ icp: Icp }>('/icps', { body }); saveIcpDraft(''); toast.success('Profile created'); nav(`/app/icps/${r.icp.id}`, { replace: true }) }
      else { const r = await api<{ rescoredTables: number }>(`/icps/${id}`, { method: 'PUT', body }); toast.success(r.rescoredTables ? `Saved. Rescored ${r.rescoredTables} table${r.rescoredTables === 1 ? '' : 's'}.` : 'Saved') }
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  const remove = async () => {
    try { await api(`/icps/${id}`, { method: 'DELETE' }); toast.success('Profile deleted'); nav('/app/icps') } catch (e) { toast.error((e as Error).message) }
  }
  if (loading) return <div className="py-20 text-center"><Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" /></div>

  return (
    <div className="mx-auto max-w-3xl pb-24">
      <Link to="/app/icps" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Ideal customers</Link>
      <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{isNew ? 'New ideal customer profile' : 'Edit profile'}</h1>
      {!isNew && tables > 0 && <p className="mt-2 text-sm text-muted-foreground">Used by {tables} table{tables === 1 ? '' : 's'}. Saving rescores them and clears their AI verdicts, which were judged on the old criteria.</p>}

      <form className="mt-8 space-y-4" onSubmit={(e) => { e.preventDefault(); save() }}>
        <section className="rounded-3xl border border-border p-5 sm:p-6">
          <label className="block text-sm font-semibold" htmlFor="icp-name">Name</label>
          <Input id="icp-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. SaaS sales leaders, India" className="mt-1.5 h-11" maxLength={100} required />
          <label className="mt-5 block text-sm font-semibold" htmlFor="icp-desc">Describe them in your own words</label>
          <p className="text-sm text-muted-foreground">{meta?.ai ? 'The AI reads this when it qualifies leads and writes messages.' : 'Used by AI qualification once it’s turned on. Rules below do the scoring today.'}</p>
          <Textarea id="icp-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="mt-2" maxLength={3000} placeholder="Heads of sales at B2B software companies with 50–500 people who run outbound and are hiring reps." />
        </section>

        <Block tone="bg-blue-soft/70" title="Job titles" hint="A lead passes if their title contains any of these words." weight={<Weight label="Job titles" value={rules.titles.weight} onChange={(n) => set('titles', { weight: n })} />}>
          <ChipInput value={rules.titles.keywords} onChange={(v) => set('titles', { keywords: v })} placeholder="sales, revenue, growth, business development" tone="bg-white" />
        </Block>

        <Block tone="bg-orange-soft/70" title="Seniority" hint="Read from the job title." weight={<Weight label="Seniority" value={rules.seniority.weight} onChange={(n) => set('seniority', { weight: n })} />}>
          <div className="flex flex-wrap gap-2">
            {(meta?.seniority || []).map((s) => {
              const on = rules.seniority.levels.includes(s.id)
              return <button key={s.id} type="button" aria-pressed={on} onClick={() => toggleLevel(s.id)} className={cn('rounded-xl border px-3 py-1.5 text-sm font-medium', on ? 'border-ink bg-ink text-white' : 'border-input bg-white hover:bg-secondary')}>{s.label}</button>
            })}
          </div>
        </Block>

        <Block tone="bg-lime-soft" title="Industries" hint="Matched against the company’s industry and description." weight={<Weight label="Industries" value={rules.industries.weight} onChange={(n) => set('industries', { weight: n })} />}>
          <ChipInput value={rules.industries.keywords} onChange={(v) => set('industries', { keywords: v })} placeholder="software, saas, fintech, it services" tone="bg-white" />
        </Block>

        <Block tone="bg-violet-soft/70" title="Company size" hint="Employees. Leave a side empty for no limit." weight={<Weight label="Company size" value={rules.size.weight} onChange={(n) => set('size', { weight: n })} />}>
          <div className="flex items-center gap-3">
            <Input type="number" min={0} value={rules.size.min ?? ''} onChange={(e) => set('size', { min: e.target.value === '' ? null : Number(e.target.value) })} placeholder="Min" className="h-10 w-32 bg-white" aria-label="Minimum employees" />
            <span className="text-muted-foreground">to</span>
            <Input type="number" min={0} value={rules.size.max ?? ''} onChange={(e) => set('size', { max: e.target.value === '' ? null : Number(e.target.value) })} placeholder="Max" className="h-10 w-32 bg-white" aria-label="Maximum employees" />
          </div>
        </Block>

        <Block tone="bg-cream" title="Locations" hint="Cities, states or countries. Matched against the lead’s and the company’s location." weight={<Weight label="Locations" value={rules.locations.weight} onChange={(n) => set('locations', { weight: n })} />}>
          <ChipInput value={rules.locations.keywords} onChange={(v) => set('locations', { keywords: v })} placeholder="India, Bengaluru, Singapore" tone="bg-white" />
        </Block>

        <Block tone="bg-bad-soft/60" title="Always disqualify" hint="If the title, company name or industry contains any of these, the lead scores 0.">
          <ChipInput value={rules.exclude.keywords} onChange={(v) => set('exclude', { keywords: v })} placeholder="student, intern, recruiter, freelance" tone="bg-white" />
          <label className="mt-4 flex items-center gap-3 text-sm"><Switch checked={rules.requireEmail} onCheckedChange={(v) => set('requireEmail', v)} /> Leads without an email can’t be fully qualified (they go to Review)</label>
        </Block>

        <section className="rounded-3xl border border-border p-5 sm:p-6">
          <h2 className="font-sans text-base font-semibold">Thresholds</h2>
          <p className="text-sm text-muted-foreground">The score is the share of weighted rules a lead passes. Unknown data counts as not passed.</p>
          <div className="mt-4 flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2">Qualified at <Input type="number" min={1} max={100} value={qualifyAt} onChange={(e) => setQualifyAt(Number(e.target.value))} className="h-9 w-20" /> or more</label>
            <label className="flex items-center gap-2">Review from <Input type="number" min={0} max={qualifyAt - 1} value={reviewAt} onChange={(e) => setReviewAt(Number(e.target.value))} className="h-9 w-20" /></label>
          </div>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full" aria-hidden><span className="bg-bad/70" style={{ width: `${reviewAt}%` }} /><span className="bg-warn/70" style={{ width: `${Math.max(0, qualifyAt - reviewAt)}%` }} /><span className="flex-1 bg-ok/70" /></div>
          <div className="mt-1.5 flex justify-between text-xs text-muted-foreground"><span>Disqualified</span><span>Review</span><span>Qualified</span></div>
        </section>

        <div className="sticky bottom-0 -mx-4 flex items-center gap-3 border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:mx-0 sm:px-0">
          {!isNew && <Button type="button" variant="destructive" onClick={remove}><Trash2 /> Delete</Button>}
          <p className="ml-auto text-sm text-muted-foreground max-sm:hidden">{active ? `${active} rule${active === 1 ? '' : 's'} active` : 'Add at least one rule to score leads'}</p>
          <Button type="submit" disabled={busy || !name.trim()} className="h-10 px-5">{busy && <Loader2 className="animate-spin" />}{isNew ? 'Create profile' : 'Save changes'}</Button>
        </div>
      </form>
    </div>
  )
}
