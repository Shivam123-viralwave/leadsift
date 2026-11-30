import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Logo } from '@/components/site/Logo'
import { StatusPill, ScoreDot } from '@/components/site/Mocks'
import { useAuth } from '@/lib/auth'
import { loadIcpDraft } from '@/data/site'

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const { user, signIn } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', company: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const draft = loadIcpDraft()
  const reg = mode === 'register'
  const next = reg && draft ? '/app/icps/new?from=draft' : '/app'
  if (user) return <Navigate to={next} replace />
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError('')
    try { await signIn(mode, reg ? form : { email: form.email, password: form.password }); navigate(next) }
    catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link to="/" aria-label="Leadsift home" className="w-fit"><Logo /></Link>
        <form onSubmit={submit} className="m-auto flex w-full max-w-sm flex-col gap-5 py-12">
          <div>
            <h1 className="text-4xl font-semibold">{reg ? 'Create your account' : 'Welcome back'}</h1>
            <p className="mt-2 text-muted-foreground">{reg ? 'Free to start. No card needed.' : 'Log in to your lead tables.'}</p>
          </div>
          {reg && draft && <p className="rounded-2xl bg-lime-soft p-3 text-sm text-lime-deep">We’ll turn “{draft.length > 90 ? draft.slice(0, 90) + '…' : draft}” into your first ideal customer profile.</p>}
          {reg && <div className="flex flex-col gap-2"><Label htmlFor="a-name">Your name</Label><Input id="a-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11" autoComplete="name" /></div>}
          {reg && <div className="flex flex-col gap-2"><Label htmlFor="a-company">Company <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="a-company" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="h-11" autoComplete="organization" /></div>}
          <div className="flex flex-col gap-2"><Label htmlFor="a-email">Work email</Label><Input id="a-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-11" autoComplete="email" /></div>
          <div className="flex flex-col gap-2"><Label htmlFor="a-pass">Password</Label><Input id="a-pass" type="password" required minLength={reg ? 8 : undefined} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="h-11" autoComplete={reg ? 'new-password' : 'current-password'} />
            {reg && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}</div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={busy} className="h-12 rounded-xl text-base">{busy ? 'One moment…' : reg ? 'Create account' : 'Log in'}</Button>
          <p className="text-center text-sm text-muted-foreground">{reg ? <>Already have an account? <Link to="/login" className="font-medium text-foreground underline underline-offset-4">Log in</Link></> : <>New to Leadsift? <Link to="/register" className="font-medium text-foreground underline underline-offset-4">Create an account</Link></>}</p>
        </form>
      </div>
      <div className="relative m-3 hidden flex-col justify-center overflow-hidden rounded-[32px] bg-[radial-gradient(120%_90%_at_50%_0%,#D7E5FF_0%,#EEF4FF_50%,#F7FBE3_100%)] p-12 lg:flex">
        <div className="mx-auto w-full max-w-md space-y-3" aria-hidden>
          {([['Priya Natarajan', 'VP Sales · Ledgerline', 92, 'qualified'], ['Aiko Tanaka', 'Account Executive · Brightdesk', 61, 'review'], ['Rahul Verma', 'Founder · Chai & Co', 18, 'disqualified']] as const).map(([n, t, s, st], i) => (
            <div key={n} className="animate-pop flex items-center gap-3 rounded-2xl border border-white bg-white/90 p-4 shadow-[0_16px_40px_-24px_rgba(27,42,107,.6)]" style={{ animationDelay: `${i * 0.12}s` }}>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{n}</span><span className="block truncate text-xs text-muted-foreground">{t}</span></span>
              <ScoreDot n={s} /><StatusPill s={st} />
            </div>
          ))}
        </div>
        <div className="mx-auto mt-10 max-w-md">
          <p className="font-heading text-3xl font-semibold tracking-tight">Know who fits before you write a word.</p>
          <ul className="mt-4 space-y-2 text-sm text-foreground/80">{['Import a LinkedIn export or any CSV', 'Score every lead against your ICP', 'Draft the first message from real details'].map((b) => <li key={b} className="flex items-center gap-2"><Check className="size-4 text-ok" />{b}</li>)}</ul>
          <p className="mt-6 text-xs text-muted-foreground">Example data.</p>
        </div>
      </div>
    </div>
  )
}
