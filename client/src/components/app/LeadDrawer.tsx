import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, CircleHelp, Copy, ExternalLink, Globe, IdCard, Loader2, Mail, RefreshCw, Sparkles, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { api, type Company, type Lead, type Message, type Stage, type Status, type Template } from '@/lib/api'
import { useMeta } from '@/lib/meta'
import { ago, fullName, initials, STAGES, STATUS } from '@/lib/format'
import { NativeSelect, Score, StatusBadge } from './bits'

type Detail = { lead: Lead; company: (Company & { siteExcerpt: string | null }) | null; table: { id: number; name: string; icpId: number | null; icpName: string | null; qualifyAt: number | null; reviewAt: number | null }; messages: Message[]; activity: { kind: string; detail: string; at: string }[] }

const ACTIVITY: Record<string, string> = { created: 'Added', ai_qualified: 'AI verdict', status: 'Status', stage: 'Moved to', sent: 'Sent', draft_saved: 'Draft saved' }

export function LeadDrawer({ leadId, onClose, onChange }: { leadId: number | null; onClose: () => void; onChange: () => void }) {
  const [d, setD] = useState<Detail | null>(null)
  const meta = useMeta()
  const load = useCallback(() => { if (leadId) api<Detail>(`/leads/${leadId}`).then(setD).catch((e) => toast.error(e.message)) }, [leadId])
  useEffect(() => { setD(null); load() }, [load])
  // Keep polling while the AI is working on this lead
  useEffect(() => {
    if (!d?.lead.ai || !['queued', 'running'].includes(d.lead.ai.status)) return
    const t = setTimeout(load, 2000)
    return () => clearTimeout(t)
  }, [d, load])

  const patch = async (body: Record<string, unknown>, msg?: string) => {
    try { const r = await api<{ lead: Lead }>(`/leads/${leadId}`, { method: 'PATCH', body }); setD((x) => x && { ...x, lead: r.lead }); onChange(); if (msg) toast.success(msg); load() }
    catch (e) { toast.error((e as Error).message) }
  }
  const runAi = async () => { try { await api(`/leads/${leadId}/ai`, { body: {} }); load(); onChange() } catch (e) { toast.error((e as Error).message) } }
  const research = async () => {
    if (!d?.company) return
    try { await api(`/companies/${d.company.id}/research`, { body: {} }); toast.success('Read the company website'); load() } catch (e) { toast.error((e as Error).message) }
  }
  const remove = async () => {
    try { await api(`/leads/${leadId}`, { method: 'DELETE' }); toast.success('Lead deleted'); onChange(); onClose() } catch (e) { toast.error((e as Error).message) }
  }

  const l = d?.lead
  return (
    <Sheet open={leadId != null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-xl data-[side=right]:sm:max-w-xl">
        {!d || !l ? (
          <div className="grid h-full place-items-center"><Loader2 className="size-6 animate-spin text-muted-foreground" /><SheetTitle className="sr-only">Loading lead</SheetTitle></div>
        ) : (
          <>
            <div className="border-b border-border p-6 pr-12">
              <div className="flex items-start gap-4">
                <span className="grid size-12 flex-none place-items-center rounded-full bg-blue-soft font-semibold text-blue-deep">{initials(l)}</span>
                <div className="min-w-0 flex-1">
                  <SheetTitle className="font-heading text-2xl font-semibold tracking-tight">{fullName(l)}</SheetTitle>
                  <SheetDescription className="mt-0.5 text-sm">{[l.title, l.company?.name].filter(Boolean).join(' at ') || 'No title or company yet'}</SheetDescription>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                    {l.linkedinUrl && <a href={l.linkedinUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-2.5 py-1 font-medium hover:bg-[#E9E6DF]"><IdCard className="size-3.5" /> LinkedIn <ExternalLink className="size-3" /></a>}
                    {l.email && <a href={`mailto:${l.email}`} className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-2.5 py-1 font-medium hover:bg-[#E9E6DF]"><Mail className="size-3.5" /> {l.email}</a>}
                    {l.location && <span className="text-muted-foreground">{l.location}</span>}
                  </div>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <label className="text-xs font-medium text-muted-foreground">Status
                  <NativeSelect className="mt-1 w-full" value={l.statusLocked ? l.status : 'auto'} onChange={(e) => patch({ status: e.target.value })}>
                    <option value="auto">{l.statusLocked ? 'Automatic (from score)' : `Automatic (${STATUS[l.status].label})`}</option>
                    {(['qualified', 'review', 'disqualified'] as Status[]).map((s) => <option key={s} value={s}>{STATUS[s].label} (by hand)</option>)}
                  </NativeSelect>
                </label>
                <label className="text-xs font-medium text-muted-foreground">Outreach stage
                  <NativeSelect className="mt-1 w-full" value={l.stage} onChange={(e) => patch({ stage: e.target.value as Stage })}>
                    <option value="none">Not in outreach</option>
                    {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </NativeSelect>
                </label>
              </div>
            </div>

            {/* Qualification */}
            <section className="border-b border-border p-6">
              <div className="flex items-center gap-4">
                <Score n={l.score} size="lg" />
                <div className="min-w-0 flex-1">
                  <StatusBadge s={l.status} locked={l.statusLocked} />
                  <p className="mt-1 text-xs text-muted-foreground">{d.table.icpName ? <>Against <Link to={`/app/icps/${d.table.icpId}`} className="underline underline-offset-2">{d.table.icpName}</Link> · qualified at {d.table.qualifyAt}+</> : 'This table has no ideal customer profile yet'}</p>
                </div>
              </div>
              {l.ruleChecks.length > 0 && (
                <div className="mt-5">
                  <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">Rules · {l.ruleScore ?? '—'}</h3>
                  <ul className="mt-2 divide-y divide-border rounded-2xl border border-border">
                    {l.ruleChecks.map((c) => (
                      <li key={c.key} className="flex items-start gap-3 px-3.5 py-2.5 text-sm">
                        {c.result === 'pass' ? <Check className="mt-0.5 size-4 flex-none text-ok" /> : c.result === 'fail' ? <X className="mt-0.5 size-4 flex-none text-bad" /> : <CircleHelp className="mt-0.5 size-4 flex-none text-warn" />}
                        <span className="w-28 flex-none font-medium">{c.label}</span>
                        <span className="min-w-0 text-muted-foreground">{c.detail}</span>
                        {c.weight > 0 && <span className="ml-auto flex-none text-xs text-muted-foreground tabular">×{c.weight}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-5 rounded-2xl bg-violet-soft/70 p-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-violet" />
                  <h3 className="font-sans text-sm font-semibold">AI qualification</h3>
                  {l.ai?.status === 'done' && <span className="ml-auto text-xs text-muted-foreground">{l.ai.score} · {ago(l.ai.at)}</span>}
                </div>
                {!meta?.ai ? (
                  <p className="mt-2 text-sm text-muted-foreground">Not set up on this server. Add an Anthropic API key to get AI verdicts with reasons. <Link to="/app/settings#ai" className="underline">How</Link></p>
                ) : l.ai?.status === 'queued' || l.ai?.status === 'running' ? (
                  <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> {l.ai.status === 'queued' ? 'Waiting in line…' : 'Reading the company and judging the fit…'}</p>
                ) : l.ai?.status === 'done' ? (
                  <>
                    <ul className="mt-2 space-y-1.5 text-sm">{l.ai.reasons.map((r) => <li key={r} className="flex gap-2"><span className="mt-2 size-1 flex-none rounded-full bg-violet" />{r}</li>)}</ul>
                    {l.ai.missing.length > 0 && <p className="mt-3 text-xs text-muted-foreground"><b>Would help to know:</b> {l.ai.missing.join(' · ')}</p>}
                    <Button variant="ghost" size="sm" className="mt-2 -ml-2" onClick={runAi}><RefreshCw /> Run again</Button>
                  </>
                ) : (
                  <>
                    {l.ai?.status === 'error' && <p className="mt-2 text-sm text-bad">{l.ai.error}</p>}
                    <p className="mt-2 text-sm text-muted-foreground">Claude reads the lead and the company’s homepage and judges the fit against your ICP.</p>
                    <Button size="sm" className="mt-3" onClick={runAi} disabled={!d.table.icpId}><Sparkles /> Qualify with AI</Button>
                  </>
                )}
              </div>
            </section>

            {/* Company */}
            <section className="border-b border-border p-6">
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">Company</h3>
              {d.company ? (
                <div className="mt-2">
                  <p className="text-lg font-semibold">{d.company.name}</p>
                  <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                    {([['Website', d.company.domain], ['Industry', d.company.industry], ['Employees', d.company.employees?.toLocaleString('en-US')], ['Location', d.company.location]] as const).map(([k, v]) => (
                      <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd>{v || <span className="text-muted-foreground">Unknown</span>}</dd></div>
                    ))}
                  </dl>
                  {d.company.siteExcerpt && <p className="mt-3 line-clamp-4 rounded-xl bg-cream p-3 text-xs leading-relaxed text-muted-foreground">{d.company.siteExcerpt}</p>}
                  {d.company.siteStatus && d.company.siteStatus !== 'ok' && <p className="mt-2 text-xs text-bad">Website: {d.company.siteStatus}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={research} disabled={!d.company.domain} title={d.company.domain ? undefined : 'Add a website to this company first'}><Globe /> {d.company.researchedAt ? 'Read website again' : 'Read website'}</Button>
                    <Link to={`/app/companies?open=${d.company.id}`} className="inline-flex h-7 items-center rounded-lg px-2.5 text-[0.8rem] font-medium hover:bg-muted">Edit company</Link>
                  </div>
                </div>
              ) : <CompanyLink onSave={(name) => patch({ company: name }, 'Company linked')} />}
            </section>

            <Composer lead={l} hasAi={!!meta?.ai} messages={d.messages} onSaved={() => { load(); onChange() }} />

            {/* Details */}
            <section className="border-b border-border p-6">
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">Details</h3>
              <EditFields lead={l} onSave={(b) => patch(b, 'Saved')} />
              {Object.keys(l.extra || {}).length > 0 && (
                <dl className="mt-4 grid gap-1.5 text-sm">
                  {Object.entries(l.extra).map(([k, v]) => <div key={k} className="flex gap-3"><dt className="w-36 flex-none truncate text-muted-foreground">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}
                </dl>
              )}
              <label className="mt-4 block text-xs font-medium text-muted-foreground" htmlFor="lead-notes">Notes</label>
              <NotesBox key={l.id} initial={l.notes} onSave={(notes) => patch({ notes })} />
            </section>

            <section className="p-6">
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">Activity</h3>
              <ul className="mt-2 space-y-1.5 text-sm">
                {d.activity.map((a, i) => <li key={i} className="flex gap-3"><span className="w-24 flex-none text-xs text-muted-foreground">{ago(a.at)}</span><span>{ACTIVITY[a.kind] || a.kind}{a.detail ? ` · ${a.kind === 'stage' ? STAGES.find((s) => s.id === a.detail)?.label || a.detail : a.detail}` : ''}</span></li>)}
                <li className="flex gap-3"><span className="w-24 flex-none text-xs text-muted-foreground">{ago(l.createdAt)}</span><span>Imported from {l.source === 'linkedin' ? 'LinkedIn export' : l.source === 'csv' ? 'CSV' : 'manual entry'} into {d.table.name}</span></li>
              </ul>
              <Button variant="destructive" size="sm" className="mt-6" onClick={remove}><Trash2 /> Delete lead</Button>
            </section>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

function CompanyLink({ onSave }: { onSave: (name: string) => void }) {
  const [v, setV] = useState('')
  return (
    <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSave(v.trim()) }}>
      <Input value={v} onChange={(e) => setV(e.target.value)} placeholder="Company name" aria-label="Company name" />
      <Button type="submit" variant="outline" disabled={!v.trim()}>Link</Button>
    </form>
  )
}

function NotesBox({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(initial)
  return <Textarea id="lead-notes" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== initial && onSave(v)} rows={3} className="mt-1" placeholder="Anything worth remembering. Saved when you click away." />
}

function EditFields({ lead, onSave }: { lead: Lead; onSave: (b: Record<string, string>) => void }) {
  const init = { firstName: lead.firstName, lastName: lead.lastName, title: lead.title, email: lead.email || '', linkedinUrl: lead.linkedinUrl || '', location: lead.location || '', phone: lead.phone || '' }
  const [f, setF] = useState(init)
  useEffect(() => { setF(init) }, [lead.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const changed = (Object.keys(init) as (keyof typeof init)[]).filter((k) => f[k] !== init[k])
  const fields: [keyof typeof init, string][] = [['firstName', 'First name'], ['lastName', 'Last name'], ['title', 'Job title'], ['email', 'Email'], ['linkedinUrl', 'LinkedIn URL'], ['location', 'Location'], ['phone', 'Phone']]
  return (
    <form className="mt-2" onSubmit={(e) => { e.preventDefault(); onSave(Object.fromEntries(changed.map((k) => [k, f[k]]))) }}>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {fields.map(([k, label]) => (
          <label key={k} className={cn('text-xs font-medium text-muted-foreground', k === 'linkedinUrl' && 'sm:col-span-2')}>{label}
            <Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="mt-1 text-foreground" />
          </label>
        ))}
      </div>
      {changed.length > 0 && <div className="mt-3 flex gap-2"><Button type="submit" size="sm">Save changes</Button><Button type="button" variant="ghost" size="sm" onClick={() => setF(init)}>Discard</Button></div>}
    </form>
  )
}

function Composer({ lead, hasAi, messages, onSaved }: { lead: Lead; hasAi: boolean; messages: Message[]; onSaved: () => void }) {
  const [channel, setChannel] = useState<'linkedin' | 'email'>(lead.email ? 'email' : 'linkedin')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [byAi, setByAi] = useState(false)
  const [busy, setBusy] = useState<'' | 'ai' | 'save' | 'sent'>('')
  const [templates, setTemplates] = useState<Template[]>([])
  const [instructions, setInstructions] = useState('')
  useEffect(() => { api<{ templates: Template[] }>('/templates').then((r) => setTemplates(r.templates)).catch(() => {}) }, [])
  useEffect(() => { setSubject(''); setBody(''); setByAi(false) }, [lead.id])

  const draft = async (templateId?: number) => {
    setBusy('ai')
    try {
      const r = await api<{ draft: { channel: 'linkedin' | 'email'; subject: string | null; body: string; byAi: boolean } }>(`/leads/${lead.id}/draft`, { body: { channel, templateId, instructions } })
      setChannel(r.draft.channel); setSubject(r.draft.subject || ''); setBody(r.draft.body); setByAi(r.draft.byAi)
    } catch (e) { toast.error((e as Error).message) } finally { setBusy('') }
  }
  const save = async (sent: boolean) => {
    setBusy(sent ? 'sent' : 'save')
    try {
      if (sent) { await navigator.clipboard.writeText(channel === 'email' && subject ? `${subject}\n\n${body}` : body).catch(() => {}) }
      await api(`/leads/${lead.id}/messages`, { body: { channel, subject, body, byAi, sent } })
      toast.success(sent ? 'Copied and marked as sent. Paste it into ' + (channel === 'linkedin' ? 'LinkedIn.' : 'your email.') : 'Draft saved')
      setBody(''); setSubject(''); setByAi(false); onSaved()
    } catch (e) { toast.error((e as Error).message) } finally { setBusy('') }
  }
  const markSent = async (id: number) => { try { await api(`/messages/${id}/sent`, { body: {} }); onSaved() } catch (e) { toast.error((e as Error).message) } }
  const delMsg = async (id: number) => { try { await api(`/messages/${id}`, { method: 'DELETE' }); onSaved() } catch (e) { toast.error((e as Error).message) } }
  const list = templates.filter((t) => t.channel === channel)
  const limit = channel === 'linkedin' ? 300 : 5000

  return (
    <section className="border-b border-border p-6">
      <div className="flex items-center justify-between">
        <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">Outreach</h3>
        <div className="flex rounded-lg bg-secondary p-0.5 text-xs font-medium" role="tablist" aria-label="Channel">
          {(['linkedin', 'email'] as const).map((c) => <button key={c} role="tab" aria-selected={channel === c} onClick={() => setChannel(c)} className={cn('rounded-md px-2.5 py-1', channel === c && 'bg-white shadow-sm')}>{c === 'linkedin' ? 'LinkedIn note' : 'Email'}</button>)}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => draft()} disabled={!hasAi || busy !== ''} title={hasAi ? undefined : 'Needs an Anthropic API key on the server'}>{busy === 'ai' ? <Loader2 className="animate-spin" /> : <Sparkles />} Write with AI</Button>
        <NativeSelect className="w-48" value="" onChange={(e) => e.target.value && draft(Number(e.target.value))} disabled={!list.length || busy !== ''} aria-label="Use a template">
          <option value="">{list.length ? 'Use a template…' : 'No templates yet'}</option>
          {list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </NativeSelect>
      </div>
      {hasAi && <Input value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Optional note for the AI, e.g. mention our free audit" className="mt-2 text-sm" maxLength={500} aria-label="Instructions for the AI" />}
      {!hasAi && <p className="mt-2 text-xs text-muted-foreground">AI drafts need an Anthropic API key on the server. You can still use <Link to="/app/templates" className="underline">templates</Link> or write your own.</p>}
      {channel === 'email' && <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="mt-3" aria-label="Subject" />}
      <Textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, limit))} rows={channel === 'linkedin' ? 4 : 7} className="mt-2" placeholder={channel === 'linkedin' ? 'Connection note' : 'Email body'} aria-label="Message" />
      <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground"><span>{byAi ? 'Written by AI. Check the facts before sending.' : ''}</span>{channel === 'linkedin' && <span className={cn('tabular', body.length > 280 && 'text-warn')}>{body.length} / 300</span>}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => save(true)} disabled={!body.trim() || busy !== ''}><Copy /> Copy &amp; mark sent</Button>
        <Button size="sm" variant="outline" onClick={() => save(false)} disabled={!body.trim() || busy !== ''}>Save draft</Button>
        {channel === 'linkedin' && lead.linkedinUrl && <a href={lead.linkedinUrl} target="_blank" rel="noreferrer" className="inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[0.8rem] font-medium hover:bg-muted">Open profile <ExternalLink className="size-3" /></a>}
        {channel === 'email' && lead.email && body.trim() && <a href={`mailto:${lead.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`} className="inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[0.8rem] font-medium hover:bg-muted">Open in mail app <ExternalLink className="size-3" /></a>}
      </div>
      {messages.length > 0 && (
        <ul className="mt-5 space-y-2">
          {messages.map((m) => (
            <li key={m.id} className="rounded-2xl border border-border p-3.5 text-sm">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {m.channel === 'linkedin' ? <IdCard className="size-3.5" /> : <Mail className="size-3.5" />}
                <span>{m.sentAt ? `Sent ${ago(m.sentAt)}` : `Draft · ${ago(m.createdAt)}`}{m.byAi && ' · AI'}</span>
                <span className="ml-auto flex gap-1">
                  <button type="button" onClick={() => { navigator.clipboard.writeText(m.subject ? `${m.subject}\n\n${m.body}` : m.body).then(() => toast.success('Copied')).catch(() => {}) }} className="rounded px-1.5 py-0.5 hover:bg-secondary">Copy</button>
                  {!m.sentAt && <button type="button" onClick={() => markSent(m.id)} className="rounded px-1.5 py-0.5 hover:bg-secondary">Mark sent</button>}
                  <button type="button" onClick={() => delMsg(m.id)} aria-label="Delete message" className="rounded px-1.5 py-0.5 hover:bg-secondary"><Trash2 className="size-3" /></button>
                </span>
              </div>
              {m.subject && <p className="mt-1.5 font-medium">{m.subject}</p>}
              <p className="mt-1 whitespace-pre-wrap text-foreground/80">{m.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
