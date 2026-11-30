import { Link } from 'react-router-dom'
import { Logo } from './Logo'

const COLS = [
  { title: 'Product', links: [['Lead tables', '/#product'], ['Ideal customer profiles', '/#criteria'], ['Company database', '/#research'], ['AI qualification', '/#qualify'], ['Outreach pipeline', '/#outreach']] },
  { title: 'Use cases', links: [['Qualify LinkedIn connections', '/#import'], ['Score inbound sign-ups', '/#criteria'], ['Clean a purchased list', '/#criteria'], ['Prep for outbound', '/#outreach']] },
  { title: 'Resources', links: [['How it works', '/#how'], ['FAQ', '/#faq'], ['Pricing', '/pricing']] },
  { title: 'Account', links: [['Start free', '/register'], ['Log in', '/login']] },
]

export function Footer() {
  return (
    <footer className="mt-24 border-t border-border bg-cream">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.3fr_repeat(4,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">Import leads, qualify them against your ideal customer profile and reach out only to the ones that fit.</p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{c.title}</h3>
            <ul className="mt-4 space-y-2.5">
              {c.links.map(([label, to]) => <li key={label}><Link to={to} className="text-sm hover:underline">{label}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-muted-foreground sm:px-8">
          <p>© {new Date().getFullYear()} Leadsift</p>
          <p>Leadsift is not affiliated with LinkedIn. Import only data you have the right to use.</p>
        </div>
      </div>
    </footer>
  )
}
