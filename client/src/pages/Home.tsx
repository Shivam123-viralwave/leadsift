import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, FileSpreadsheet, IdCard, Search, Sparkles, Target } from 'lucide-react'
import { cn } from '@/lib/utils'
import { HeroScene } from '@/components/site/HeroScene'
import { TableMock, ImportVisual, QualifyVisual, ResearchVisual, OutreachVisual } from '@/components/site/Mocks'
import { FAQ, saveIcpDraft } from '@/data/site'
import { FaqList } from '@/components/site/FaqList'

const TABS = [
  { id: 'import', label: 'Import LinkedIn leads' },
  { id: 'criteria', label: 'Define your ICP' },
  { id: 'score', label: 'Score every lead' },
  { id: 'research', label: 'Research companies' },
  { id: 'outreach', label: 'Draft outreach' },
]

const SOURCES = [
  [IdCard, 'LinkedIn connections export'], [FileSpreadsheet, 'CRM contact exports'], [Building2, 'Company & account lists'], [FileSpreadsheet, 'Spreadsheets saved as CSV'], [Target, 'Event & webinar sign-ups'], [Search, 'Profiles you add by hand'],
] as const

const SECTIONS = [
  { id: 'import', tag: 'Import', tone: 'blue', a: 'Bring in leads from', b: 'LinkedIn and your database', text: 'Upload your LinkedIn connections export or any CSV from your CRM. Leadsift finds the header row, maps the columns, removes duplicates and links every person to a company record.', points: ['Recognises LinkedIn’s Connections.csv automatically', 'Keeps every extra column for later', 'Builds one company database across all your lists'], Visual: ImportVisual },
  { id: 'qualify', tag: 'Qualify', tone: 'orange', a: 'Score every lead against', b: 'your exact criteria', text: 'Write your ideal customer profile once: titles, seniority, industries, headcount, regions and hard exclusions. Every lead gets a 0–100 score with a pass or fail for each rule, so you can see why.', points: ['Qualified, review and disqualified buckets', 'Change a rule and every table rescores', 'Override any verdict by hand'], Visual: QualifyVisual },
  { id: 'research', tag: 'Research', tone: 'lime', a: 'Let AI read the company', b: 'before you do', text: 'For leads that need a closer look, Leadsift reads the company’s public homepage and asks AI to judge the fit against your ICP, with reasons and the facts that are still missing.', points: ['Verdicts explain themselves in plain words', 'Says “unknown” instead of guessing', 'Runs in the background across a whole table'], Visual: ResearchVisual },
  { id: 'outreach', tag: 'Outreach', tone: 'violet', a: 'Write the first message,', b: 'then track the reply', text: 'Draft a LinkedIn connection note or a cold email from the lead’s real details, or fill one of your templates. Copy it, send it from your own account and move the lead through your pipeline.', points: ['Notes kept under LinkedIn’s 300-character limit', 'Templates with {{first_name}} and {{company}}', 'Pipeline from to-contact to meeting booked'], Visual: OutreachVisual },
] as const

const TONE = {
  blue: { bg: 'bg-blue-soft', pill: 'bg-blue text-white', ring: 'bg-blue/20', accent: 'text-blue', deep: 'text-blue-deep', art: 'from-[#DCE7FF] to-[#F3F7FF]' },
  orange: { bg: 'bg-orange-soft', pill: 'bg-orange text-white', ring: 'bg-orange/20', accent: 'text-orange', deep: 'text-orange-deep', art: 'from-[#FFE1D3] to-[#FFF6F1]' },
  lime: { bg: 'bg-lime-soft', pill: 'bg-lime-deep text-lime', ring: 'bg-lime/50', accent: 'text-[#6E8412]', deep: 'text-lime-deep', art: 'from-[#ECF7C2] to-[#FAFDEE]' },
  violet: { bg: 'bg-violet-soft', pill: 'bg-violet text-white', ring: 'bg-violet/20', accent: 'text-violet', deep: 'text-violet-deep', art: 'from-[#E6DEFF] to-[#F8F5FF]' },
} as const

const HOW = [
  ['01', 'Import', 'Upload a LinkedIn export or CSV, or add a profile by hand.'],
  ['02', 'Describe your ICP', 'Pick the titles, seniority, industries, size and regions that fit.'],
  ['03', 'Qualify', 'Rules score every lead at once. AI takes a closer look where you want it.'],
  ['04', 'Reach out', 'Draft the message, send it yourself and track replies in the pipeline.'],
]

