import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/lib/auth'
import { Logo } from './Logo'

const NAV = [
  { to: '/#product', label: 'Product' },
  { to: '/#how', label: 'How it works' },
  { to: '/#criteria', label: 'Use cases' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/#faq', label: 'FAQ' },
]

export function Header() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = '' } }, [open])
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 rounded-2xl border border-border/70 bg-white/90 px-4 shadow-[0_1px_2px_rgba(0,0,0,.04),0_8px_24px_-12px_rgba(0,0,0,.12)] backdrop-blur sm:px-5">
        <Link to="/" aria-label="Leadsift home" onClick={() => setOpen(false)}><Logo /></Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className="rounded-lg px-3 py-1.5 text-sm font-medium text-foreground/80 transition-colors hover:bg-secondary hover:text-foreground">{n.label}</NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <Link to="/demo" className="hidden h-9 items-center rounded-xl bg-secondary px-4 text-sm font-medium hover:bg-[#E9E6DF] md:inline-flex">Book a demo</Link>
              <Link to="/app" className="inline-flex h-9 items-center rounded-xl bg-ink px-4 text-sm font-medium text-white hover:bg-ink/85">Open app</Link>
            </>
          ) : (
            <>
              <Link to="/login" className="hidden rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-secondary sm:inline-flex">Log in</Link>
              <Link to="/demo" className="hidden h-9 items-center rounded-xl bg-secondary px-4 text-sm font-medium hover:bg-[#E9E6DF] md:inline-flex">Book a demo</Link>
              <Link to="/register" className="inline-flex h-9 items-center rounded-xl bg-ink px-4 text-sm font-medium text-white hover:bg-ink/85">Start free</Link>
            </>
          )}
          <button type="button" className="grid size-9 place-items-center rounded-lg hover:bg-secondary lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      <div className={cn('fixed inset-x-3 top-[4.75rem] z-40 rounded-2xl border border-border bg-white p-3 shadow-xl lg:hidden', open ? 'block' : 'hidden')}>
        <nav aria-label="Mobile" className="flex flex-col">
          {NAV.map((n) => <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base font-medium hover:bg-secondary">{n.label}</Link>)}
          <Link to="/demo" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base font-medium hover:bg-secondary">Book a demo</Link>
          {!user && <Link to="/login" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base font-medium hover:bg-secondary">Log in</Link>}
        </nav>
      </div>
    </header>
  )
}
