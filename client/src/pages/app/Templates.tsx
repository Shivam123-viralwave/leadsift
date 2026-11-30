import { useEffect, useRef, useState } from 'react'
import { FileText, IdCard, Loader2, Mail, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { api, type Template } from '@/lib/api'
import { Empty, PageHeader } from '@/components/app/bits'

const VARS = ['first_name', 'last_name', 'title', 'company', 'location', 'my_name', 'my_company']

export default function Templates() {
  const [list, setList] = useState<Template[] | null>(null)
  const [edit, setEdit] = useState<Template | 'new' | null>(null)
  const load = () => api<{ templates: Template[] }>('/templates').then((r) => setList(r.templates)).catch((e) => toast.error(e.message))
  useEffect(() => { load() }, [])
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Templates" sub="Reusable messages. Placeholders like {{first_name}} are filled from each lead.">
        <Button onClick={() => setEdit('new')}><Plus /> New template</Button>
      </PageHeader>
      <div className="mt-8">
        {list == null ? <Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" />
          : !list.length ? <Empty icon={<FileText />} title="No templates yet" action={<Button onClick={() => setEdit('new')}><Plus /> New template</Button>}>Write a LinkedIn note or email once, then use it on any lead from its panel.</Empty>
          : (
            <div className="grid gap-4 md:grid-cols-2">
              {list.map((t) => (
                <button key={t.id} type="button" onClick={() => setEdit(t)} className="rounded-3xl border border-border p-5 text-left hover:shadow-[0_12px_30px_-18px_rgba(0,0,0,.25)]">
                  <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">{t.channel === 'linkedin' ? <IdCard className="size-3.5" /> : <Mail className="size-3.5" />}{t.channel === 'linkedin' ? 'LinkedIn note' : 'Email'}</span>
                  <span className="mt-2 block text-lg font-semibold">{t.name}</span>
                  {t.subject && <span className="mt-1 block text-sm font-medium">{t.subject}</span>}
                  <span className="mt-1 line-clamp-3 block whitespace-pre-wrap text-sm text-muted-foreground">{t.body}</span>
                </button>
              ))}
            </div>
          )}
      </div>
      <Editor t={edit} onClose={() => setEdit(null)} onSaved={load} />
    </div>
  )
}

function Editor({ t, onClose, onSaved }: { t: Template | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: '', channel: 'linkedin' as 'linkedin' | 'email', subject: '', body: '' })
  const [busy, setBusy] = useState(false)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { if (t) setF(t === 'new' ? { name: '', channel: 'linkedin', subject: '', body: '' } : { name: t.name, channel: t.channel, subject: t.subject || '', body: t.body }) }, [t])
  const insert = (v: string) => {
    const el = bodyRef.current; const tag = `{{${v}}}`
    if (!el) return setF({ ...f, body: f.body + tag })
    const s = el.selectionStart, e = el.selectionEnd
    setF({ ...f, body: f.body.slice(0, s) + tag + f.body.slice(e) })
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + tag.length, s + tag.length) })
  }
  const save = async () => {
    setBusy(true)
    try { if (t === 'new') await api('/templates', { body: f }); else if (t) await api(`/templates/${t.id}`, { method: 'PUT', body: f }); toast.success('Template saved'); onSaved(); onClose() }
    catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  const del = async () => { if (t && t !== 'new') { try { await api(`/templates/${t.id}`, { method: 'DELETE' }); toast.success('Template deleted'); onSaved(); onClose() } catch (e) { toast.error((e as Error).message) } } }
  const over = f.channel === 'linkedin' && f.body.length > 300
  return (
    <Dialog open={t != null} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader><DialogTitle className="text-xl">{t === 'new' ? 'New template' : 'Edit template'}</DialogTitle><DialogDescription>Click a placeholder to insert it where your cursor is.</DialogDescription></DialogHeader>
        <form id="tpl" className="space-y-3" onSubmit={(e) => { e.preventDefault(); save() }}>
          <div className="flex gap-2">
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Template name" aria-label="Template name" className="h-10 flex-1" maxLength={80} />
            <div className="flex rounded-lg bg-secondary p-0.5 text-xs font-medium" role="radiogroup" aria-label="Channel">
              {(['linkedin', 'email'] as const).map((c) => <button key={c} type="button" role="radio" aria-checked={f.channel === c} onClick={() => setF({ ...f, channel: c })} className={cn('rounded-md px-2.5', f.channel === c && 'bg-white shadow-sm')}>{c === 'linkedin' ? 'LinkedIn' : 'Email'}</button>)}
            </div>
          </div>
          {f.channel === 'email' && <Input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} placeholder="Subject" aria-label="Subject" className="h-10" />}
          <Textarea ref={bodyRef} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} rows={7} placeholder={f.channel === 'linkedin' ? 'Hi {{first_name}}, …' : 'Hi {{first_name}},\n\n…'} aria-label="Message" />
          <div className="flex flex-wrap items-center gap-1.5">
            {VARS.map((v) => <button key={v} type="button" onClick={() => insert(v)} className="rounded-md bg-secondary px-2 py-1 font-mono text-[11px] hover:bg-[#E9E6DF]">{`{{${v}}}`}</button>)}
            {f.channel === 'linkedin' && <span className={cn('ml-auto text-xs tabular', over ? 'text-bad' : 'text-muted-foreground')}>{f.body.length} / 300</span>}
          </div>
        </form>
        <DialogFooter>
          {t !== 'new' && <Button variant="destructive" onClick={del} className="mr-auto"><Trash2 /> Delete</Button>}
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="tpl" disabled={busy || !f.name.trim() || !f.body.trim() || over}>{busy && <Loader2 className="animate-spin" />}Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
