import { Link } from 'react-router-dom'
import { Check, Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PLANS, FAQ } from '@/data/site'
import { FaqList } from '@/components/site/FaqList'

export default function Pricing() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-16">
      <h1 className="text-center text-[clamp(2.6rem,6vw,4.8rem)] font-semibold leading-[0.95]">Simple pricing</h1>
      <p className="mx-auto mt-5 max-w-lg text-center text-lg text-muted-foreground">Start free with rule scoring. Upgrade when you want AI to research and qualify leads for you.</p>
      <div className="mx-auto mt-6 flex max-w-xl items-start gap-2 rounded-2xl bg-blue-soft p-4 text-sm text-blue-deep">
        <Info className="mt-0.5 size-4 flex-none" />
        <p>Billing isn’t switched on yet, so every account can use every feature for now. AI features need the server’s Anthropic API key to be set.</p>
      </div>
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => (
          <div key={p.id} className={cn('flex flex-col rounded-[28px] border p-7', 'popular' in p && p.popular ? 'border-ink bg-ink text-white' : 'border-border bg-white')}>
            <div className="flex items-center justify-between"><h2 className="text-2xl font-semibold">{p.name}</h2>{'popular' in p && p.popular && <span className="rounded-full bg-lime px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-lime-deep">Most popular</span>}</div>
            <p className={cn('mt-1 text-sm', 'popular' in p && p.popular ? 'text-white/70' : 'text-muted-foreground')}>{p.note}</p>
            <p className="mt-8 font-heading text-5xl font-semibold tracking-tight">{p.price == null ? 'Let’s talk' : p.price === 0 ? '₹0' : `₹${p.price.toLocaleString('en-IN')}`}{p.price ? <span className={cn('ml-1 font-sans text-base font-normal', 'popular' in p && p.popular ? 'text-white/70' : 'text-muted-foreground')}>/ month</span> : null}</p>
            <ul className="mt-8 space-y-3 text-sm">{p.features.map((f) => <li key={f} className="flex gap-2.5"><Check className="mt-0.5 size-4 flex-none text-lime" />{f}</li>)}</ul>
            <Link to="/register" className={cn('mt-auto inline-flex h-11 items-center justify-center rounded-xl px-5 pt-0 text-sm font-medium', 'popular' in p && p.popular ? 'bg-white text-ink hover:bg-white/85' : 'bg-ink text-white hover:bg-ink/85')} style={{ marginTop: '2.5rem' }}>{p.price == null ? 'Start free, then contact us' : 'Start free'}</Link>
          </div>
        ))}
      </div>
      <section className="mt-24 grid gap-10 md:grid-cols-[1fr_1.4fr]">
        <h2 className="text-[clamp(2rem,4.6vw,3.5rem)] font-semibold leading-[1]">Questions</h2>
        <FaqList items={FAQ} />
      </section>
    </div>
  )
}
