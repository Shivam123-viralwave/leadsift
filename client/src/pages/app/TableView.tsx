import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Download, IdCard, Loader2, MoreHorizontal, Plus, RefreshCw, Search, Sparkles, Table2, Trash2, Upload, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { api, download, type Icp, type Lead, type LeadTable, type Status } from '@/lib/api'
import { useMeta } from '@/lib/meta'
import { fullName, num, STAGES, STATUS, stageLabel } from '@/lib/format'
import { Empty, NativeSelect, Score, StatusBadge } from '@/components/app/bits'
import { ImportDialog } from '@/components/app/ImportDialog'
import { LeadDrawer } from '@/components/app/LeadDrawer'

const FILTERS: { id: '' | Status; label: string; key: keyof LeadTable['counts'] }[] = [
  { id: '', label: 'All', key: 'total' }, { id: 'qualified', label: 'Qualified', key: 'qualified' }, { id: 'review', label: 'Review', key: 'review' }, { id: 'disqualified', label: 'Disqualified', key: 'disqualified' }, { id: 'new', label: 'Not scored', key: 'unscored' },
]

export default function TableView() {
  const { id } = useParams()
  const nav = useNavigate()
  const meta = useMeta()
  const [table, setTable] = useState<LeadTable | null>(null)
  const [icps, setIcps] = useState<Icp[]>([])
  const [leads, setLeads] = useState<Lead[] | null>(null)
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState<'' | Status>('')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('score')
  const [sel, setSel] = useState<Set<number>>(new Set())
  const [open, setOpen] = useState<number | null>(null)
  const [importing, setImporting] = useState(false)
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState('')
  const [notFound, setNotFound] = useState(false)
  const qRef = useRef(q); qRef.current = q

  const loadTable = useCallback(() => api<{ table: LeadTable }>(`/tables/${id}`).then((r) => setTable(r.table)).catch(() => setNotFound(true)), [id])
  const loadLeads = useCallback(() => {
    const p = new URLSearchParams({ sort, limit: '500' }); if (status) p.set('status', status); if (qRef.current) p.set('q', qRef.current)
    return api<{ leads: Lead[]; total: number }>(`/tables/${id}/leads?${p}`).then((r) => { setLeads(r.leads); setTotal(r.total) }).catch((e) => toast.error(e.message))
  }, [id, status, sort])
  const reload = useCallback(() => { loadTable(); loadLeads() }, [loadTable, loadLeads])

  useEffect(() => { loadTable(); api<{ icps: Icp[] }>('/icps').then((r) => setIcps(r.icps)).catch(() => {}) }, [loadTable])
  useEffect(() => { loadLeads() }, [loadLeads])
  useEffect(() => { const t = setTimeout(loadLeads, 250); return () => clearTimeout(t) }, [q]) // eslint-disable-line react-hooks/exhaustive-deps
  // Poll while AI jobs run
  useEffect(() => {
    if (!table?.counts.aiPending) return
    const t = setInterval(reload, 3000)
    return () => clearInterval(t)
  }, [table?.counts.aiPending, reload])

  const visibleIds = useMemo(() => (leads || []).map((l) => l.id), [leads])
  const allSel = visibleIds.length > 0 && visibleIds.every((i) => sel.has(i))
  const toggleAll = () => setSel(allSel ? new Set() : new Set(visibleIds))
  const toggle = (i: number) => { const n = new Set(sel); n.has(i) ? n.delete(i) : n.add(i); setSel(n) }

  const setIcp = async (icpId: string) => {
    try { await api(`/tables/${id}`, { method: 'PATCH', body: { icpId: icpId ? Number(icpId) : null } }); toast.success(icpId ? 'Profile applied. Every lead was rescored.' : 'Profile removed'); reload() }
    catch (e) { toast.error((e as Error).message) }
  }
  const rename = async (name: string) => {
    if (!name.trim() || name === table?.name) return
    try { await api(`/tables/${id}`, { method: 'PATCH', body: { name } }); loadTable() } catch (e) { toast.error((e as Error).message) }
  }
  const rescore = async () => { setBusy('score'); try { const r = await api<{ scored: number }>(`/tables/${id}/score`, { body: {} }); toast.success(`Rescored ${num(r.scored)} leads`); reload() } catch (e) { toast.error((e as Error).message) } finally { setBusy('') } }
  const runAi = async (scope: string | number[]) => {
    setBusy('ai')
    try { const r = await api<{ queued: number }>(`/tables/${id}/ai`, { body: { scope } }); toast.success(r.queued ? `AI is qualifying ${num(r.queued)} lead${r.queued === 1 ? '' : 's'}. You can leave this page.` : 'Nothing to qualify. Every lead already has an AI verdict.'); reload() }
    catch (e) { toast.error((e as Error).message) } finally { setBusy('') }
  }
  const bulk = async (action: string, value?: string) => {
    const ids = [...sel]
    try { const r = await api<{ changed: number }>('/leads/bulk', { body: { ids, action, value } }); toast.success(action === 'delete' ? `Deleted ${r.changed} leads` : action === 'stage' ? `Moved ${r.changed} leads to ${stageLabel(value as never)}` : `Updated ${r.changed} leads`); setSel(new Set()); reload() }
    catch (e) { toast.error((e as Error).message) }
  }
  const exportCsv = async (s: string) => { try { await download(`/tables/${id}/export${s ? `?status=${s}` : ''}`, 'leads.csv') } catch (e) { toast.error((e as Error).message) } }
  const del = async () => { try { await api(`/tables/${id}`, { method: 'DELETE' }); toast.success('Table deleted'); nav('/app/tables') } catch (e) { toast.error((e as Error).message) } }

  if (notFound) return <Empty icon={<Table2 />} title="This table doesn’t exist" action={<Link to="/app/tables" className="text-sm underline">Back to tables</Link>} />
  if (!table) return <div className="py-20 text-center"><Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" /></div>
  const c = table.counts
  return (
    <div>
      <Link to="/app/tables" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Lead tables</Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <input key={table.name} defaultValue={table.name} onBlur={(e) => rename(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} aria-label="Table name" className="w-full rounded-lg bg-transparent font-heading text-3xl font-semibold tracking-[-0.035em] outline-none hover:bg-secondary/60 focus:bg-secondary/60 sm:text-4xl" maxLength={100} />
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Qualified against</span>
            <NativeSelect value={table.icpId ?? ''} onChange={(e) => setIcp(e.target.value)} className="w-64" aria-label="Ideal customer profile">
              <option value="">No profile — leads aren’t scored</option>
              {icps.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </NativeSelect>
            {table.icpId ? <Link to={`/app/icps/${table.icpId}`} className="text-muted-foreground underline underline-offset-2">Edit criteria</Link> : <Link to="/app/icps/new" className="text-muted-foreground underline underline-offset-2">Create a profile</Link>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setAdding(true)}><UserPlus /> Add lead</Button>
          <Button variant="outline" onClick={() => setImporting(true)}><Upload /> Import CSV</Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button disabled={!table.icpId || !c.total || busy === 'ai'} title={!meta?.ai ? 'Needs an Anthropic API key on the server' : undefined} />}>
              {busy === 'ai' ? <Loader2 className="animate-spin" /> : <Sparkles />} Qualify with AI
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              {!meta?.ai ? <p className="p-2 text-sm text-muted-foreground">AI isn’t set up on this server yet. Add an Anthropic API key — see <Link to="/app/settings#ai" className="underline">Settings</Link>.</p> : <>
                <DropdownMenuItem onClick={() => runAi('unchecked')}>Leads without an AI verdict</DropdownMenuItem>
                <DropdownMenuItem onClick={() => runAi('review')} disabled={!c.review}>Only “Review” leads ({num(c.review)})</DropdownMenuItem>
                <DropdownMenuItem onClick={() => runAi('all')}>Every lead again ({num(c.total)})</DropdownMenuItem>
              </>}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="More actions" />}><MoreHorizontal /></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={rescore} disabled={!table.icpId}><RefreshCw /> Rescore with rules</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => exportCsv('')}><Download /> Export all</DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportCsv('qualified')}><Download /> Export qualified</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={del} className="text-destructive"><Trash2 /> Delete table</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {c.aiPending > 0 && <p className="mt-4 flex items-center gap-2 rounded-xl bg-violet-soft px-4 py-2.5 text-sm text-violet-deep"><Loader2 className="size-4 animate-spin" /> AI is qualifying {num(c.aiPending)} lead{c.aiPending === 1 ? '' : 's'}… {num(c.aiDone)} done{c.aiErrors ? ` · ${num(c.aiErrors)} failed` : ''}</p>}
      {!table.icpId && c.total > 0 && <p className="mt-4 rounded-xl bg-warn-soft px-4 py-2.5 text-sm text-warn">Pick an ideal customer profile above to score these leads.</p>}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Filter by status" className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-xl bg-secondary p-1">
          {FILTERS.map((f) => (
            <button key={f.id} role="tab" aria-selected={status === f.id} onClick={() => { setStatus(f.id); setSel(new Set()) }} className={cn('flex flex-none items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium', status === f.id ? 'bg-white shadow-sm' : 'text-foreground/70 hover:text-foreground')}>
              {f.id && <span className={cn('size-1.5 rounded-full', STATUS[f.id].dot)} />}{f.label}<span className="text-xs text-muted-foreground tabular">{num(c[f.key])}</span>
            </button>
          ))}
        </div>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, title, company" className="h-9 pl-9" aria-label="Search leads" />
        </div>
        <NativeSelect value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className="w-36">
          <option value="score">Best score</option><option value="name">Name</option><option value="company">Company</option><option value="newest">Newest</option>
        </NativeSelect>
      </div>

      {sel.size > 0 && (
        <div className="sticky top-2 z-20 mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-ink px-4 py-2 text-sm text-white shadow-lg">
          <span className="font-medium">{sel.size} selected</span>
          <span className="mx-1 h-4 w-px bg-white/20" />
          <button type="button" onClick={() => bulk('stage', 'to_contact')} className="rounded-lg px-2.5 py-1 hover:bg-white/10">Add to outreach</button>
          {meta?.ai && table.icpId && <button type="button" onClick={() => runAi([...sel])} className="rounded-lg px-2.5 py-1 hover:bg-white/10">Qualify with AI</button>}
          <select aria-label="Set status" value="" onChange={(e) => e.target.value && bulk('status', e.target.value)} className="rounded-lg bg-white/10 px-2 py-1 text-white outline-none [&>option]:text-ink">
            <option value="">Set status…</option>{(['qualified', 'review', 'disqualified'] as Status[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
          </select>
          <select aria-label="Set stage" value="" onChange={(e) => e.target.value && bulk('stage', e.target.value)} className="rounded-lg bg-white/10 px-2 py-1 text-white outline-none [&>option]:text-ink">
            <option value="">Move to stage…</option>{STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}<option value="none">Remove from outreach</option>
          </select>
          <button type="button" onClick={() => bulk('delete')} className="ml-auto rounded-lg px-2.5 py-1 text-[#FFB4A6] hover:bg-white/10">Delete</button>
          <button type="button" onClick={() => setSel(new Set())} className="rounded-lg px-2.5 py-1 hover:bg-white/10">Clear</button>
        </div>
      )}

      <div className="mt-3">
        {leads == null ? <div className="py-16 text-center"><Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" /></div>
          : c.total === 0 ? (
            <Empty icon={<IdCard />} title="No leads in this table yet" action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={() => setImporting(true)}><Upload /> Import a CSV</Button><Button variant="outline" onClick={() => setAdding(true)}><Plus /> Add one by hand</Button></div>}>
              Upload your LinkedIn connections export or any CSV of people. We’ll map the columns, link companies and score everyone against this table’s profile.
            </Empty>
          ) : leads.length === 0 ? <p className="rounded-2xl border border-border py-12 text-center text-sm text-muted-foreground">No leads match this filter.</p>
          : (
            <div className="overflow-x-auto rounded-2xl border border-border">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="sticky top-0 bg-cream text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="w-10 px-3 py-2.5"><input type="checkbox" checked={allSel} onChange={toggleAll} aria-label="Select all" className="size-4 accent-ink" /></th>
                    <th className="px-3 py-2.5 font-medium">Name</th><th className="px-3 py-2.5 font-medium">Job title</th><th className="px-3 py-2.5 font-medium">Company</th>
                    <th className="px-3 py-2.5 font-medium">Industry</th><th className="px-3 py-2.5 text-right font-medium">Employees</th>
                    <th className="px-3 py-2.5 font-medium">Score</th><th className="px-3 py-2.5 font-medium">Status</th><th className="px-3 py-2.5 font-medium">Outreach</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((l) => (
                    <tr key={l.id} onClick={() => setOpen(l.id)} className={cn('cursor-pointer border-b border-border/70 last:border-0 hover:bg-cream/60', sel.has(l.id) && 'bg-blue-soft/50')}>
                      <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={sel.has(l.id)} onChange={() => toggle(l.id)} aria-label={`Select ${fullName(l)}`} className="size-4 accent-ink" /></td>
                      <td className="max-w-48 whitespace-nowrap px-3 py-2.5"><button type="button" className="truncate text-left font-medium hover:underline" onClick={(e) => { e.stopPropagation(); setOpen(l.id) }}>{fullName(l)}</button>{l.linkedinUrl && <IdCard className="ml-1.5 inline size-3.5 text-muted-foreground" aria-label="Has LinkedIn URL" />}</td>
                      <td className="max-w-56 truncate px-3 py-2.5">{l.title || <span className="text-muted-foreground">—</span>}</td>
                      <td className="max-w-44 truncate px-3 py-2.5">{l.company?.name || <span className="text-muted-foreground">—</span>}</td>
                      <td className="max-w-40 truncate px-3 py-2.5 text-muted-foreground">{l.company?.industry || '—'}</td>
                      <td className="px-3 py-2.5 text-right text-muted-foreground tabular">{l.company?.employees?.toLocaleString('en-US') ?? '—'}</td>
                      <td className="px-3 py-2.5"><span className="inline-flex items-center gap-1.5"><Score n={l.score} />{l.ai?.status === 'done' && <Sparkles className="size-3 text-violet" aria-label="AI score" />}{(l.ai?.status === 'queued' || l.ai?.status === 'running') && <Loader2 className="size-3 animate-spin text-violet" aria-label="AI working" />}{l.ai?.status === 'error' && <span className="text-[10px] font-semibold text-bad" title={l.ai.error || ''}>AI failed</span>}</span></td>
                      <td className="px-3 py-2.5"><StatusBadge s={l.status} locked={l.statusLocked} /></td>
                      <td className="px-3 py-2.5 text-xs text-muted-foreground">{l.stage === 'none' ? '—' : stageLabel(l.stage)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        {leads && total > leads.length && <p className="mt-2 text-xs text-muted-foreground">Showing the first {num(leads.length)} of {num(total)}. Use search or filters to narrow down, or export the table.</p>}
      </div>

      <ImportDialog open={importing} onOpenChange={setImporting} kind="leads" base={`/tables/${id}`} onDone={reload} />
      <AddLead open={adding} onOpenChange={setAdding} tableId={Number(id)} onDone={(leadId) => { reload(); setOpen(leadId) }} />
      <LeadDrawer leadId={open} onClose={() => setOpen(null)} onChange={reload} />
    </div>
  )
}

function AddLead({ open, onOpenChange, tableId, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; tableId: number; onDone: (id: number) => void }) {
  const empty = { firstName: '', lastName: '', title: '', company: '', companyDomain: '', email: '', linkedinUrl: '', location: '' }
  const [f, setF] = useState(empty)
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try { const r = await api<{ lead: Lead }>(`/tables/${tableId}/leads`, { body: f }); toast.success('Lead added and scored'); setF(empty); onOpenChange(false); onDone(r.lead.id) }
    catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  const field = (k: keyof typeof empty, label: string, ph = '', full = false) => (
    <label className={cn('text-sm font-medium', full && 'sm:col-span-2')}>{label}<Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} placeholder={ph} className="mt-1.5 h-10 font-normal" /></label>
  )
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-xl">Add a lead</DialogTitle>
          <DialogDescription>Copy the details from their LinkedIn profile or business card. Only a name is required.</DialogDescription>
        </DialogHeader>
        <form id="add-lead" className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); submit() }}>
          {field('firstName', 'First name')}{field('lastName', 'Last name')}
          {field('title', 'Job title', 'Head of Sales', true)}
          {field('company', 'Company')}{field('companyDomain', 'Company website', 'acme.com')}
          {field('email', 'Email')}{field('location', 'Location', 'Mumbai, India')}
          {field('linkedinUrl', 'LinkedIn profile URL', 'https://www.linkedin.com/in/…', true)}
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button type="submit" form="add-lead" disabled={busy || !(f.firstName.trim() || f.lastName.trim())}>{busy && <Loader2 className="animate-spin" />}Add lead</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