export default function Home() {
  const [tab, setTab] = useState('import')
  return (
    <>
      <section className="px-3 pt-4 sm:px-5">
        <HeroScene />
        <div className="mx-auto grid max-w-7xl gap-8 px-2 pb-6 pt-10 sm:px-6 md:grid-cols-[1.3fr_1fr] md:items-end md:pt-14">
          <h1 className="animate-rise text-[clamp(2.6rem,6.4vw,5.4rem)] font-semibold leading-[0.95]">Qualify every lead before you reach out</h1>
          <div className="animate-rise [animation-delay:.1s]">
            <p className="max-w-md text-lg text-muted-foreground">Import leads from LinkedIn and your company database, score them against your ideal customer profile and write to the ones that fit.</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link to="/register" className="inline-flex h-11 items-center gap-2 rounded-xl bg-ink px-5 text-sm font-medium text-white hover:bg-ink/85">Start free <ArrowRight className="size-4" /></Link>
              <Link to="/demo" className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-white px-5 text-sm font-medium hover:bg-secondary">Book a demo</Link>
              <Link to="/#how" className="inline-flex h-11 items-center gap-2 rounded-xl bg-lime px-5 text-sm font-medium text-lime-deep hover:brightness-95">See how it works <ArrowRight className="size-4" /></Link>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">No credit card. Bring your own CSV.</p>
          </div>
        </div>
      </section>

      {/* Sources strip, in place of a logo wall */}
      <section aria-label="Works with" className="mx-auto mt-8 max-w-6xl px-3 sm:px-5">
        <div className="rounded-[28px] bg-cream px-4 py-6 sm:px-8">
          <p className="text-center text-sm text-muted-foreground">Works with the lead data you already have</p>
          <div className="mt-4 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]">
            <div className="flex w-max animate-marquee gap-3">
              {[...SOURCES, ...SOURCES].map(([Icon, label], i) => (
                <span key={i} className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-medium"><Icon className="size-4 text-muted-foreground" />{label}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Product: use-case tabs over the table */}
      <section id="product" className="mx-auto mt-28 max-w-6xl scroll-mt-24 px-3 sm:px-5">
        <h2 className="text-center text-[clamp(2.2rem,5vw,4rem)] font-semibold leading-[1]">Sales teams sort leads<br />on Leadsift</h2>
        <p className="mt-5 text-center text-lg text-muted-foreground">One table for every list, scored against the customer you actually want.</p>
        <div role="tablist" aria-label="Use cases" className="no-scrollbar mx-auto mt-8 flex max-w-full gap-2 overflow-x-auto px-1 pb-1 sm:justify-center">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn('flex-none rounded-xl px-4 py-2 text-sm font-medium transition-colors', tab === t.id ? 'bg-ink text-white' : 'bg-secondary text-foreground/80 hover:bg-[#E9E6DF]')}>{t.label}</button>
          ))}
        </div>
        <div className="mt-8" role="tabpanel" aria-label={TABS.find((t) => t.id === tab)?.label}><TableMock focus={tab} /></div>
        <p className="mt-3 text-center text-xs text-muted-foreground">Illustration with example data.</p>
      </section>

      <IcpPrompt />

      {/* Four stacked colour sections */}
      <section id="how-sections" className="mx-auto mt-24 max-w-6xl px-3 sm:px-5">
        {SECTIONS.map((s, i) => {
          const t = TONE[s.tone]
          return (
            <article key={s.id} id={s.id} className={cn('relative grid scroll-mt-24 gap-6 overflow-hidden rounded-[32px] p-5 sm:p-8 md:sticky md:grid-cols-2 md:p-10', t.bg, i > 0 && 'mt-6')} style={{ top: `${88 + i * 18}px` }}>
              <div className="flex flex-col">
                <span className="inline-flex w-fit items-center gap-1">
                  <span className={cn('rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em]', t.pill)}>{s.tag}</span>
                  <span className={cn('size-5 rounded-full', t.ring)} /><span className={cn('size-4 rounded-full opacity-60', t.ring)} />
                </span>
                <h2 className={cn('mt-5 text-[clamp(2rem,4.2vw,3.25rem)] font-semibold leading-[1.02]', t.deep)}>{s.a}<br /><span className={t.accent}>{s.b}</span></h2>
                <p className="mt-5 max-w-md text-[15px] leading-relaxed text-foreground/80">{s.text}</p>
                <ul className="mt-6 space-y-2.5 md:mt-auto md:pt-10">
                  {s.points.map((p) => <li key={p} className="flex items-start gap-2.5 text-sm"><span className={cn('mt-1.5 size-1.5 flex-none rounded-full', t.pill.split(' ')[0])} />{p}</li>)}
                </ul>
                <Link to="/register" className="mt-8 inline-flex h-10 w-fit items-center gap-2 rounded-xl bg-white px-4 text-sm font-medium shadow-sm hover:bg-white/80">Start free <ArrowRight className="size-4" /></Link>
              </div>
              <div className={cn('grid min-h-[340px] place-items-center rounded-[24px] bg-gradient-to-b p-5 sm:p-8', t.art)}><s.Visual /></div>
            </article>
          )
        })}
      </section>

      <section id="how" className="mx-auto mt-28 max-w-6xl scroll-mt-24 px-5">
        <h2 className="text-[clamp(2rem,4.6vw,3.5rem)] font-semibold leading-[1]">From a raw export to a<br />shortlist in four steps</h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-4">
          {HOW.map(([n, t, d]) => (
            <li key={n} className="rounded-3xl border border-border p-6">
              <span className="font-heading text-sm font-semibold text-muted-foreground tabular">{n}</span>
              <h3 className="mt-8 text-xl font-semibold">{t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="faq" className="mx-auto mt-28 grid max-w-6xl scroll-mt-24 gap-10 px-5 md:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="text-[clamp(2rem,4.6vw,3.5rem)] font-semibold leading-[1]">Questions</h2>
          <p className="mt-4 text-muted-foreground">How importing, scoring and outreach work in Leadsift.</p>
        </div>
        <FaqList items={FAQ} />
      </section>

      <section className="mx-auto mt-28 max-w-6xl px-3 sm:px-5">
        <div className="relative overflow-hidden rounded-[32px] bg-ink px-6 py-16 text-center text-white sm:py-20">
          <div className="absolute inset-x-0 -bottom-24 mx-auto h-48 w-[80%] rounded-[50%] bg-lime/30 blur-3xl" aria-hidden />
          <h2 className="relative text-[clamp(2rem,5vw,4rem)] font-semibold leading-[1]">Stop writing to the<br />wrong people</h2>
          <p className="relative mx-auto mt-5 max-w-md text-white/70">Start free. Import a list and see which leads fit in a few minutes.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/register" className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-medium text-ink hover:bg-white/85">Start free <ArrowRight className="size-4" /></Link>
            <Link to="/demo" className="inline-flex h-11 items-center gap-2 rounded-xl bg-lime px-5 text-sm font-medium text-lime-deep hover:brightness-95">Book a demo</Link>
          </div>
        </div>
      </section>
    </>
  )
}

const EXAMPLES = ['Heads of sales at B2B software companies with 50–500 people in India', 'Founders of D2C brands doing ₹5 Cr+ who sell on their own website', 'IT directors at hospitals and clinics in the UK']

function IcpPrompt() {
  const [text, setText] = useState('')
  const nav = useNavigate()
  const go = () => { saveIcpDraft(text.trim()); nav('/register?from=icp') }
  return (
    <section id="icp" className="mx-auto mt-28 max-w-3xl scroll-mt-24 px-5">
      <h2 className="text-center text-[clamp(2rem,4.6vw,3.5rem)] font-semibold leading-[1]">Who is your ideal customer?</h2>
      <form className="mt-8" onSubmit={(e) => { e.preventDefault(); if (text.trim()) go() }}>
        <label htmlFor="icp-text" className="sr-only">Describe your ideal customer</label>
        <textarea id="icp-text" value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={1500} placeholder="Describe them in a sentence, e.g. heads of sales at B2B software companies with 50–500 people…" className="w-full resize-none rounded-3xl border border-border bg-white p-5 text-base shadow-[0_10px_30px_-20px_rgba(0,0,0,.3)] outline-none placeholder:text-muted-foreground/70 focus:border-ink/30" />
        <div className="mx-auto -mt-3 flex max-w-[94%] flex-wrap items-center gap-2 rounded-b-2xl bg-cream px-3 pb-3 pt-6">
          {EXAMPLES.map((e) => <button key={e} type="button" onClick={() => setText(e)} className="max-w-full truncate rounded-xl border border-border bg-white px-3 py-1.5 text-left text-xs font-medium hover:bg-secondary">{e}</button>)}
          <button type="submit" disabled={!text.trim()} aria-label="Start with this profile" className="ml-auto grid size-10 place-items-center rounded-xl bg-ink text-white disabled:opacity-40"><ArrowRight className="size-4" /></button>
        </div>
      </form>
      <p className="mt-3 text-center text-xs text-muted-foreground">We’ll carry this into your first ideal customer profile after you sign up. <Sparkles className="inline size-3" /></p>
    </section>
  )
}

