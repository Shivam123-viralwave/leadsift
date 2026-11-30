import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { Building2, FileText, House, LogOut, Menu, Send, Settings, Table2, Target, X } from 'lucide-react'
import { Suspense } from 'react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/lib/auth'
import { Logo } from '@/components/site/Logo'
import { Toaster } from '@/components/ui/sonner'

const NAV = [
  { to: '/app', label: 'Home', icon: House, end: true },
  { to: '/app/tables', label: 'Lead tables', icon: Table2 },
  { to: '/app/icps', label: 'Ideal customers', icon: Target },
  { to: '/app/companies', label: 'Companies', icon: Building2 },
  { to: '/app/outreach', label: 'Outreach', icon: Send },
  { to: '/app/templates', label: 'Templates', icon: FileText },
  { to: '/app/settings', label: 'Settings', icon: Settings },
]

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const { user, signOut } = useAuth()
  return (
    <div className="flex h-full flex-col">
      <Link to="/app" className="px-2 py-1" onClick={onNavigate} aria-label="Leadsift home"><Logo /></Link>
      <nav aria-label="App" className="mt-6 flex flex-col gap-0.5">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} onClick={onNavigate}
            className={({ isActive }) => cn('flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors', isActive ? 'bg-white text-foreground shadow-[0_1px_2px_rgba(0,0,0,.06)] ring-1 ring-border' : 'text-foreground/70 hover:bg-secondary hover:text-foreground')}>
            <n.icon className="size-4" />{n.label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto border-t border-border pt-3">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <span className="grid size-8 flex-none place-items-center rounded-full bg-blue-soft text-xs font-bold text-blue-deep">{user?.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()}</span>
          <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-sm font-medium">{user?.name}</span><span className="block truncate text-xs text-muted-foreground">{user?.email}</span></span>
          <button type="button" onClick={signOut} aria-label="Log out" title="Log out" className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"><LogOut className="size-4" /></button>
        </div>
      </div>
    </div>
  )
}

export function AppShell() {
  const { user, loading } = useAuth()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  if (loading) return <div className="grid min-h-screen place-items-center text-sm text-muted-foreground">Loading…</div>
  if (!user) return <Navigate to="/login" replace />
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-screen border-r border-border bg-sidebar p-4 lg:block"><Nav /></aside>
      <div className="flex items-center justify-between border-b border-border px-4 py-3 lg:hidden">
        <Link to="/app" aria-label="Leadsift home"><Logo /></Link>
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="grid size-9 place-items-center rounded-lg hover:bg-secondary"><Menu className="size-5" /></button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-black/30" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 bg-sidebar p-4 shadow-xl">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-3 grid size-9 place-items-center rounded-lg hover:bg-secondary"><X className="size-5" /></button>
            <Nav onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
      <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">
        <Suspense fallback={<div className="py-20 text-center text-sm text-muted-foreground">Loading…</div>}><Outlet /></Suspense>
      </main>
      <Toaster position="bottom-right" />
    </div>
  )
}
