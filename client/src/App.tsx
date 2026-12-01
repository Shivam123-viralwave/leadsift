import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Link, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Header } from '@/components/site/Header'
import { Footer } from '@/components/site/Footer'
import Home from '@/pages/Home'
const Pricing = lazy(() => import('@/pages/Pricing'))
const Demo = lazy(() => import('@/pages/Demo'))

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
      {/* Sign-in is closed: the site is demo-only */}
      <Route path="login" element={<Navigate to="/demo" replace />} />
      <Route path="register" element={<Navigate to="/demo" replace />} />
      <Route path="app/*" element={<Navigate to="/demo" replace />} />
    </Routes>
  )
}
