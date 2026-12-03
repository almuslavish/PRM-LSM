'use client'

import { useEffect, useMemo, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowRight,
  ArrowUpDown,
  Check,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Timer,
  Trash2,
  X,
} from 'lucide-react'
import type { Supplier } from '@/lib/suppliers'
import {
  categories,
  certifications,
  countries,
  formatNumber,
  priceLevel,
} from '@/lib/suppliers'
import {
  filterSuppliers,
  getBestValues,
  type SortKey,
} from '@/lib/supplier-filters'
import { parseExplorerState, toSearchParams } from '@/lib/filter-params'

const sortOptions: { value: SortKey; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'price', label: 'Lowest price' },
  { value: 'leadTime', label: 'Fastest lead time' },
  { value: 'rating', label: 'Highest rating' },
  { value: 'moq', label: 'Lowest MOQ' },
]

const avatarTones = [
  'bg-emerald-100 text-emerald-700',
  'bg-sky-100 text-sky-700',
  'bg-amber-100 text-amber-700',
  'bg-violet-100 text-violet-700',
  'bg-rose-100 text-rose-700',
  'bg-teal-100 text-teal-700',
]

const priceTones: Record<string, string> = {
  Low: 'bg-emerald-50 text-emerald-700',
  Medium: 'bg-amber-50 text-amber-700',
  High: 'bg-rose-50 text-rose-700',
}

function initials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
}

