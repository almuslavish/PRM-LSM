'use client'

import {
  Activity,
  ArrowRight,
  ClipboardList,
  FileCheck2,
  Package,
  PiggyBank,
  Timer,
  Users,
  Wallet,
} from 'lucide-react'
import type {
  AuditLog,
  Comparison,
  ProcurementRequest,
  Quotation,
  Supplier,
} from '@/lib/procurement/schemas'
import { formatMicros } from '@/lib/procurement/money'
import { buttonSecondary, EmptyState, Spinner, StatusBadge } from './ui'

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function MetricCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode
  label: string
  value: string
  hint?: string
}) {
  return (
    <div className='rounded-2xl border border-border bg-surface p-5'>
      <div className='flex items-center justify-between'>
        <span className='grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary'>
          {icon}
        </span>
      </div>
      <p className='mt-4 text-2xl font-semibold tracking-tight text-foreground'>
        {value}
      </p>
      <p className='mt-1 text-sm font-medium text-foreground/80'>{label}</p>
      {hint ? <p className='mt-1 text-xs text-muted'>{hint}</p> : null}
    </div>
  )
}

export default function OverviewTab({
  requests,
  suppliers,
  quotations,
  comparisons,
  auditLogs,
  loading,
  onOpenRequests,
}: {
  requests: ProcurementRequest[]
  suppliers: Supplier[]
  quotations: Quotation[]
  comparisons: Comparison[]
  auditLogs: AuditLog[]
  loading: boolean
  onOpenRequests: () => void
}) {
  if (loading && requests.length === 0 && suppliers.length === 0) {
    return (
      <div className='rounded-2xl border border-border bg-surface p-6'>
        <Spinner label='Loading procurement metrics…' />
      </div>
    )
  }

  const openRequests = requests.filter(
    (request) => request.status === 'open',
  ).length
  const completedComparisons = comparisons.filter(
    (comparison) => comparison.aiAnalysis,
  ).length
  const pendingReviews = comparisons.filter(
    (comparison) => comparison.humanReview.status === 'pending',
  ).length

  const quotedByCurrency = new Map<string, number>()
  for (const quotation of quotations) {
    const currency = quotation.data.currency
    quotedByCurrency.set(
      currency,
      (quotedByCurrency.get(currency) ?? 0) + quotation.totals.totalMicros,
    )
  }

  const requestById = new Map(requests.map((request) => [request.id, request]))
  const savingsByCurrency = new Map<string, number>()
  for (const comparison of comparisons) {
    if (!comparison.aiAnalysis) continue
    const request = requestById.get(comparison.requestId)
    if (!request?.budget) continue
    if (request.budget.currency !== comparison.results.currency) continue
    const lowest = comparison.results.quotes.reduce(
      (best, quote) => Math.min(best, quote.totalMicros),
      Number.POSITIVE_INFINITY,
    )
    if (!Number.isFinite(lowest)) continue
    const savings = request.budget.amountMicros - lowest
    if (savings > 0) {
      savingsByCurrency.set(
        request.budget.currency,
        (savingsByCurrency.get(request.budget.currency) ?? 0) + savings,
      )
    }
  }

  const quotedValue =
    quotedByCurrency.size === 0
      ? '—'
      : [...quotedByCurrency.entries()]
          .slice(0, 2)
          .map(([currency, micros]) => formatMicros(micros, currency))
          .join(' · ')

  const savingsValue =
    savingsByCurrency.size === 0
      ? null
      : [...savingsByCurrency.entries()]
          .slice(0, 2)
          .map(([currency, micros]) => formatMicros(micros, currency))
          .join(' · ')

  return (
    <div className='space-y-6'>
      <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
        <MetricCard
          icon={<ClipboardList size={18} />}
          label='Procurement requests'
          value={String(requests.length)}
          hint={`${openRequests} open`}
        />
        <MetricCard
          icon={<Users size={18} />}
          label='Registered suppliers'
          value={String(suppliers.length)}
          hint='Organization supplier records'
        />
        <MetricCard
          icon={<FileCheck2 size={18} />}
          label='Completed AI comparisons'
          value={String(completedComparisons)}
          hint={`${pendingReviews} awaiting human review`}
        />
        <MetricCard
          icon={<Wallet size={18} />}
          label='Quoted procurement value'
          value={quotedValue}
          hint={
            quotations.length >= 500
              ? 'Based on the 500 most recent quotations'
              : 'Sum of saved quotation totals'
          }
        />
      </div>

      <div className='grid gap-6 lg:grid-cols-[1.4fr_1fr]'>
        <div className='rounded-2xl border border-border bg-surface p-5 sm:p-6'>
          <div className='flex items-center justify-between gap-3'>
            <div>
              <h2 className='text-lg font-semibold text-foreground'>
                Recent procurement activity
              </h2>
              <p className='mt-1 text-sm text-muted'>
                Audit events from your organization only.
              </p>
            </div>
            <Activity size={18} className='text-primary' />
          </div>

          {auditLogs.length === 0 ? (
            <div className='mt-4'>
              <EmptyState
                icon={<Activity size={20} />}
                title='No activity yet'
                body='Create a procurement request to start building the audit trail.'
                action={
                  <button
                    type='button'
                    onClick={onOpenRequests}
                    className={buttonSecondary}
                  >
                    Open procurement
                    <ArrowRight size={15} />
                  </button>
                }
              />
            </div>
          ) : (
            <ul className='mt-4 divide-y divide-border'>
              {auditLogs.slice(0, 8).map((log) => (
                <li key={log.id} className='flex items-start gap-3 py-3'>
                  <span className='mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/10 text-primary'>
                    <Activity size={13} />
                  </span>
                  <div className='min-w-0'>
                    <p className='text-sm text-foreground'>{log.summary}</p>
                    <p className='mt-0.5 text-xs text-muted'>
                      {formatDate(log.createdAt)} · {log.action}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className='space-y-6'>
          <div className='rounded-2xl border border-border bg-surface p-5 sm:p-6'>
            <div className='flex items-center justify-between'>
              <h2 className='text-lg font-semibold text-foreground'>
                Procurement snapshot
              </h2>
              <Package size={18} className='text-primary' />
            </div>
            <dl className='mt-4 space-y-3 text-sm'>
              <div className='flex items-center justify-between gap-3'>
                <dt className='flex items-center gap-2 text-muted'>
                  <Timer size={15} /> Open requests
                </dt>
                <dd className='font-semibold text-foreground'>{openRequests}</dd>
              </div>
              <div className='flex items-center justify-between gap-3'>
                <dt className='flex items-center gap-2 text-muted'>
                  <FileCheck2 size={15} /> Saved comparisons
                </dt>
                <dd className='font-semibold text-foreground'>
                  {comparisons.length}
                </dd>
              </div>
              <div className='flex items-center justify-between gap-3'>
                <dt className='flex items-center gap-2 text-muted'>
                  <PiggyBank size={15} /> Potential savings vs. budget
                </dt>
                <dd className='font-semibold text-foreground'>
                  {savingsValue ?? '—'}
                </dd>
              </div>
            </dl>
            <p className='mt-4 text-xs leading-5 text-muted'>
              Savings are shown only when a request has a verified budget in the
              same currency as a completed comparison. No market benchmark is
              inferred.
            </p>
          </div>

          {comparisons.length > 0 ? (
            <div className='rounded-2xl border border-border bg-surface p-5 sm:p-6'>
              <h2 className='text-lg font-semibold text-foreground'>
                Latest comparisons
              </h2>
              <ul className='mt-3 space-y-3'>
                {comparisons.slice(0, 4).map((comparison) => (
                  <li
                    key={comparison.id}
                    className='rounded-xl border border-border bg-background p-3'
                  >
                    <div className='flex items-center justify-between gap-2'>
                      <span className='text-sm font-semibold text-foreground'>
                        {comparison.quotationIds.length} quotation
                        {comparison.quotationIds.length === 1 ? '' : 's'}
                      </span>
                      <StatusBadge status={comparison.humanReview.status} />
                    </div>
                    <p className='mt-1 text-xs text-muted'>
                      {comparison.results.quotes
                        .map((quote) => quote.supplierName)
                        .slice(0, 3)
                        .join(', ')}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
