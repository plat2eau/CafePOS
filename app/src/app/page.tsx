import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import DatabaseStatus from '@/components/DatabaseStatus'
import { platformBranding } from '@/lib/platform-branding'

const links = [
  {
    href: '/table/1',
    title: 'Guest Flow',
    description: 'Verify a guest, fetch the menu, and place orders for a table.'
  },
  {
    href: '/table/1/orders',
    title: 'Guest Order History',
    description: 'Review prior orders for the current active table session.'
  },
  {
    href: '/admin/login',
    title: 'Admin Login',
    description: `Staff login backed by the ${platformBranding.appName} service.`
  },
  {
    href: '/admin/orders',
    title: 'Daily Orders',
    description: 'List active, processed, table, and out orders.'
  }
]

export default function HomePage() {
  return (
    <main>
      <section className="hero heroShell">
        <div className="heroHeader">
          <p className="eyebrow">Fresh Start</p>
          <h1>{platformBranding.appName}</h1>
          <p className="lead">
            {platformBranding.tagline} Run QR orders, staff workflows, tabs, receipts, and
            settlements from one responsive workspace.
          </p>
          <div className="metaPillRow">
            <Badge variant="meta">Responsive-first layout</Badge>
            <Badge variant="meta">Next.js app router</Badge>
            <Badge variant="meta">Fastify + Postgres backend</Badge>
          </div>
        </div>

        <div className="buttonRow">
          <Button asChild size="form" className="md:w-auto">
            <Link href="/table/1">Open guest flow</Link>
          </Button>
          <Button asChild variant="secondary" size="form" className="md:w-auto">
            <Link href="/admin/login" prefetch={false}>Open admin flow</Link>
          </Button>
        </div>

        <div className="grid">
          <DatabaseStatus />
          {links.map((link) => (
            <Card
              asChild
              key={link.href}
              className="flex flex-col gap-3 rounded-[18px] border-border bg-card p-[clamp(18px,2.8vw,24px)] shadow-none transition-[transform,box-shadow,border-color] hover:-translate-y-[2px] hover:border-[rgb(var(--accent-rgb)/0.35)] hover:shadow-[0_16px_32px_rgb(var(--shadow-rgb)/0.08)] [&_p]:leading-6 [&_p]:text-[var(--muted)]"
            >
              <Link href={link.href} prefetch={link.href.startsWith('/admin') ? false : undefined}>
                <p className="eyebrow">Route</p>
                <h2>{link.title}</h2>
                <p>{link.description}</p>
              </Link>
            </Card>
          ))}
        </div>
      </section>
    </main>
  )
}
