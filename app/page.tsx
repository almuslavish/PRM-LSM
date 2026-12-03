import { Suspense } from 'react'
import Link from 'next/link'
import {
  Check,
  CheckCircle2,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import SiteHeader from '@/components/SiteHeader'
import SupplierExplorer from '@/components/SupplierExplorer'
import { suppliers } from '@/lib/suppliers'

const steps = [
  {
    icon: Search,
    title: 'Search',
    body: 'Filter verified suppliers by category, country, lead time, MOQ, and certifications.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Compare',
    body: 'Line up to four suppliers side by side and instantly see who wins on each metric.',
  },
  {
    icon: CheckCircle2,
    title: 'Connect',
    body: 'Shortlist with confidence and reach out to the supplier that fits your business.',
  },
]

export default function Home() {
  return (
    <div className='flex min-h-screen flex-col'>
      <SiteHeader />

      <main className='flex-1'>
        <Suspense fallback={<div className='min-h-screen bg-background' />}>
          <SupplierExplorer suppliers={suppliers} />
        </Suspense>

        <section id='how-it-works' className='scroll-mt-24 border-t border-border bg-surface'>
          <div className='mx-auto max-w-7xl px-6 py-16 lg:py-20'>
            <div className='max-w-2xl'>
              <p className='text-sm font-semibold uppercase tracking-[0.2em] text-primary'>
                How it works
              </p>
              <h2 className='mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl'>
                From shortlist to supplier in three steps.
              </h2>
            </div>
            <ol className='mt-10 grid gap-6 md:grid-cols-3'>
              {steps.map(({ icon: Icon, title, body }, index) => (
                <li
                  key={title}
                  className='rounded-2xl border border-border bg-background p-6'
                >
                  <div className='flex items-center justify-between'>
                    <span className='grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary'>
                      <Icon size={22} />
                    </span>
                    <span className='text-sm font-semibold text-muted'>
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className='mt-5 text-lg font-semibold text-foreground'>{title}</h3>
                  <p className='mt-2 text-sm leading-6 text-muted'>{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id='pricing' className='scroll-mt-24 bg-primary'>
          <div className='mx-auto max-w-5xl px-6 py-16 text-center lg:py-20'>
            <p className='text-sm font-semibold uppercase tracking-[0.2em] text-accent'>
              Pricing
            </p>
            <h2 className='mt-3 text-3xl font-semibold tracking-tight text-primary-foreground sm:text-4xl'>
              Free to explore. Upgrade when you are ready to source.
            </h2>
            <p className='mx-auto mt-4 max-w-2xl text-base leading-7 text-white/70'>
              Browse and compare suppliers at no cost. Paid plans add RFQs,
              supplier messaging, and team collaboration.
            </p>

            <div className='mx-auto mt-8 grid max-w-3xl gap-4 text-left sm:grid-cols-2'>
              <div className='rounded-2xl border border-white/15 bg-white/5 p-6'>
                <h3 className='text-lg font-semibold text-primary-foreground'>Explorer</h3>
                <p className='mt-1 text-sm text-white/60'>For getting started</p>
                <p className='mt-4 text-3xl font-semibold text-primary-foreground'>
                  $0
                  <span className='text-sm font-normal text-white/60'> / forever</span>
                </p>
                <ul className='mt-4 space-y-2 text-sm text-white/75'>
                  <li className='flex items-center gap-2'>
                    <Check size={15} className='text-accent' /> Full supplier directory
                  </li>
                  <li className='flex items-center gap-2'>
                    <Check size={15} className='text-accent' /> Compare up to 4 suppliers
                  </li>
                  <li className='flex items-center gap-2'>
                    <Check size={15} className='text-accent' /> Verified supplier badges
                  </li>
                </ul>
                <Link
                  href='#suppliers'
                  className='mt-6 inline-flex w-full items-center justify-center rounded-full bg-primary-foreground px-4 py-2.5 text-sm font-semibold text-primary'
                >
                  Start browsing
                </Link>
              </div>

              <div className='rounded-2xl border border-accent/40 bg-white/5 p-6'>
                <div className='flex items-center justify-between'>
                  <h3 className='text-lg font-semibold text-primary-foreground'>Sourcing</h3>
                  <span className='rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground'>
                    Coming soon
                  </span>
                </div>
                <p className='mt-1 text-sm text-white/60'>For growing teams</p>
                <p className='mt-4 text-3xl font-semibold text-primary-foreground'>
                  $49
                  <span className='text-sm font-normal text-white/60'> / month</span>
                </p>
                <ul className='mt-4 space-y-2 text-sm text-white/75'>
                  <li className='flex items-center gap-2'>
                    <Check size={15} className='text-accent' /> Send RFQs to suppliers
                  </li>
                  <li className='flex items-center gap-2'>
                    <Check size={15} className='text-accent' /> Quote comparison
                  </li>
                  <li className='flex items-center gap-2'>
                    <Check size={15} className='text-accent' /> Purchase orders &amp; tracking
                  </li>
                </ul>
                <Link
                  href='#suppliers'
                  className='mt-6 inline-flex w-full items-center justify-center rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground'
                >
                  Join the waitlist
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className='border-t border-border bg-surface'>
        <div className='mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-muted sm:flex-row'>
          <p>© Sourcely. Sourcing made simple.</p>
          <div className='flex items-center gap-6'>
            <Link href='/#suppliers' className='transition hover:text-primary'>
              Suppliers
            </Link>
            <Link href='/#how-it-works' className='transition hover:text-primary'>
              How it works
            </Link>
            <Link href='/#pricing' className='transition hover:text-primary'>
              Pricing
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
