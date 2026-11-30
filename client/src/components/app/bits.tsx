import { useState, type ReactNode, type SelectHTMLAttributes } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { STATUS } from '@/lib/format'
import type { Status } from '@/lib/api'

export function StatusBadge({ s, locked, className }: { s: Status; locked?: boolean; className?: string }) {
  const m = STATUS[s]
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold', m.cls, className)} title={locked ? 'Set by hand' : undefined}>
      <span className={cn('size-1.5 rounded-full', m.dot)} />{m.label}{locked && <span className="font-normal opacity-70">· manual</span>}
    </span>
  )
}

export function Score({ n, size = 'sm' }: { n: number | null; size?: 'sm' | 'lg' }) {
  if (n == null) return <span className="text-muted-foreground">—</span>
  const c = n >= 70 ? 'var(--ok)' : n >= 40 ? 'var(--warn)' : 'var(--bad)'
  const big = size === 'lg'
  return (
    <span className="inline-flex items-center gap-1.5 tabular" aria-label={`Score ${n} of 100`}>
      <svg viewBox="0 0 20 20" className={cn('-rotate-90', big ? 'size-10' : 'size-4')} aria-hidden>
        <circle cx="10" cy="10" r="8" fill="none" stroke="var(--border)" strokeWidth={big ? 2.2 : 3} />
        <circle cx="10" cy="10" r="8" fill="none" stroke={c} strokeWidth={big ? 2.2 : 3} strokeDasharray={`${(n / 100) * 50.3} 50.3`} strokeLinecap="round" />
      </svg>
      <span className={cn('font-semibold', big && 'font-heading text-3xl tracking-tight')}>{n}</span>
    </span>
  )
}

export function PageHeader({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold sm:text-4xl">{title}</h1>
        {sub && <p className="mt-1.5 text-muted-foreground">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

export function Empty({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-input bg-cream/50 px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-white text-muted-foreground shadow-sm [&_svg]:size-5">{icon}</span>
      <h2 className="mt-4 text-xl font-semibold">{title}</h2>
      {children && <div className="mt-1.5 max-w-md text-sm text-muted-foreground">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function NativeSelect({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={cn('relative inline-flex', className)}>
      <select {...p} className="h-9 w-full appearance-none rounded-lg border border-input bg-white pl-3 pr-8 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-50">{children}</select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    </span>
  )
}

// Keyword list editor: type and press Enter or comma
export function ChipInput({ id, value, onChange, placeholder, tone = 'bg-secondary' }: { id?: string; value: string[]; onChange: (v: string[]) => void; placeholder?: string; tone?: string }) {
  const [text, setText] = useState('')
  const add = (raw: string) => {
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean)
    const next = [...value]
    for (const p of parts) if (!next.some((v) => v.toLowerCase() === p.toLowerCase())) next.push(p.slice(0, 80))
    onChange(next.slice(0, 50)); setText('')
  }
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-input bg-white p-1.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30">
      {value.map((v) => (
        <span key={v} className={cn('inline-flex items-center gap-1 rounded-lg py-1 pl-2.5 pr-1 text-sm', tone)}>
          {v}<button type="button" onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`Remove ${v}`} className="grid size-5 place-items-center rounded hover:bg-black/10"><X className="size-3" /></button>
        </span>
      ))}
      <input id={id} value={text} onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setText(e.target.value))}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (text.trim()) add(text) } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1)) }}
        onBlur={() => text.trim() && add(text)} placeholder={value.length ? '' : placeholder} className="min-w-32 flex-1 bg-transparent px-1.5 py-1 text-sm outline-none placeholder:text-muted-foreground/70" />
    </div>
  )
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className={cn('rounded-2xl border border-border p-4', tone)}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 font-heading text-3xl font-semibold tracking-tight tabular">{value}</p>
    </div>
  )
}
