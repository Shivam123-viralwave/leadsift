import { cn } from '@/lib/utils'

// Three bars narrowing from blue to lime: many leads in, few qualified out.
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-7', className)}>
      <rect width="32" height="32" rx="8" fill="var(--ink)" />
      <rect x="6" y="8" width="20" height="4" rx="2" fill="var(--blue)" />
      <rect x="9" y="14" width="14" height="4" rx="2" fill="var(--orange)" />
      <rect x="12" y="20" width="8" height="4" rx="2" fill="var(--lime)" />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark />
      <span className="font-heading text-[1.35rem] font-semibold tracking-[-0.04em]">leadsift</span>
    </span>
  )
}
