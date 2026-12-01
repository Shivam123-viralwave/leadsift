import { lazy, Suspense, useEffect } from 'react'
import { Link, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Header } from '@/components/site/Header'
import { Footer } from '@/components/site/Footer'
import { AppShell } from '@/components/app/AppShell'
import Home from '@/pages/Home'
const Pricing = lazy(() => import('@/pages/Pricing'))
const Demo = lazy(() => import('@/pages/Demo'))
const Auth = lazy(() => import('@/pages/Auth'))
const Overview = lazy(() => import('@/pages/app/Overview'))
const Tables = lazy(() => import('@/pages/app/Tables'))
const TableView = lazy(() => import('@/pages/app/TableView'))
const Icps = lazy(() => import('@/pages/app/Icps'))
const IcpEdit = lazy(() => import('@/pages/app/Icps').then((m) => ({ default: m.IcpEdit })))
const Companies = lazy(() => import('@/pages/app/Companies'))
const Outreach = lazy(() => import('@/pages/app/Outreach'))
const Templates = lazy(() => import('@/pages/app/Templates'))
const Settings = lazy(() => import('@/pages/app/Settings'))

function SiteShell() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) { requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView()); return }
    window.scrollTo(0, 0)
  }, [pathname, hash])
  return (
    <div className="min-h-screen bg-background">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <Header />
      <main id="main"><Suspense fallback={<div className="min-h-[60vh]" />}><Outlet /></Suspense></main>
      <Footer />
    </div>
  )
}

function NotFound() {
  return (
    <div className="mx-auto max-w-md px-5 py-32 text-center">
      <h1 className="text-5xl font-semibold">Page not found</h1>
      <p className="mt-3 text-muted-foreground">That link doesn’t go anywhere.</p>
      <Link to="/" className="mt-6 inline-flex h-10 items-center rounded-xl bg-ink px-4 text-sm font-medium text-white">Go home</Link>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<SiteShell />}>
        <Route index element={<Home />} />
        <Route path="pricing" element={<Pricing />} />
        <Route path="demo" element={<Demo />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="login" element={<Suspense><Auth mode="login" /></Suspense>} />
      <Route path="register" element={<Suspense><Auth mode="register" /></Suspense>} />
      <Route path="app" element={<AppShell />}>
        <Route index element={<Overview />} />
        <Route path="tables" element={<Tables />} />
        <Route path="tables/:id" element={<TableView />} />
        <Route path="icps" element={<Icps />} />
        <Route path="icps/new" element={<IcpEdit />} />
        <Route path="icps/:id" element={<IcpEdit key="edit" />} />
        <Route path="companies" element={<Companies />} />
        <Route path="outreach" element={<Outreach />} />
        <Route path="templates" element={<Templates />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
