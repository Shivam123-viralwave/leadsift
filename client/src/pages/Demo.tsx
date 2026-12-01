import { Check, Filter, Sparkles, Target } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { DemoForm } from '@/components/site/DemoForm'

const POINTS = [
  [Target, 'Score your own lead list against your ideal customer profile, live'],
  [Filter, 'See how LinkedIn exports and company data are cleaned and qualified'],
  [Sparkles, 'AI research and first-message drafts for your best-fit leads'],
] as const

export default function Demo() {
  const about = useSearchParams()[0].get('about')?.slice(0, 1500)
  return (
    <section className="py-16 md:py-24">
      <div className="mx-auto grid max-w-7xl items-start gap-14 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h1 className="text-[clamp(2.5rem,5vw,4rem)] font-semibold leading-[1.02]">Request a demo</h1>
          <p className="mt-6 max-w-md text-lg text-muted-foreground">Leave your details and we’ll walk you through qualifying leads with Leadsift on a short call.</p>
          <ul className="mt-8 space-y-4">
            {POINTS.map(([Icon, t]) => <li key={t} className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-soft text-blue-deep"><Icon className="size-[18px]" /></span><span className="pt-1.5">{t}</span></li>)}
          </ul>
          <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground"><Check className="size-4 text-ok" />Free, about 20 minutes</p>
        </div>
        <DemoForm product="Leadsift" buttonClassName="bg-ink text-white hover:bg-ink/85" initialMessage={about ? `My ideal customer: ${about}` : undefined} />
      </div>
    </section>
  )
}
