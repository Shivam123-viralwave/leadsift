import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Building2, Globe, Loader2, Plus, Search, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { api, type Company } from '@/lib/api'
import { ago, num } from '@/lib/format'
import { Empty, PageHeader } from '@/components/app/bits'
import { ImportDialog } from '@/components/app/ImportDialog'

export default function Companies() {
  const [rows, setRows] = useState<Company[] | null>(null)
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState('')
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState<number | 'new' | null>(params.get('open') ? Number(params.get('open')) : null)
  const [importing, setImporting] = useState(false)
  const load = useCallback(() => {
    const p = new URLSearchParams({ limit: '500' }); if (q) p.set('q', q)
    api<{ companies: Company[]; total: number }>(`/companies?${p}`).then((r) => { setRows(r.companies); setTotal(r.total) }).catch((e) => toast.error(e.message))
  }, [q])
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t) }, [load])
  const close = () => { setOpen(null); if (params.has('open')) setParams({}) }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Companies" sub="Your company database. Every lead links to one, and its facts feed the score.">
        <Button variant="outline" onClick={() => setImporting(true)}><Upload /> Import CSV</Button>
        <Button onClick={() => setOpen('new')}><Plus /> Add company</Button>
      </PageHeader>
      <div className="relative mt-6 w-full sm:w-80">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, website, industry" className="h-9 pl-9" aria-label="Search companies" />
      </div>
      <div className="mt-4">
        {rows == null ? <Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" />
          : !rows.length && !q ? <Empty icon={<Building2 />} title="No companies yet" action={<Button onClick={() => setImporting(true)}><Upload /> Import companies</Button>}>Companies are created when you import leads. You can also import an account list with industry, headcount and website to fill in the gaps.</Empty>
          : !rows.length ? <p className="rounded-2xl border border-border py-12 text-center text-sm text-muted-foreground">No companies match “{q}”.</p>
          : (
            <div className="overflow-x-auto rounded-2xl border border-border">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="bg-cream text-xs text-muted-foreground"><tr className="border-b border-border">{['Company', 'Website', 'Industry', 'Employees', 'Location', 'Leads', 'Website read'].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr></thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id} onClick={() => setOpen(c.id)} className="cursor-pointer border-b border-border/70 last:border-0 hover:bg-cream/60">
                      <td className="max-w-52 truncate px-3 py-2.5 font-medium"><button type="button" className="hover:underline" onClick={(e) => { e.stopPropagation(); setOpen(c.id) }}>{c.name}</button></td>
                      <td className="px-3 py-2.5 text-muted-foreground">{c.domain || '—'}</td>
                      <td className="max-w-44 truncate px-3 py-2.5">{c.industry || <span className="text-muted-foreground">—</span>}</td>
                      <td className="px-3 py-2.5 tabular">{c.employees?.toLocaleString('en-US') ?? <span className="text-muted-foreground">—</span>}</td>
                      <td className="max-w-40 truncate px-3 py-2.5 text-muted-foreground">{c.location || '—'}</td>
                      <td className="px-3 py-2.5 tabular">{c.leads}{c.qualified ? <span className="text-ok"> · {c.qualified} qualified</span> : ''}</td>
                      <td className="px-3 py-2.5 text-xs text-muted-foreground">{c.siteStatus === 'ok' ? ago(c.researchedAt) : c.siteStatus ? <span className="text-bad">Failed</span> : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        {rows && total > rows.length && <p className="mt-2 text-xs text-muted-foreground">Showing {num(rows.length)} of {num(total)}. Search to find others.</p>}
      </div>
      <ImportDialog open={importing} onOpenChange={setImporting} kind="companies" base="/companies" onDone={load} />
      <CompanySheet id={open} onClose={close} onChange={load} />
    </div>
  )
}

function CompanySheet({ id, onClose, onChange }: { id: number | 'new' | null; onClose: () => void; onChange: () => void }) {
  const empty = { name: '', domain: '', industry: '', employees: '', location: '', linkedinUrl: '', description: '' }
  const [f, setF] = useState(empty)
  const [c, setC] = useState<Company | null>(null)
  const [busy, setBusy] = useState('')
  const fill = (x: Company) => { setC(x); setF({ name: x.name, domain: x.domain || '', industry: x.industry || '', employees: x.employees?.toString() || '', location: x.location || '', linkedinUrl: x.linkedinUrl || '', description: x.description || '' }) }
  useEffect(() => {
    setC(null); setF(empty)
    if (typeof id === 'number') api<{ companies: Company[] }>(`/companies?limit=500`).then((r) => { const x = r.companies.find((y) => y.id === id); if (x) fill(x); else { toast.error('That company doesn’t exist'); onClose() } }).catch(() => {})
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setBusy('save')
    try {
      const r = id === 'new' ? await api<{ company: Company }>('/companies', { body: f }) : await api<{ company: Company }>(`/companies/${id}`, { method: 'PATCH', body: f })
      fill(r.company); toast.success(id === 'new' ? 'Company added' : 'Saved. Linked leads were rescored.'); onChange(); if (id === 'new') onClose()
    } catch (e) { toast.error((e as Error).message) } finally { setBusy('') }
  }
  const research = async () => {
    setBusy('research')
    try { const r = await api<{ company: Company }>(`/companies/${id}/research`, { body: {} }); fill(r.company); toast.success('Read the homepage'); onChange() } catch (e) { toast.error((e as Error).message) } finally { setBusy('') }
  }
  const remove = async () => { try { await api(`/companies/${id}`, { method: 'DELETE' }); toast.success('Company deleted. Its leads are kept without a company.'); onChange(); onClose() } catch (e) { toast.error((e as Error).message) } }
  const field = (k: keyof typeof empty, label: string, ph = '') => <label className="block text-sm font-medium">{label}<Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} placeholder={ph} className="mt-1.5 h-10 font-normal" /></label>

  return (
    <Sheet open={id != null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto p-6 sm:max-w-lg data-[side=right]:sm:max-w-lg">
        <SheetTitle className="font-heading text-2xl font-semibold tracking-tight">{id === 'new' ? 'Add company' : c?.name || 'Company'}</SheetTitle>
        <SheetDescription>{id === 'new' ? 'Leads with this company name will link to it.' : `${c?.leads ?? 0} lead${c?.leads === 1 ? '' : 's'} at this company.`}</SheetDescription>
        <form className="mt-2 space-y-3" onSubmit={(e) => { e.preventDefault(); save() }}>
          {field('name', 'Name')}{field('domain', 'Website', 'acme.com')}
          <div className="grid grid-cols-2 gap-3">{field('industry', 'Industry', 'Software')}{field('employees', 'Employees', '51-200')}</div>
          {field('location', 'Location', 'Bengaluru, India')}{field('linkedinUrl', 'LinkedIn page', 'https://www.linkedin.com/company/…')}
          <label className="block text-sm font-medium">Description<Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={3} className="mt-1.5 font-normal" /></label>
          <Button type="submit" disabled={busy !== '' || !f.name.trim()}>{busy === 'save' && <Loader2 className="animate-spin" />}{id === 'new' ? 'Add company' : 'Save'}</Button>
        </form>
        {typeof id === 'number' && c && (
          <>
            <section className="mt-6 rounded-2xl bg-lime-soft p-4">
              <h3 className="flex items-center gap-2 font-sans text-sm font-semibold"><Globe className="size-4" /> Homepage</h3>
              {c.siteStatus === 'ok' ? <><p className="mt-1 text-xs text-muted-foreground">{c.siteTitle} · read {ago(c.researchedAt)}</p><p className="mt-2 line-clamp-6 text-sm text-foreground/80">{c.siteExcerpt}</p></>
                : c.siteStatus ? <p className="mt-1 text-sm text-bad">{c.siteStatus}</p>
                : <p className="mt-1 text-sm text-muted-foreground">Read the public homepage so AI qualification and drafts know what the company does.</p>}
              <Button size="sm" variant="outline" className="mt-3 bg-white" onClick={research} disabled={!c.domain || busy !== ''}>{busy === 'research' ? <Loader2 className="animate-spin" /> : <Globe />}{c.siteStatus === 'ok' ? 'Read again' : 'Read website'}</Button>
              {!c.domain && <p className="mt-2 text-xs text-muted-foreground">Add a website above first.</p>}
            </section>
            <Button variant="destructive" size="sm" className="mt-6" onClick={remove}><Trash2 /> Delete company</Button>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
