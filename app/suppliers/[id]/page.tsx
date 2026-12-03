import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import {
  ArrowLeft,
  Calendar,
  Check,
  CreditCard,
  Globe,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  Star,
  Timer,
  Users,
} from 'lucide-react'
import SiteHeader from '@/components/SiteHeader'
import ContactSupplier from '@/components/ContactSupplier'
import { formatNumber, getSupplier, priceLevel, suppliers } from '@/lib/suppliers'

export function generateStaticParams() {
  return suppliers.map((supplier) => ({ id: supplier.id }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const supplier = getSupplier(id)
  if (!supplier) return { title: 'Supplier not found' }
  return {
    title: supplier.name,
    description: supplier.tagline,
    alternates: {
      canonical: `/suppliers/${supplier.id}`,
    },
    openGraph: {
      title: supplier.name,
      description: supplier.tagline,
      url: `/suppliers/${supplier.id}`,
    },
  }
}

function initials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
}

const priceTones: Record<string, string> = {
  Low: 'bg-emerald-50 text-emerald-700',
  Medium: 'bg-amber-50 text-amber-700',
  High: 'bg-rose-50 text-rose-700',
}

export default async function SupplierPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supplier = getSupplier(id)

  if (!supplier) notFound()

  const level = priceLevel(supplier.priceIndex)

  return (
    <div className='flex min-h-screen flex-col'>
      <SiteHeader />

      <main className='flex-1'>
        <div className='mx-auto max-w-6xl px-6 py-10 lg:py-14'>
          <Link
            href='/#suppliers'
            className='inline-flex items-center gap-2 text-sm font-medium text-muted transition hover:text-primary'
          >
            <ArrowLeft size={16} />
            Back to suppliers
          </Link>

          <div className='mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]'>
            <div className='space-y-6'>
              <div className='rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8'>
                <div className='flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between'>
                  <div className='flex items-center gap-4'>
                    <span className='grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-lg font-bold text-primary'>
                      {initials(supplier.name)}
                    </span>
                    <div>
                      <div className='flex flex-wrap items-center gap-2'>
                        <h1 className='text-2xl font-semibold tracking-tight text-foreground sm:text-3xl'>
                          {supplier.name}
                        </h1>
                        {supplier.verified && (
                          <span className='inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary'>
                            <ShieldCheck size={13} />
                            Verified
                          </span>
                        )}
                      </div>
                      <p className='mt-1 text-sm text-muted'>{supplier.tagline}</p>
                      <p className='mt-2 inline-flex items-center gap-1.5 text-sm text-muted'>
                        <MapPin size={14} />
                        {supplier.city}, {supplier.country}
                      </p>
                    </div>
                  </div>

                  <div className='flex items-center gap-2 rounded-full bg-background px-3 py-1.5'>
                    <Star size={15} className='fill-amber-400 text-amber-400' />
                    <span className='text-sm font-semibold text-foreground'>
                      {supplier.rating.toFixed(1)}
                    </span>
                    <span className='text-xs text-muted'>({supplier.reviews})</span>
                  </div>
                </div>

                <div className='mt-5 flex flex-wrap gap-1.5'>
                  {supplier.categories.map((category) => (
                    <span
                      key={category}
                      className='rounded-full border border-border px-2.5 py-1 text-xs text-muted'
                    >
                      {category}
                    </span>
                  ))}
                </div>
              </div>

              <div className='grid grid-cols-2 gap-4 sm:grid-cols-4'>
                <div className='rounded-xl border border-border bg-surface p-4'>
                  <p className='text-xs uppercase tracking-wide text-muted'>Price level</p>
                  <p className='mt-2'>
                    <span
                      className={`rounded px-2 py-0.5 text-sm font-semibold ${priceTones[level]}`}
                    >
                      {level}
                    </span>
                  </p>
                </div>
                <div className='rounded-xl border border-border bg-surface p-4'>
                  <p className='text-xs uppercase tracking-wide text-muted'>MOQ</p>
                  <p className='mt-2 text-sm font-semibold text-foreground'>
                    {formatNumber(supplier.moq)} units
                  </p>
                </div>
                <div className='rounded-xl border border-border bg-surface p-4'>
                  <p className='text-xs uppercase tracking-wide text-muted'>Lead time</p>
                  <p className='mt-2 inline-flex items-center gap-1 text-sm font-semibold text-foreground'>
                    <Timer size={14} className='text-muted' />
                    {supplier.leadTimeDays} days
                  </p>
                </div>
                <div className='rounded-xl border border-border bg-surface p-4'>
                  <p className='text-xs uppercase tracking-wide text-muted'>On-time</p>
                  <p className='mt-2 text-sm font-semibold text-foreground'>
                    {supplier.onTimeRate}%
                  </p>
                </div>
              </div>

              <div className='rounded-2xl border border-border bg-surface p-6 sm:p-8'>
                <h2 className='text-lg font-semibold text-foreground'>About this supplier</h2>
                <p className='mt-3 text-sm leading-7 text-muted'>{supplier.description}</p>
              </div>

              <div className='rounded-2xl border border-border bg-surface p-6 sm:p-8'>
                <h2 className='text-lg font-semibold text-foreground'>Why buyers choose them</h2>
                <ul className='mt-4 grid gap-2.5 sm:grid-cols-2'>
                  {supplier.strengths.map((strength) => (
                    <li
                      key={strength}
                      className='flex items-start gap-2 text-sm leading-6 text-muted'
                    >
                      <Check size={16} className='mt-0.5 shrink-0 text-emerald-600' />
                      {strength}
                    </li>
                  ))}
                </ul>
              </div>

              <div className='rounded-2xl border border-border bg-surface p-6 sm:p-8'>
                <h2 className='text-lg font-semibold text-foreground'>Certifications</h2>
                <div className='mt-4 flex flex-wrap gap-2'>
                  {supplier.certifications.map((cert) => (
                    <span
                      key={cert}
                      className='inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground'
                    >
                      <ShieldCheck size={14} className='text-primary' />
                      {cert}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <aside className='lg:sticky lg:top-24 lg:self-start'>
              <div className='rounded-2xl border border-border bg-surface p-6 shadow-sm'>
                <h2 className='text-lg font-semibold text-foreground'>Contact &amp; terms</h2>

                <dl className='mt-4 space-y-4 text-sm'>
                  <div className='flex items-start gap-3'>
                    <Globe size={16} className='mt-0.5 text-muted' />
                    <div>
                      <dt className='text-xs uppercase tracking-wide text-muted'>Website</dt>
                      <dd className='mt-0.5 text-foreground'>{supplier.website}</dd>
                    </div>
                  </div>
                  <div className='flex items-start gap-3'>
                    <Mail size={16} className='mt-0.5 text-muted' />
                    <div className='min-w-0'>
                      <dt className='text-xs uppercase tracking-wide text-muted'>Email</dt>
                      <dd className='mt-0.5 break-all text-foreground'>{supplier.email}</dd>
                    </div>
                  </div>
                  <div className='flex items-start gap-3'>
                    <Phone size={16} className='mt-0.5 text-muted' />
                    <div>
                      <dt className='text-xs uppercase tracking-wide text-muted'>Phone</dt>
                      <dd className='mt-0.5 text-foreground'>{supplier.phone}</dd>
                    </div>
                  </div>
                  <div className='flex items-start gap-3'>
                    <CreditCard size={16} className='mt-0.5 text-muted' />
                    <div>
                      <dt className='text-xs uppercase tracking-wide text-muted'>Payment terms</dt>
                      <dd className='mt-0.5 text-foreground'>{supplier.paymentTerms}</dd>
                    </div>
                  </div>
                  <div className='flex items-start gap-3'>
                    <Calendar size={16} className='mt-0.5 text-muted' />
                    <div>
                      <dt className='text-xs uppercase tracking-wide text-muted'>Founded</dt>
                      <dd className='mt-0.5 text-foreground'>{supplier.founded}</dd>
                    </div>
                  </div>
                  <div className='flex items-start gap-3'>
                    <Users size={16} className='mt-0.5 text-muted' />
                    <div>
                      <dt className='text-xs uppercase tracking-wide text-muted'>Employees</dt>
                      <dd className='mt-0.5 text-foreground'>{supplier.employees}</dd>
                    </div>
                  </div>
                </dl>

                <ContactSupplier supplier={supplier} />
                <Link
                  href='/#suppliers'
                  className='mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition hover:bg-background'
                >
                  <Package size={15} />
                  Compare with others
                </Link>
              </div>
            </aside>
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
