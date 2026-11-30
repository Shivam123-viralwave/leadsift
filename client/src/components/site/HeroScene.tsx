// Hero illustration: a stream of leads passes through the ICP "sieve" and lands in three bins.
// Example names are fictional.
import { Check, CircleHelp, X } from 'lucide-react'
import { cn } from '@/lib/utils'

const IN = [
  ['PN', 'Priya N.', 'VP Sales · Ledgerline'], ['MF', 'Marcus F.', 'RevOps · Shipyard'], ['AT', 'Aiko T.', 'AE · Brightdesk'], ['RV', 'Rahul V.', 'Founder · Chai & Co'],
  ['ER', 'Elena R.', 'Sales Dir. · Quanta'], ['TO', 'Tom O.', 'Sales Mgr · Northbeam'], ['SL', 'Sara L.', 'Student'], ['JK', 'Jae K.', 'CRO · Fieldwork'],
]
const TINT = ['bg-blue-soft text-blue-deep', 'bg-orange-soft text-orange-deep', 'bg-lime-soft text-lime-deep', 'bg-violet-soft text-violet-deep']

export function HeroScene() {
  return (
    <div className="relative mx-auto h-[420px] max-w-7xl overflow-hidden rounded-[32px] bg-[radial-gradient(120%_90%_at_50%_0%,#D7E5FF_0%,#EEF4FF_45%,#F7FBE3_100%)] sm:h-[480px]">
      {/* soft hills */}
      <svg viewBox="0 0 1200 200" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-40 w-full" aria-hidden>
        <path d="M0 120 C 200 60, 380 150, 600 100 S 1000 40, 1200 110 V200 H0Z" fill="#E4F3B8" />
        <path d="M0 160 C 260 110, 460 190, 720 150 S 1060 120, 1200 160 V200 H0Z" fill="#D2EA86" />
      </svg>

      <div className="relative grid h-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-3 sm:grid-cols-[1fr_auto_1fr] sm:gap-8 sm:px-10">
        {/* incoming stream */}
        <div className="relative hidden h-[86%] overflow-hidden sm:block [mask-image:linear-gradient(transparent,#000_15%,#000_85%,transparent)]" aria-hidden>
          <div className="animate-stream space-y-2.5">
            {[...IN, ...IN].map(([i, n, t], k) => (
              <div key={k} className="flex items-center gap-2.5 rounded-2xl border border-white bg-white/85 p-2.5 shadow-[0_8px_20px_-14px_rgba(27,42,107,.6)] sm:ml-auto sm:max-w-60" style={{ marginRight: `${(k % 3) * 10}px` }}>
                <span className={cn('grid size-8 flex-none place-items-center rounded-full text-[11px] font-bold', TINT[k % 4])}>{i}</span>
                <span className="min-w-0 leading-tight"><span className="block truncate text-[13px] font-semibold">{n}</span><span className="block truncate text-[11px] text-muted-foreground">{t}</span></span>
              </div>
            ))}
          </div>
        </div>

        {/* the sieve */}
        <div className="relative z-10 flex flex-col items-center">
          <div className="rounded-[28px] border border-white bg-white p-3 shadow-[0_30px_60px_-28px_rgba(27,42,107,.55)] sm:p-5">
            <p className="text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Your ICP</p>
            <div className="mt-3 grid gap-1.5">
              {[['Title', 'sales · revenue', 'bg-blue-soft text-blue-deep'], ['Seniority', 'manager → VP', 'bg-orange-soft text-orange-deep'], ['Industry', 'software', 'bg-lime-soft text-lime-deep'], ['Size', '20–500', 'bg-violet-soft text-violet-deep']].map(([k, v, c]) => (
                <span key={k} className={cn('flex w-36 items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[11px] sm:w-52 sm:gap-4 sm:px-3 sm:text-[12px]', c)}><span className="font-semibold">{k}</span><span className="truncate">{v}</span></span>
              ))}
            </div>
            {/* mesh */}
            <svg viewBox="0 0 200 26" className="mt-3 h-6 w-full" aria-hidden>
              {Array.from({ length: 21 }, (_, i) => <line key={i} x1={i * 10} y1="0" x2={i * 10} y2="26" stroke="var(--border)" strokeWidth="1.5" />)}
              {[6, 13, 20].map((y) => <line key={y} x1="0" y1={y} x2="200" y2={y} stroke="var(--border)" strokeWidth="1.5" />)}
            </svg>
          </div>
          <span className="mt-2 h-10 w-px bg-gradient-to-b from-ink/30 to-transparent" aria-hidden />
        </div>

        {/* bins */}
        <div className="flex h-full flex-col justify-center gap-3" aria-hidden>
          {[
            { label: 'Qualified', n: 412, cls: 'border-ok/25 bg-ok-soft text-ok', Icon: Check, people: ['PN', 'MF', 'ER'] },
            { label: 'Review', n: 186, cls: 'border-warn/25 bg-warn-soft text-warn', Icon: CircleHelp, people: ['AT', 'TO'] },
            { label: 'Disqualified', n: 686, cls: 'border-bad/25 bg-bad-soft text-bad', Icon: X, people: ['RV', 'SL'] },
          ].map((b, i) => (
            <div key={b.label} className={cn('animate-pop rounded-2xl border bg-white/90 p-3 shadow-[0_10px_26px_-18px_rgba(0,0,0,.4)] sm:max-w-64', b.cls)} style={{ animationDelay: `${0.3 + i * 0.15}s` }}>
              <div className="flex items-center gap-2"><b.Icon className="size-4" /><span className="hidden min-w-0 truncate text-sm font-semibold min-[420px]:inline">{b.label}</span><span className="ml-auto font-heading text-lg font-semibold tabular">{b.n}</span></div>
              <div className="mt-2 hidden -space-x-2 sm:flex">{b.people.map((p, k) => <span key={p} className={cn('grid size-7 place-items-center rounded-full border-2 border-white text-[10px] font-bold', TINT[(k + i) % 4])}>{p}</span>)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
