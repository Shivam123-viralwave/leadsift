import { useRef, useState, type FormEvent } from 'react'
import { CircleCheck, Loader2 } from 'lucide-react'
import { api } from '@/lib/api'
import { sendToLeadHub } from '@/lib/leadhub'
import { cn } from '@/lib/utils'

type Fields = { name: string; email: string; phone: string; company: string; message: string; website: string }
const EMPTY: Fields = { name: '', email: '', phone: '', company: '', message: '', website: '' }
type Errors = Partial<Record<keyof Fields | 'consent', string>>

// Checks run in the browser first; the API repeats them (see server/src/routes/demo.js)
function check(f: Fields, consent: boolean) {
  const e: Errors = {}
  if (!f.name.trim()) e.name = 'Enter your name'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Enter a valid email address'
  if (!/^\d{7,15}$/.test(f.phone.replace(/[\s()+.-]/g, ''))) e.phone = 'Enter a valid phone number'
  if (!consent) e.consent = 'Please agree to be contacted'
  return e
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}{children}
      {error && <span id={`demo-${id}-err`} className="text-[13px] font-normal text-red-600">{error}</span>}
    </label>
  )
}

/** "Request a demo" form. Saves name, email and phone (plus optional company and note) to demo_requests. */
export function DemoForm({ product, buttonClassName, className, initialMessage }: { product: string; buttonClassName?: string; className?: string; initialMessage?: string }) {
  const [f, setF] = useState<Fields>({ ...EMPTY, message: initialMessage || '' })
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  // Our own copy is saved once, so retrying after a Lead Hub error doesn't create duplicates
  const savedLocally = useRef(false)
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')
  const set = (k: keyof Fields) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); if (errors[k]) setErrors({ ...errors, [k]: undefined }) }
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError('')
    const found = check(f, consent)
    setErrors(found)
    if (Object.keys(found).length) return
    if (f.website.trim()) { setState('sent'); return } // honeypot: bots fill every field
    setState('sending')
    if (!savedLocally.current) {
      try { await api('/demo-requests', { method: 'POST', body: { ...f, page: window.location.href } }); savedLocally.current = true }
      catch (err) { console.error('[demo] could not save the request on our server:', err) }
    }
    try {
      await sendToLeadHub({ name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), company: f.company.trim() || undefined, message: f.message.trim() || undefined, consent })
      setState('sent')
    } catch (err) {
      // Lead Hub is the main inbox; if it failed but our own copy is saved, the lead still isn't lost
      setError((err as Error).message); setState('idle')
    }
  }
  if (state === 'sent') return (
    <div className={cn('grid place-items-center rounded-[28px] border border-border bg-card p-10 text-center', className)} role="status">
      <CircleCheck className="size-11 text-emerald-600" />
      <h2 className="mt-4 text-2xl font-semibold">Thanks, {f.name.split(' ')[0]}!</h2>
      <p className="mt-2 max-w-sm text-muted-foreground">Your demo request for {product} is in. We’ll contact you at {f.email} or {f.phone} within one working day.</p>
    </div>
  )
  const input = (bad?: string) => cn('h-11 w-full rounded-xl border bg-background px-3.5 text-[15px] outline-none transition focus:ring-4', bad ? 'border-red-500 focus:ring-red-500/15' : 'border-input focus:border-foreground/40 focus:ring-foreground/10')
  return (
    <form onSubmit={submit} noValidate className={cn('flex flex-col gap-4 rounded-[28px] border border-border bg-card p-6 shadow-sm md:p-8', className)} aria-label={`Request a ${product} demo`}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="name" error={errors.name} label="Full name"><input name="name" value={f.name} onChange={set('name')} autoComplete="name" aria-invalid={!!errors.name} aria-describedby={errors.name ? 'demo-name-err' : undefined} className={input(errors.name)} /></Field>
        <Field id="email" error={errors.email} label="Work email"><input name="email" type="email" value={f.email} onChange={set('email')} autoComplete="email" aria-invalid={!!errors.email} aria-describedby={errors.email ? 'demo-email-err' : undefined} className={input(errors.email)} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="phone" error={errors.phone} label="Phone number"><input name="phone" type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="+91 98765 43210" autoComplete="tel" aria-invalid={!!errors.phone} aria-describedby={errors.phone ? 'demo-phone-err' : undefined} className={input(errors.phone)} /></Field>
        <Field id="company" error={errors.company} label="Company (optional)"><input name="company" value={f.company} onChange={set('company')} autoComplete="organization" className={input()} /></Field>
      </div>
      <Field id="message" error={errors.message} label="What would you like to see? (optional)"><textarea name="message" value={f.message} onChange={set('message')} rows={3} className={cn(input(), 'h-auto py-2.5')} /></Field>
      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="consent" checked={consent} onChange={(e) => { setConsent(e.target.checked); if (errors.consent) setErrors({ ...errors, consent: undefined }) }} aria-invalid={!!errors.consent} aria-describedby={errors.consent ? 'demo-consent-err' : undefined} className="mt-0.5 size-4 shrink-0 accent-current" required />
        <span>I agree to be contacted about my demo request{errors.consent && <span id="demo-consent-err" className="mt-1 block text-[13px] text-red-600">{errors.consent}</span>}</span>
      </label>
      {/* Honeypot: hidden from people, filled in by bots */}
      <input name="website" value={f.website} onChange={set('website')} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px opacity-0" />
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={state === 'sending'} className={cn('inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-base font-medium disabled:opacity-60', buttonClassName || 'bg-foreground text-background hover:opacity-90')}>
        {state === 'sending' ? <><Loader2 className="size-4 animate-spin" />Sending…</> : 'Request my demo'}
      </button>
      <p className="text-center text-xs text-muted-foreground">We only use these details to arrange your demo.</p>
    </form>
  )
}
