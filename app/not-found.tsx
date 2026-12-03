import Link from 'next/link'
import { ArrowRight, Compass, PackageSearch } from 'lucide-react'
import SiteHeader from '@/components/SiteHeader'

const quickLinks = [
  { label: 'Browse suppliers', href: '/#suppliers' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Pricing', href: '/#pricing' },
]

export default function NotFound() {
  return (
    <div className='flex min-h-screen flex-col'>
      <SiteHeader />

      <main className='flex flex-1 items-center justify-center px-6 py-20'>
        <div className='mx-auto max-w-xl text-center'>
          <span className='inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary'>
            <Compass size={14} />
            404 — Page not found
          </span>

          <span className='mx-auto mt-8 grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-primary'>
            <PackageSearch size={30} />
          </span>

          <h1 className='mt-6 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl'>
            This page wandered off the supply chain.
          </h1>
          <p className='mx-auto mt-4 max-w-md text-base leading-7 text-muted'>
            We couldn&apos;t find what you were looking for. It may have moved,
            or the link might be out of date.
          </p>

          <div className='mt-8 flex flex-col justify-center gap-2 sm:flex-row'>
            <Link
              href='/#suppliers'
              className='inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90'
            >
              Browse suppliers
              <ArrowRight size={15} />
            </Link>
            <Link
              href='/'
              className='inline-flex items-center justify-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition hover:bg-surface'
            >
              Back to home
            </Link>
          </div>

          <div className='mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-border pt-6 text-sm'>
            {quickLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className='font-medium text-muted transition hover:text-primary'
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </main>

      <footer className='border-t border-border bg-surface'>
        <div className='mx-auto max-w-6xl px-6 py-8 text-sm text-muted'>
          © Sourcely. Sourcing made simple.
        </div>
      </footer>
    </div>
  )
}