export default function SupplierExplorer({ suppliers }: { suppliers: Supplier[] }) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const [initialState] = useState(() =>
    parseExplorerState(new URLSearchParams(searchParams.toString())),
  )

  const [query, setQuery] = useState(initialState.query)
  const [selectedCategories, setSelectedCategories] = useState(
    initialState.categories,
  )
  const [country, setCountry] = useState(initialState.country)
  const [maxLeadTime, setMaxLeadTime] = useState(initialState.maxLeadTime)
  const [minRating, setMinRating] = useState(initialState.minRating)
  const [selectedCerts, setSelectedCerts] = useState(
    initialState.certifications,
  )
  const [verifiedOnly, setVerifiedOnly] = useState(initialState.verifiedOnly)
  const [sort, setSort] = useState<SortKey>(initialState.sort)
  const [compare, setCompare] = useState<string[]>(() =>
    initialState.compare
      .filter((id) => suppliers.some((supplier) => supplier.id === id))
      .slice(0, 4),
  )
  const [showCompare, setShowCompare] = useState(false)

  useEffect(() => {
    const next = toSearchParams({
      query,
      categories: selectedCategories,
      country,
      maxLeadTime,
      minRating,
      certifications: selectedCerts,
      verifiedOnly,
      sort,
      compare,
    }).toString()

    const timer = window.setTimeout(() => {
      const current = window.location.search.replace(/^\?/, '')
      if (next === current) return
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false })
    }, 250)

    return () => window.clearTimeout(timer)
  }, [
    query,
    selectedCategories,
    country,
    maxLeadTime,
    minRating,
    selectedCerts,
    verifiedOnly,
    sort,
    compare,
    router,
    pathname,
  ])

  const supplierMap = useMemo(
    () => new Map(suppliers.map((supplier) => [supplier.id, supplier])),
    [suppliers],
  )

  const toggleInArray = (
    value: string,
    setter: Dispatch<SetStateAction<string[]>>,
  ) => {
    setter((prev) =>
      prev.includes(value)
        ? prev.filter((item) => item !== value)
        : [...prev, value],
    )
  }

  const toggleCompare = (id: string) => {
    setCompare((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id)
      if (prev.length >= 4) return prev
      return [...prev, id]
    })
  }

  const resetFilters = () => {
    setQuery('')
    setSelectedCategories([])
    setCountry('All')
    setMaxLeadTime(35)
    setMinRating(0)
    setSelectedCerts([])
    setVerifiedOnly(false)
    setSort('recommended')
  }

  const filtered = useMemo(
    () =>
      filterSuppliers(suppliers, {
        query,
        categories: selectedCategories,
        country,
        maxLeadTime,
        minRating,
        certifications: selectedCerts,
        verifiedOnly,
        sort,
      }),
    [
      suppliers,
      query,
      selectedCategories,
      country,
      maxLeadTime,
      minRating,
      selectedCerts,
      verifiedOnly,
      sort,
    ],
  )

  const selectedSuppliers = useMemo(
    () =>
      compare
        .map((id) => supplierMap.get(id))
        .filter((supplier): supplier is Supplier => Boolean(supplier)),
    [compare, supplierMap],
  )

  const activeFilterCount =
    selectedCategories.length +
    selectedCerts.length +
    (country !== 'All' ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (verifiedOnly ? 1 : 0) +
    (maxLeadTime < 35 ? 1 : 0)

  const bestValues = useMemo(
    () => getBestValues(selectedSuppliers),
    [selectedSuppliers],
  )
  const { bestPrice, bestMoq, bestLeadTime, bestRating, bestOnTime } =
    bestValues

  return (
    <div className='min-h-screen bg-background'>
      <section className='border-b border-border bg-surface'>
        <div className='mx-auto max-w-7xl px-6 py-12 lg:py-16'>
          <div className='max-w-3xl'>
            <span className='inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-primary'>
              <span className='h-1.5 w-1.5 rounded-full bg-primary' />
              Built for SMB retailers &amp; distributors
            </span>
            <h1 className='mt-5 text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl'>
              Find and compare the right suppliers.
            </h1>
            <p className='mt-4 max-w-2xl text-base leading-7 text-muted sm:text-lg'>
              Stop juggling spreadsheets. Compare verified suppliers on price,
              MOQ, lead time, and reliability — then choose with confidence.
            </p>

            <div className='mt-7 flex flex-col gap-3 sm:flex-row'>
              <div className='relative flex-1'>
                <Search
                  size={18}
                  className='pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted'
                />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  type='search'
                  placeholder='Search by product, category, or country…'
                  className='w-full rounded-full border border-border bg-background py-3.5 pl-11 pr-4 text-sm text-foreground outline-none transition focus:border-primary sm:text-base'
                />
              </div>
              <a
                href='#suppliers'
                className='inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90'
              >
                Browse directory
                <ArrowRight size={16} />
              </a>
            </div>

            <dl className='mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-border pt-6'>
              <div>
                <dt className='text-2xl font-semibold text-foreground'>{suppliers.length}</dt>
                <dd className='mt-0.5 text-xs text-muted sm:text-sm'>Verified suppliers</dd>
              </div>
              <div>
                <dt className='text-2xl font-semibold text-foreground'>{categories.length}</dt>
                <dd className='mt-0.5 text-xs text-muted sm:text-sm'>Categories</dd>
              </div>
              <div>
                <dt className='text-2xl font-semibold text-foreground'>{countries.length}</dt>
                <dd className='mt-0.5 text-xs text-muted sm:text-sm'>Countries</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <section id='suppliers' className='scroll-mt-24'>
        <div className='mx-auto max-w-7xl px-6 py-10 lg:py-12'>
          <div className='grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]'>
            <aside className='lg:sticky lg:top-24 lg:self-start'>
              <div className='rounded-2xl border border-border bg-surface p-5'>
                <div className='flex items-center justify-between'>
                  <h2 className='inline-flex items-center gap-2 text-sm font-semibold text-foreground'>
                    <SlidersHorizontal size={16} />
                    Filters
                    {activeFilterCount > 0 && (
                      <span className='rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground'>
                        {activeFilterCount}
                      </span>
                    )}
                  </h2>
                  <button
                    type='button'
                    onClick={resetFilters}
                    className='text-xs font-medium text-muted transition hover:text-primary'
                  >
                    Reset
                  </button>
                </div>

                <div className='mt-5 space-y-5'>
                  <div>
                    <p className='mb-2 text-xs font-semibold uppercase tracking-wide text-muted'>
                      Category
                    </p>
                    <div className='space-y-2'>
                      {categories.map((category) => (
                        <label
                          key={category}
                          className='flex cursor-pointer items-center gap-2 text-sm text-foreground/80'
                        >
                          <input
                            type='checkbox'
                            checked={selectedCategories.includes(category)}
                            onChange={() => toggleInArray(category, setSelectedCategories)}
                            className='h-4 w-4 rounded border-border accent-primary'
                          />
                          {category}
                        </label>
                      ))}
                    </div>
                  </div>

                  <label className='block'>
                    <span className='mb-2 block text-xs font-semibold uppercase tracking-wide text-muted'>
                      Country
                    </span>
                    <select
                      value={country}
                      onChange={(event) => setCountry(event.target.value)}
                      className='w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary'
                    >
                      <option value='All'>All countries</option>
                      {countries.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div>
                    <div className='mb-2 flex items-center justify-between'>
                      <span className='text-xs font-semibold uppercase tracking-wide text-muted'>
                        Max lead time
                      </span>
                      <span className='text-xs font-medium text-foreground'>
                        {maxLeadTime} days
                      </span>
                    </div>
                    <input
                      type='range'
                      min={5}
                      max={35}
                      step={1}
                      value={maxLeadTime}
                      onChange={(event) => setMaxLeadTime(Number(event.target.value))}
                      className='w-full accent-primary'
                    />
                  </div>

                  <label className='block'>
                    <span className='mb-2 block text-xs font-semibold uppercase tracking-wide text-muted'>
                      Minimum rating
                    </span>
                    <select
                      value={minRating}
                      onChange={(event) => setMinRating(Number(event.target.value))}
                      className='w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary'
                    >
                      <option value={0}>Any rating</option>
                      <option value={4}>4.0 and up</option>
                      <option value={4.5}>4.5 and up</option>
                      <option value={4.8}>4.8 and up</option>
                    </select>
                  </label>

                  <div>
                    <p className='mb-2 text-xs font-semibold uppercase tracking-wide text-muted'>
                      Certifications
                    </p>
                    <div className='flex flex-wrap gap-2'>
                      {certifications.map((cert) => {
                        const active = selectedCerts.includes(cert)
                        return (
                          <button
                            key={cert}
                            type='button'
                            onClick={() => toggleInArray(cert, setSelectedCerts)}
                            className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                              active
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border bg-background text-foreground/70 hover:border-primary/40'
                            }`}
                          >
                            {cert}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <label className='flex cursor-pointer items-center justify-between rounded-lg border border-border px-3 py-2.5'>
                    <span className='inline-flex items-center gap-2 text-sm font-medium text-foreground/80'>
                      <ShieldCheck size={16} className='text-primary' />
                      Verified only
                    </span>
                    <input
                      type='checkbox'
                      checked={verifiedOnly}
                      onChange={(event) => setVerifiedOnly(event.target.checked)}
                      className='h-4 w-4 accent-primary'
                    />
                  </label>
                </div>
              </div>
            </aside>

            <div className='min-w-0'>
              <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                <p className='text-sm text-muted'>
                  <span className='font-semibold text-foreground'>{filtered.length}</span>{' '}
                  supplier{filtered.length === 1 ? '' : 's'} match your search
                </p>
                <label className='inline-flex items-center gap-2 text-sm text-muted'>
                  <ArrowUpDown size={15} />
                  <span className='sr-only'>Sort suppliers</span>
                  <select
                    value={sort}
                    onChange={(event) => setSort(event.target.value as SortKey)}
                    className='rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground outline-none focus:border-primary'
                  >
                    {sortOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {filtered.length === 0 ? (
                <div className='mt-6 rounded-2xl border border-dashed border-border bg-surface px-6 py-16 text-center'>
                  <Package size={28} className='mx-auto text-muted' />
                  <h3 className='mt-4 text-lg font-semibold text-foreground'>
                    No suppliers found
                  </h3>
                  <p className='mx-auto mt-1 max-w-sm text-sm text-muted'>
                    Try widening your filters or clearing the search to see more
                    suppliers.
                  </p>
                  <button
                    type='button'
                    onClick={resetFilters}
                    className='mt-5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground'
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className='mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3'>
                  {filtered.map((supplier, index) => {
                    const selected = compare.includes(supplier.id)
                    const atLimit = compare.length >= 4 && !selected
                    const level = priceLevel(supplier.priceIndex)
                    return (
                      <article
                        key={supplier.id}
                        className='group flex flex-col rounded-2xl border border-border bg-surface p-5 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg'
                      >
                        <div className='flex items-start justify-between gap-3'>
                          <div className='flex items-center gap-3'>
                            <span
                              className={`grid h-11 w-11 place-items-center rounded-xl text-sm font-bold ${
                                avatarTones[index % avatarTones.length]
                              }`}
                            >
                              {initials(supplier.name)}
                            </span>
                            <div>
                              <h3 className='text-base font-semibold leading-tight text-foreground'>
                                {supplier.name}
                              </h3>
                              <p className='mt-1 inline-flex items-center gap-1 text-xs text-muted'>
                                <MapPin size={12} />
                                {supplier.city}, {supplier.country}
                              </p>
                            </div>
                          </div>
                          {supplier.verified && (
                            <span
                              title='Verified supplier'
                              className='grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/10 text-primary'
                            >
                              <ShieldCheck size={14} />
                            </span>
                          )}
                        </div>

                        <p className='mt-3 text-sm leading-6 text-muted'>
                          {supplier.tagline}
                        </p>

                        <div className='mt-4 grid grid-cols-2 gap-2.5 text-sm'>
                          <div className='rounded-lg bg-background px-3 py-2'>
                            <p className='text-[11px] uppercase tracking-wide text-muted'>
                              Price
                            </p>
                            <p className='mt-0.5'>
                              <span
                                className={`rounded px-1.5 py-0.5 text-xs font-semibold ${priceTones[level]}`}
                              >
                                {level}
                              </span>
                            </p>
                          </div>
                          <div className='rounded-lg bg-background px-3 py-2'>
                            <p className='text-[11px] uppercase tracking-wide text-muted'>
                              MOQ
                            </p>
                            <p className='mt-0.5 text-sm font-semibold text-foreground'>
                              {formatNumber(supplier.moq)} units
                            </p>
                          </div>
                          <div className='rounded-lg bg-background px-3 py-2'>
                            <p className='text-[11px] uppercase tracking-wide text-muted'>
                              Lead time
                            </p>
                            <p className='mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-foreground'>
                              <Timer size={13} className='text-muted' />
                              {supplier.leadTimeDays} days
                            </p>
                          </div>
                          <div className='rounded-lg bg-background px-3 py-2'>
                            <p className='text-[11px] uppercase tracking-wide text-muted'>
                              Rating
                            </p>
                            <p className='mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-foreground'>
                              <Star size={13} className='fill-amber-400 text-amber-400' />
                              {supplier.rating.toFixed(1)}
                              <span className='font-normal text-muted'>
                                ({supplier.reviews})
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className='mt-3 flex flex-wrap gap-1.5'>
                          {supplier.categories.map((category) => (
                            <span
                              key={category}
                              className='rounded-full border border-border px-2 py-0.5 text-[11px] text-muted'
                            >
                              {category}
                            </span>
                          ))}
                        </div>

                        <div className='mt-4 flex items-center gap-2 border-t border-border pt-4'>
                          <Link
                            href={`/suppliers/${supplier.id}`}
                            className='inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-background'
                          >
                            View details
                          </Link>
                          <button
                            type='button'
                            disabled={atLimit}
                            onClick={() => toggleCompare(supplier.id)}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition ${
                              selected
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-primary/5 text-primary hover:bg-primary/10'
                            } ${atLimit ? 'cursor-not-allowed opacity-40' : ''}`}
                          >
                            {selected ? <Check size={14} /> : null}
                            {selected ? 'Selected' : 'Compare'}
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {compare.length > 0 && (
        <div className='fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 shadow-[0_-8px_30px_rgba(11,31,26,0.08)] backdrop-blur'>
          <div className='mx-auto flex max-w-7xl flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between'>
            <div className='flex flex-wrap items-center gap-2'>
              <span className='text-xs font-semibold uppercase tracking-wide text-muted'>
                Comparing {compare.length}/4
              </span>
              {selectedSuppliers.map((supplier) => (
                <span
                  key={supplier.id}
                  className='inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1 text-xs font-medium text-foreground'
                >
                  {supplier.name}
                  <button
                    type='button'
                    onClick={() => toggleCompare(supplier.id)}
                    aria-label={`Remove ${supplier.name} from comparison`}
                    className='text-muted transition hover:text-foreground'
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
            <div className='flex items-center gap-2'>
              <button
                type='button'
                onClick={() => setCompare([])}
                className='inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-muted transition hover:text-foreground'
              >
                <Trash2 size={14} />
                Clear
              </button>
              <button
                type='button'
                onClick={() => setShowCompare(true)}
                className='inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90'
              >
                Compare {compare.length}
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      {showCompare && (
        <div
          className='fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/50 p-4 backdrop-blur-sm'
          onClick={() => setShowCompare(false)}
        >
          <div
            role='dialog'
            aria-modal='true'
            aria-labelledby='compare-title'
            onClick={(event) => event.stopPropagation()}
            className='my-8 w-full max-w-5xl rounded-2xl bg-surface shadow-2xl'
          >
            <div className='flex items-start justify-between gap-4 border-b border-border p-6'>
              <div>
                <h2 id='compare-title' className='text-xl font-semibold text-foreground'>
                  Supplier comparison
                </h2>
                <p className='mt-1 text-sm text-muted'>
                  Best value in each row is highlighted.
                </p>
              </div>
              <button
                type='button'
                onClick={() => setShowCompare(false)}
                aria-label='Close comparison'
                className='rounded-lg p-1.5 text-muted transition hover:bg-background hover:text-foreground'
              >
                <X size={20} />
              </button>
            </div>

            {selectedSuppliers.length < 2 ? (
              <div className='p-10 text-center'>
                <p className='text-sm text-muted'>
                  Select at least two suppliers to compare them side by side.
                </p>
              </div>
            ) : (
              <div className='overflow-x-auto'>
                <table className='w-full min-w-[680px] border-collapse text-left text-sm'>
                  <thead>
                    <tr className='border-b border-border'>
                      <th className='w-40 px-6 py-4 text-xs font-semibold uppercase tracking-wide text-muted'>
                        Metric
                      </th>
                      {selectedSuppliers.map((supplier) => (
                        <th key={supplier.id} className='px-5 py-4'>
                          <div className='flex items-center gap-2'>
                            <span className='text-sm font-semibold text-foreground'>
                              {supplier.name}
                            </span>
                          </div>
                          <p className='mt-0.5 text-xs font-normal text-muted'>
                            {supplier.city}, {supplier.country}
                          </p>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className='divide-y divide-border'>
                    <tr>
                      <td className='px-6 py-4 text-xs font-semibold uppercase tracking-wide text-muted'>
                        Price level
                      </td>
                      {selectedSuppliers.map((supplier) => {
                        const level = priceLevel(supplier.priceIndex)
                        const isBest = supplier.priceIndex === bestPrice
                        return (
                          <td
                            key={supplier.id}
                            className={`px-5 py-4 ${isBest ? 'bg-emerald-50/70' : ''}`}
                          >
                            <span
                              className={`rounded px-2 py-0.5 text-xs font-semibold ${priceTones[level]}`}
                            >
                              {level}
                            </span>
                            {isBest && (
                              <span className='ml-2 text-[11px] font-semibold text-emerald-700'>
                                Best
                              </span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                    <tr>
                      <td className='px-6 py-4 text-xs font-semibold uppercase tracking-wide text-muted'>
                        MOQ
                      </td>
                      {selectedSuppliers.map((supplier) => {
                        const isBest = supplier.moq === bestMoq
                        return (
                          <td
                            key={supplier.id}
                            className={`px-5 py-4 ${isBest ? 'bg-emerald-50/70 font-semibold text-emerald-800' : 'text-foreground'}`}
                          >
                            {formatNumber(supplier.moq)} units
                          </td>
                        )
                      })}
                    </tr>
                    <tr>
                      <td className='px-6 py-4 text-xs font-semibold uppercase tracking-wide text-muted'>
                        Lead time
                      </td>
                      {selectedSuppliers.map((supplier) => {
                        const isBest = supplier.leadTimeDays === bestLeadTime
                        return (
                          <td
                            key={supplier.id}
                            className={`px-5 py-4 ${isBest ? 'bg-emerald-50/70 font-semibold text-emerald-800' : 'text-foreground'}`}
                          >
                            {supplier.leadTimeDays} days
                          </td>
                        )
                      })}
                    </tr>
                    <tr>
                      <td className='px-6 py-4 text-xs font-semibold uppercase tracking-wide text-muted'>
                        Rating
                      </td>
                      {selectedSuppliers.map((supplier) => {
                        const isBest = supplier.rating === bestRating
                        return (
                          <td
                            key={supplier.id}
                            className={`px-5 py-4 ${isBest ? 'bg-emerald-50/70 font-semibold text-emerald-800' : 'text-foreground'}`}
                          >
                            <span className='inline-flex items-center gap-1'>
                              <Star size={13} className='fill-amber-400 text-amber-400' />
                              {supplier.rating.toFixed(1)}
                            </span>
                          </td>
                        )
                      })}
                    </tr>
                    <tr>
                      <td className='px-6 py-4 text-xs font-semibold uppercase tracking-wide text-muted'>
                        On-time delivery
                      </td>
                      {selectedSuppliers.map((supplier) => {
                        const isBest = supplier.onTimeRate === bestOnTime
                        return (
                          <td
                            key={supplier.id}
                            className={`px-5 py-4 ${isBest ? 'bg-emerald-50/70 font-semibold text-emerald-800' : 'text-foreground'}`}
                          >
                            {supplier.onTimeRate}%
                          </td>
                        )
                      })}
                    </tr>
                    <tr>
                      <td className='px-6 py-4 text-xs font-semibold uppercase tracking-wide text-muted'>
                        Certifications
                      </td>
                      {selectedSuppliers.map((supplier) => (
                        <td key={supplier.id} className='px-5 py-4'>
                          <div className='flex flex-wrap gap-1'>
                            {supplier.certifications.map((cert) => (
                              <span
                                key={cert}
                                className='rounded border border-border px-1.5 py-0.5 text-[11px] text-muted'
                              >
                                {cert}
                              </span>
                            ))}
                          </div>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className='px-6 py-4 text-xs font-semibold uppercase tracking-wide text-muted'>
                        Payment terms
                      </td>
                      {selectedSuppliers.map((supplier) => (
                        <td key={supplier.id} className='px-5 py-4 text-foreground'>
                          {supplier.paymentTerms}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className='px-6 py-4 text-xs font-semibold uppercase tracking-wide text-muted'>
                        Verified
                      </td>
                      {selectedSuppliers.map((supplier) => (
                        <td key={supplier.id} className='px-5 py-4'>
                          {supplier.verified ? (
                            <span className='inline-flex items-center gap-1 text-xs font-semibold text-emerald-700'>
                              <ShieldCheck size={14} />
                              Verified
                            </span>
                          ) : (
                            <span className='text-xs text-muted'>Not verified</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            <div className='flex items-center justify-end gap-2 border-t border-border p-5'>
              <button
                type='button'
                onClick={() => {
                  setCompare([])
                  setShowCompare(false)
                }}
                className='rounded-full px-4 py-2 text-sm font-semibold text-muted transition hover:text-foreground'
              >
                Clear all
              </button>
              <button
                type='button'
                onClick={() => setShowCompare(false)}
                className='rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90'
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
