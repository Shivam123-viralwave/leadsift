import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Send } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { api, type Lead, type Stage } from '@/lib/api'
import { ago, fullName, num, STAGES } from '@/lib/format'
import { Empty, PageHeader, Score } from '@/components/app/bits'
import { LeadDrawer } from '@/components/app/LeadDrawer'

const TONE: Record<string, string> = { to_contact: 'bg-blue-soft', contacted: 'bg-orange-soft', replied: 'bg-lime-soft', meeting: 'bg-ok-soft', lost: 'bg-secondary' }

export default function Outreach() {
  const [leads, setLeads] = useState<Lead[] | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const [dragId, setDragId] = useState<number | null>(null)
  const load = useCallback(() => api<{ leads: Lead[] }>('/pipeline').then((r) => setLeads(r.leads)).catch((e) => toast.error(e.message)), [])
  useEffect(() => { load() }, [load])
  const move = async (id: number, stage: Stage) => {
    setLeads((ls) => ls && ls.map((l) => (l.id === id ? { ...l, stage } : l)))
    try { await api(`/leads/${id}`, { method: 'PATCH', body: { stage } }) } catch (e) { toast.error((e as Error).message); load() }
  }
  return (
    <div>
      <PageHeader title="Outreach" sub="Leads you’ve picked to contact. Drag a card, or open it to write and log a message." />
      <div className="mt-8">
        {leads == null ? <Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" />
          : !leads.length ? <Empty icon={<Send />} title="Nobody in outreach yet" action={<Link to="/app/tables" className="text-sm font-medium underline">Go to your tables</Link>}>Select qualified leads in a table and choose <b>Add to outreach</b>, or set a lead’s stage from its panel.</Empty>
          : (
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8">
              {STAGES.map((s) => {
                const col = leads.filter((l) => l.stage === s.id)
                return (
                  <section key={s.id} aria-label={s.label} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (dragId) move(dragId, s.id); setDragId(null) }} className={cn('flex w-72 flex-none flex-col rounded-3xl p-3', TONE[s.id])}>
                    <h2 className="flex items-center justify-between px-2 py-1 font-sans text-sm font-semibold">{s.label}<span className="text-xs font-medium text-muted-foreground tabular">{num(col.length)}</span></h2>
                    <div className="mt-2 flex min-h-24 flex-col gap-2">
                      {col.map((l) => (
                        <article key={l.id} draggable onDragStart={() => setDragId(l.id)} onDragEnd={() => setDragId(null)} className={cn('rounded-2xl bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,.05)]', dragId === l.id && 'opacity-50')}>
                          <button type="button" onClick={() => setOpen(l.id)} className="block w-full text-left">
                            <span className="flex items-start justify-between gap-2"><span className="font-medium hover:underline">{fullName(l)}</span><Score n={l.score} /></span>
                            <span className="mt-0.5 block truncate text-xs text-muted-foreground">{[l.title, l.company?.name].filter(Boolean).join(' · ') || '—'}</span>
                            <span className="mt-2 block text-[11px] text-muted-foreground">{l.lastMessageAt ? `Last message ${ago(l.lastMessageAt)}` : 'No message yet'} · {l.tableName}</span>
                          </button>
                          <select aria-label={`Move ${fullName(l)}`} value={l.stage} onChange={(e) => move(l.id, e.target.value as Stage)} className="mt-2 w-full rounded-lg border border-border bg-cream/50 px-2 py-1 text-xs">
                            {STAGES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}<option value="none">Remove from outreach</option>
                          </select>
                        </article>
                      ))}
                    </div>
                  </section>
                )
              })}
            </div>
          )}
      </div>
      <LeadDrawer leadId={open} onClose={() => setOpen(null)} onChange={load} />
    </div>
  )
}
