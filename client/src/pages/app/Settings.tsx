import { useState } from 'react'
import { Lock, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { useAuth, type User } from '@/lib/auth'
import { useMeta } from '@/lib/meta'
import { PageHeader } from '@/components/app/bits'

const Card = ({ id, title, sub, children }: { id?: string; title: string; sub?: string; children: React.ReactNode }) => (
  <section id={id} className="scroll-mt-6 rounded-3xl border border-border p-5 sm:p-6">
    <h2 className="font-sans text-lg font-semibold">{title}</h2>
    {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
    <div className="mt-4">{children}</div>
  </section>
)

export default function Settings() {
  const { user, setUser, signOut } = useAuth()
  const meta = useMeta()
  const [p, setP] = useState({ name: user!.name, company: user!.company, offer: user!.offer, signature: user!.signature })
  const [pw, setPw] = useState({ current: '', next: '' })
  const [delPw, setDelPw] = useState('')
  const [busy, setBusy] = useState('')
  const saveProfile = async () => { setBusy('p'); try { const r = await api<{ user: User }>('/auth/me', { method: 'PATCH', body: p }); setUser(r.user); toast.success('Saved') } catch (e) { toast.error((e as Error).message) } finally { setBusy('') } }
  const savePw = async () => { setBusy('pw'); try { await api('/auth/password', { body: pw }); setPw({ current: '', next: '' }); toast.success('Password changed') } catch (e) { toast.error((e as Error).message) } finally { setBusy('') } }
  const del = async () => { setBusy('del'); try { await api('/auth/me', { method: 'DELETE', body: { password: delPw } }); signOut() } catch (e) { toast.error((e as Error).message); setBusy('') } }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="Settings" />
      <Card title="You and what you sell" sub="Used to judge fit and to write outreach in your voice.">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); saveProfile() }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Name<Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} className="mt-1.5 h-10 font-normal" /></label>
            <label className="text-sm font-medium">Company<Input value={p.company} onChange={(e) => setP({ ...p, company: e.target.value })} className="mt-1.5 h-10 font-normal" /></label>
          </div>
          <label className="block text-sm font-medium">What you offer<Textarea value={p.offer} onChange={(e) => setP({ ...p, offer: e.target.value })} rows={3} className="mt-1.5 font-normal" placeholder="We help B2B SaaS sales teams… The problem we solve, who for, and one proof point." maxLength={1500} /></label>
          <label className="block text-sm font-medium">Email signature<Textarea value={p.signature} onChange={(e) => setP({ ...p, signature: e.target.value })} rows={2} className="mt-1.5 font-normal" maxLength={500} /></label>
          <Button type="submit" disabled={busy === 'p'}>Save</Button>
        </form>
        <p className="mt-3 text-xs text-muted-foreground">Signed in as {user?.email}</p>
      </Card>

      <Card id="ai" title="AI" sub="Qualification verdicts, company judgement and message drafts.">
        {meta?.ai ? (
          <p className="flex items-center gap-2 text-sm"><Sparkles className="size-4 text-violet" /> On, using <code className="rounded bg-secondary px-1.5 py-0.5 text-xs">{meta.model}</code>.</p>
        ) : (
          <div className="rounded-2xl bg-violet-soft p-4 text-sm text-violet-deep">
            <p className="font-medium">AI is off on this server.</p>
            <p className="mt-1">Whoever runs Leadsift creates a key at <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer" className="underline">platform.deepseek.com</a>, adds it to the server’s environment as <code className="rounded bg-white/70 px-1">DEEPSEEK_API_KEY=…</code> and restarts the server. Rule scoring, templates, import and export work without it.</p>
          </div>
        )}
      </Card>

      <Card title="Integrations" sub="Not connected yet. Until then, export CSVs and send messages from your own accounts.">
        <ul className="divide-y divide-border rounded-2xl border border-border">
          {[['Send email from your mailbox', 'Gmail or Outlook, so “mark sent” becomes “send”.'], ['CRM sync', 'Push qualified leads to HubSpot or Salesforce.'], ['Enrichment providers', 'Fill in missing emails and headcount from a data provider you pay for.']].map(([t, d]) => (
            <li key={t} className="flex items-center gap-3 p-4 opacity-70">
              <Lock className="size-4 flex-none text-muted-foreground" />
              <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{t}</span><span className="block text-xs text-muted-foreground">{d}</span></span>
              <Button size="sm" variant="outline" disabled>Coming soon</Button>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Password">
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); savePw() }}>
          <label className="text-sm font-medium">Current<Input type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className="mt-1.5 h-10 w-56 font-normal" autoComplete="current-password" /></label>
          <label className="text-sm font-medium">New<Input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className="mt-1.5 h-10 w-56 font-normal" autoComplete="new-password" minLength={8} /></label>
          <Button type="submit" variant="outline" disabled={busy === 'pw' || !pw.current || pw.next.length < 8}>Change password</Button>
        </form>
      </Card>

      <Card title="Delete account" sub="Removes your tables, leads, companies, profiles and templates. This can’t be undone.">
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); del() }}>
          <label className="text-sm font-medium">Password<Input type="password" value={delPw} onChange={(e) => setDelPw(e.target.value)} className="mt-1.5 h-10 w-56 font-normal" autoComplete="current-password" /></label>
          <Button type="submit" variant="destructive" disabled={!delPw || busy === 'del'}>Delete my account</Button>
        </form>
      </Card>
    </div>
  )
}
