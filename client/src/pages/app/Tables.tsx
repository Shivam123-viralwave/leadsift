import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Loader2, Plus, Table2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { api, type Icp, type LeadTable } from '@/lib/api'
import { ago, num } from '@/lib/format'
import { Empty, NativeSelect, PageHeader } from '@/components/app/bits'

export function TableBar({ c }: { c: LeadTable['counts'] }) {
  if (!c.total) return <div className="h-2 rounded-full bg-secondary" />
  const seg = [['bg-ok', c.qualified], ['bg-warn', c.review], ['bg-bad', c.disqualified], ['bg-muted-foreground/25', c.unscored]] as const
  return <div className="flex h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>{seg.map(([cls, n], i) => n > 0 && <span key={i} className={cls} style={{ width: `${(n / c.total) * 100}%` }} />)}</div>
}

export function TableCard({ t }: { t: LeadTable }) {
  const c = t.counts
  return (
    <Link to={`/app/tables/${t.id}`} className="group flex flex-col rounded-3xl border border-border bg-white p-5 transition-shadow hover:shadow-[0_12px_30px_-18px_rgba(0,0,0,.25)]">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 truncate text-lg font-semibold group-hover:underline">{t.name}</h3>
        <span className="flex-none text-xs text-muted-foreground">{ago(t.updatedAt)}</span>
      </div>
      <p className="mt-0.5 truncate text-sm text-muted-foreground">{t.icpName ? `Against ${t.icpName}` : 'No profile yet'}</p>
      <div className="mt-5"><TableBar c={c} /></div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span><b className="tabular">{num(c.total)}</b> <span className="text-muted-foreground">leads</span></span>
        <span className="text-ok"><b className="tabular">{num(c.qualified)}</b> qualified</span>
        <span className="text-warn"><b className="tabular">{num(c.review)}</b> review</span>
        {c.aiPending > 0 && <span className="text-violet">AI working…</span>}
      </div>
    </Link>
  )
}

export function NewTableDialog({ open, onOpenChange, icps }: { open: boolean; onOpenChange: (o: boolean) => void; icps: Icp[] }) {
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [icpId, setIcpId] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) setIcpId(icps[0] ? String(icps[0].id) : '') }, [open, icps])
  const create = async () => {
    setBusy(true)
    try { const r = await api<{ table: LeadTable }>('/tables', { body: { name, icpId: icpId ? Number(icpId) : null } }); onOpenChange(false); setName(''); nav(`/app/tables/${r.table.id}`) }
    catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-xl">New lead table</DialogTitle>
          <DialogDescription>A table holds one list of leads, scored against one ideal customer profile.</DialogDescription>
        </DialogHeader>
        <form id="new-table" className="space-y-4" onSubmit={(e) => { e.preventDefault(); create() }}>
          <label className="block text-sm font-medium">Name<Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. LinkedIn connections, Nov 2026" className="mt-1.5 h-10 font-normal" autoFocus maxLength={100} /></label>
          <label className="block text-sm font-medium">Qualify against
            <NativeSelect className="mt-1.5 w-full" value={icpId} onChange={(e) => setIcpId(e.target.value)}>
              <option value="">No profile for now</option>
              {icps.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </NativeSelect>
          </label>
          {!icps.length && <p className="text-xs text-muted-foreground">You don’t have a profile yet. <Link to="/app/icps/new" className="underline">Create one</Link> to score leads.</p>}
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="new-table" disabled={busy || !name.trim()}>{busy && <Loader2 className="animate-spin" />}Create table</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function Tables() {
  const [tables, setTables] = useState<LeadTable[] | null>(null)
  const [icps, setIcps] = useState<Icp[]>([])
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState(params.get('new') === '1')
  useEffect(() => {
    api<{ tables: LeadTable[] }>('/tables').then((r) => setTables(r.tables)).catch((e) => toast.error(e.message))
    api<{ icps: Icp[] }>('/icps').then((r) => setIcps(r.icps)).catch(() => {})
  }, [])
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Lead tables" sub="Each table is one list of leads, scored against one ideal customer profile.">
        <Button onClick={() => setOpen(true)}><Plus /> New table</Button>
      </PageHeader>
      <div className="mt-8">
        {tables == null ? <Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" />
          : tables.length === 0 ? <Empty icon={<Table2 />} title="No tables yet" action={<Button onClick={() => setOpen(true)}><Plus /> New table</Button>}>Create a table, then import a LinkedIn export or CSV into it.</Empty>
          : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{tables.map((t) => <TableCard key={t.id} t={t} />)}</div>}
      </div>
      <NewTableDialog open={open} onOpenChange={(o) => { setOpen(o); if (!o && params.has('new')) setParams({}) }} icps={icps} />
    </div>
  )
}
