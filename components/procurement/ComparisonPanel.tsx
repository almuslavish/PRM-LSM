'use client'

import { useMemo, useState } from 'react'
import {
  BadgeCheck,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  Scale,
  TriangleAlert,
} from 'lucide-react'
import {
  apiJson,
  errorMessage,
} from '@/lib/procurement/client'
import { computeComparison } from '@/lib/procurement/comparison'
import { formatMicros } from '@/lib/procurement/money'
import {
  defaultEvaluationCriteria,
  type Comparison,
  type ComparisonResult,
  type EvaluationCriteria,
  type MembershipRole,
  type ProcurementRequest,
  type Quotation,
  type Supplier,
} from '@/lib/procurement/schemas'
import {
  Alert,
  buttonAccent,
  buttonPrimary,
  buttonSecondary,
  EmptyState,
  inputClass,
  labelClass,
  SectionHeading,
  Spinner,
  StatusBadge,
} from './ui'

type ComparisonResponse = {
  comparison: Comparison
  cached: boolean
  aiConfigured: boolean
}

const canApproveRoles: MembershipRole[] = ['admin', 'manager', 'finance']

function scoreLabel(value: number | null): string {
  return value === null ? 'Not rated' : value.toFixed(1)
}

function ComparisonTable({
  results,
}: {
  results: ComparisonResult
}) {
  return (
    <div className='overflow-x-auto rounded-2xl border border-border bg-surface'>
      <table className='min-w-full text-sm'>
        <thead className='bg-background text-left text-xs uppercase tracking-wide text-muted'>
          <tr>
            <th className='px-4 py-3'>Supplier</th>
            <th className='px-4 py-3'>Calculated total</th>
            <th className='px-4 py-3'>Delivery</th>
            <th className='px-4 py-3'>Warranty</th>
            <th className='px-4 py-3'>Cost</th>
            <th className='px-4 py-3'>Compliance</th>
            <th className='px-4 py-3'>Payment</th>
            <th className='px-4 py-3'>Performance</th>
            <th className='px-4 py-3'>Weighted</th>
          </tr>
        </thead>
        <tbody className='divide-y divide-border'>
          {results.quotes.map((quote) => {
            const lowest = quote.quotationId === results.lowestTotalQuotationId
            const highest = quote.quotationId === results.highestScoreQuotationId
            return (
              <tr
                key={quote.quotationId}
                className={lowest ? 'bg-emerald-50/60' : undefined}
              >
                <td className='px-4 py-3'>
                  <span className='font-semibold text-foreground'>
                    {quote.supplierName}
                  </span>
                  {highest ? (
                    <span className='ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-primary'>
                      Top score
                    </span>
                  ) : null}
                  {quote.missing.length > 0 ? (
                    <p className='mt-1 text-xs text-amber-700'>
                      {quote.missing.join(' · ')}
                    </p>
                  ) : null}
                </td>
                <td className='px-4 py-3 font-semibold text-foreground'>
                  {formatMicros(quote.totalMicros, results.currency)}
                  {lowest ? (
                    <span className='ml-1 text-[10px] font-semibold uppercase text-emerald-700'>
                      lowest
                    </span>
                  ) : null}
                </td>
                <td className='px-4 py-3 text-muted'>
                  {quote.deliveryTimeDays === null
                    ? '—'
                    : `${quote.deliveryTimeDays} d`}
                </td>
                <td className='px-4 py-3 text-muted'>
                  {quote.warrantyMonths === null
                    ? '—'
                    : `${quote.warrantyMonths} mo`}
                </td>
                <td className='px-4 py-3 text-muted'>{scoreLabel(quote.scores.cost)}</td>
                <td className='px-4 py-3 text-muted'>
                  {scoreLabel(quote.scores.compliance)}
                </td>
                <td className='px-4 py-3 text-muted'>
                  {scoreLabel(quote.scores.payment)}
                </td>
                <td className='px-4 py-3 text-muted'>
                  {scoreLabel(quote.scores.performance)}
                </td>
                <td className='px-4 py-3 font-semibold text-foreground'>
                  {scoreLabel(quote.weightedScore)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className='border-t border-border px-4 py-2 text-xs text-muted'>
        Cost, delivery, and warranty scores are calculated from verified
        quotation values. Compliance, payment, and performance scores are user
        assessments. Missing weight is excluded and remaining weights are
        renormalized.
      </p>
    </div>
  )
}

function AnalysisReport({
  comparison,
  canApprove,
  onReviewed,
}: {
  comparison: Comparison
  canApprove: boolean
  onReviewed: (status: string, note: string) => Promise<void>
}) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const analysis = comparison.aiAnalysis
  const recommended = analysis
    ? comparison.results.quotes.find(
        (quote) => quote.supplierId === analysis.recommendedSupplierId,
      )
    : null

  const submitReview = async (status: 'approved' | 'rejected' | 'changes_requested') => {
    setBusy(true)
    setError(null)
    try {
      await onReviewed(status, note.trim())
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className='rounded-2xl border border-border bg-surface p-5 sm:p-6'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <p className='text-xs font-semibold uppercase tracking-[0.2em] text-primary'>
            AI-assisted recommendation
          </p>
          <h3 className='mt-1 text-xl font-semibold tracking-tight text-foreground'>
            {analysis
              ? recommended?.supplierName ?? 'No recommended supplier'
              : 'AI recommendation unavailable'}
          </h3>
          {analysis ? (
            <p className='mt-1 text-sm text-muted'>
              Confidence: {analysis.confidence}. Advisory only.
            </p>
          ) : null}
        </div>
        <StatusBadge status={comparison.humanReview.status} />
      </div>

      {comparison.aiError ? (
        <div className='mt-4'>
          <Alert tone='warning'>{comparison.aiError}</Alert>
        </div>
      ) : null}

      {analysis ? (
        <div className='mt-4 space-y-4 text-sm leading-6'>
          <p className='text-foreground'>{analysis.summary}</p>

          <div className='grid gap-4 md:grid-cols-2'>
            <section>
              <h4 className='font-semibold text-foreground'>Reasons</h4>
              <ul className='mt-1 list-disc space-y-1 pl-5 text-muted'>
                {analysis.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </section>
            <section>
              <h4 className='font-semibold text-foreground'>Cost differences</h4>
              <ul className='mt-1 list-disc space-y-1 pl-5 text-muted'>
                {analysis.costDifferences.length === 0 ? (
                  <li>No additional cost commentary was returned.</li>
                ) : (
                  analysis.costDifferences.map((item) => <li key={item}>{item}</li>)
                )}
              </ul>
            </section>
            <section>
              <h4 className='font-semibold text-foreground'>Strengths</h4>
              <ul className='mt-1 list-disc space-y-1 pl-5 text-muted'>
                {analysis.strengths.flatMap((item) => {
                  const supplier = comparison.results.quotes.find(
                    (quote) => quote.supplierId === item.supplierId,
                  )
                  return item.points.map((point) => (
                    <li key={`${item.supplierId}-${point}`}>
                      <span className='font-medium text-foreground'>
                        {supplier?.supplierName ?? item.supplierId}:
                      </span>{' '}
                      {point}
                    </li>
                  ))
                })}
              </ul>
            </section>
            <section>
              <h4 className='font-semibold text-foreground'>Weaknesses</h4>
              <ul className='mt-1 list-disc space-y-1 pl-5 text-muted'>
                {analysis.weaknesses.flatMap((item) => {
                  const supplier = comparison.results.quotes.find(
                    (quote) => quote.supplierId === item.supplierId,
                  )
                  return item.points.map((point) => (
                    <li key={`${item.supplierId}-${point}`}>
                      <span className='font-medium text-foreground'>
                        {supplier?.supplierName ?? item.supplierId}:
                      </span>{' '}
                      {point}
                    </li>
                  ))
                })}
              </ul>
            </section>
            <section>
              <h4 className='font-semibold text-foreground'>Risks</h4>
              <ul className='mt-1 list-disc space-y-1 pl-5 text-muted'>
                {analysis.risks.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
            <section>
              <h4 className='font-semibold text-foreground'>Missing information</h4>
              <ul className='mt-1 list-disc space-y-1 pl-5 text-muted'>
                {analysis.missingInformation.length === 0 ? (
                  <li>No missing information was flagged.</li>
                ) : (
                  analysis.missingInformation.map((item) => (
                    <li key={item}>{item}</li>
                  ))
                )}
              </ul>
            </section>
            <section>
              <h4 className='font-semibold text-foreground'>Trade-offs</h4>
              <ul className='mt-1 list-disc space-y-1 pl-5 text-muted'>
                {analysis.tradeOffs.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
            <section>
              <h4 className='font-semibold text-foreground'>
                Questions before deciding
              </h4>
              <ul className='mt-1 list-disc space-y-1 pl-5 text-muted'>
                {analysis.supplierQuestions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          </div>

          <div className='rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-900'>
            <p className='flex items-center gap-1.5 font-semibold'>
              <TriangleAlert size={14} /> Human decision required
            </p>
            The assistant cannot approve purchases or award tenders. Confirm
            specifications, commercial terms, compliance evidence, and supplier
            references before deciding.
          </div>
        </div>
      ) : null}

      <div className='mt-5 border-t border-border pt-4'>
        <p className={labelClass}>Human review</p>
        {comparison.humanReview.reviewedAt ? (
          <p className='mt-1 text-xs text-muted'>
            Last reviewed {new Date(comparison.humanReview.reviewedAt).toLocaleString()}
            {comparison.humanReview.note
              ? ` · ${comparison.humanReview.note}`
              : ''}
          </p>
        ) : null}
        {canApprove ? (
          <div className='mt-3 space-y-3'>
            <textarea
              className={`${inputClass} min-h-16`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder='Review note (optional)'
              maxLength={4000}
            />
            {error ? <Alert>{error}</Alert> : null}
            <div className='flex flex-wrap gap-2'>
              <button
                type='button'
                disabled={busy}
                onClick={() => void submitReview('approved')}
                className={buttonPrimary}
              >
                {busy ? <Loader2 size={14} className='animate-spin' /> : <CheckCircle2 size={14} />}
                Approve recommendation
              </button>
              <button
                type='button'
                disabled={busy}
                onClick={() => void submitReview('changes_requested')}
                className={buttonSecondary}
              >
                Request changes
              </button>
              <button
                type='button'
                disabled={busy}
                onClick={() => void submitReview('rejected')}
                className={buttonSecondary}
              >
                Reject
              </button>
            </div>
          </div>
        ) : (
          <p className='mt-1 text-xs text-muted'>
            A manager, administrator, or finance reviewer must complete the
            human review.
          </p>
        )}
      </div>
    </div>
  )
}

export default function ComparisonPanel({
  orgId,
  role,
  request,
  quotations,
  suppliers,
  comparisons,
  comparisonsLoading,
  comparisonsError,
}: {
  orgId: string
  role: MembershipRole
  request: ProcurementRequest
  quotations: Quotation[]
  suppliers: Supplier[]
  comparisons: Comparison[]
  comparisonsLoading: boolean
  comparisonsError: string | null
}) {
  const canAnalyze = ['admin', 'manager', 'officer', 'finance'].includes(role)
  const canApprove = canApproveRoles.includes(role)

  const [selectedOverride, setSelectedOverride] = useState<string[] | null>(null)
  const [criteria, setCriteria] = useState<EvaluationCriteria>(() => ({
    ...defaultEvaluationCriteria,
    weights: { ...defaultEvaluationCriteria.weights },
    assessments: {},
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [cached, setCached] = useState(false)

  const selectedIds = useMemo(() => {
    if (selectedOverride === null) {
      return quotations.map((quote) => quote.id)
    }
    return selectedOverride.filter((id) =>
      quotations.some((quote) => quote.id === id),
    )
  }, [quotations, selectedOverride])

  const selectedQuotations = useMemo(
    () => quotations.filter((quote) => selectedIds.includes(quote.id)),
    [quotations, selectedIds],
  )

  const calculation = useMemo(() => {
    if (selectedQuotations.length === 0) return null
    try {
      return {
        results: computeComparison(selectedQuotations, criteria, suppliers),
        error: null as string | null,
      }
    } catch (err) {
      return {
        results: null,
        error: err instanceof Error ? err.message : 'Could not compare quotations.',
      }
    }
  }, [selectedQuotations, criteria, suppliers])

  const activeComparison = useMemo(() => {
    if (activeId) {
      return comparisons.find((comparison) => comparison.id === activeId) ?? null
    }
    return comparisons[0] ?? null
  }, [activeId, comparisons])

  const updateWeight = (
    key: keyof EvaluationCriteria['weights'],
    value: string,
  ) => {
    const parsed = Number(value)
    setCriteria((current) => ({
      ...current,
      weights: {
        ...current.weights,
        [key]: Number.isFinite(parsed) ? Math.max(0, Math.min(100, Math.round(parsed))) : 0,
      },
    }))
  }

  const updateAssessment = (
    quotationId: string,
    key: 'complianceScore' | 'paymentScore' | 'performanceScore',
    value: string,
  ) => {
    setCriteria((current) => ({
      ...current,
      assessments: {
        ...current.assessments,
        [quotationId]: {
          complianceScore:
            current.assessments[quotationId]?.complianceScore ?? null,
          paymentScore: current.assessments[quotationId]?.paymentScore ?? null,
          performanceScore:
            current.assessments[quotationId]?.performanceScore ?? null,
          [key]: value === '' ? null : Math.max(0, Math.min(100, Number(value))),
        },
      },
    }))
  }

  const analyze = async () => {
    setBusy(true)
    setError(null)
    try {
      const response = await apiJson<ComparisonResponse>(
        '/api/procurement/comparisons',
        {
          method: 'POST',
          body: JSON.stringify({
            orgId,
            requestId: request.id,
            quotationIds: selectedIds,
            criteria,
          }),
        },
      )
      setActiveId(response.comparison.id)
      setCached(response.cached)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const review = async (status: string, note: string) => {
    if (!activeComparison) return
    await apiJson<{ humanReview: Comparison['humanReview'] }>(
      '/api/procurement/comparisons',
      {
        method: 'PATCH',
        body: JSON.stringify({
          orgId,
          comparisonId: activeComparison.id,
          status,
          note,
        }),
      },
    )
  }

  return (
    <div className='space-y-5'>
      <SectionHeading
        eyebrow='Supplier comparison'
        title='Compare quotations using calculated data'
        description='Select quotations, configure weights, add your qualitative assessments, then generate a saved advisory analysis. The AI never overrides the calculated totals.'
      />

      {comparisonsError ? <Alert>{comparisonsError}</Alert> : null}

      {quotations.length === 0 ? (
        <EmptyState
          icon={<Scale size={22} />}
          title='No quotations to compare yet'
          body='Upload at least one supplier quotation above. You can compare multiple quotations after they are saved.'
        />
      ) : (
        <>
          <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3'>
            {quotations.map((quotation) => {
              const checked = selectedIds.includes(quotation.id)
              return (
                <label
                  key={quotation.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition ${
                    checked
                      ? 'border-primary bg-primary/5'
                      : 'border-border bg-surface'
                  }`}
                >
                  <input
                    type='checkbox'
                    checked={checked}
                    onChange={(event) =>
                      setSelectedOverride(
                        event.target.checked
                          ? [...selectedIds, quotation.id]
                          : selectedIds.filter((id) => id !== quotation.id),
                      )
                    }
                    className='mt-1 h-4 w-4 accent-[var(--primary)]'
                  />
                  <span className='min-w-0'>
                    <span className='block truncate text-sm font-semibold text-foreground'>
                      {quotation.supplierName}
                    </span>
                    <span className='block text-xs text-muted'>
                      {formatMicros(
                        quotation.totals.totalMicros,
                        quotation.data.currency,
                      )}{' '}
                      · {quotation.deliveryTimeDays ?? '—'} days
                    </span>
                  </span>
                </label>
              )
            })}
          </div>

          <div className='rounded-2xl border border-border bg-surface p-5 sm:p-6'>
            <h3 className='text-base font-semibold text-foreground'>
              Evaluation weights and assessments
            </h3>
            <div className='mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6'>
              {(
                Object.keys(criteria.weights) as Array<
                  keyof EvaluationCriteria['weights']
                >
              ).map((key) => (
                <div key={key}>
                  <label className={labelClass} htmlFor={`weight-${key}`}>
                    {key}
                  </label>
                  <input
                    id={`weight-${key}`}
                    type='number'
                    min={0}
                    max={100}
                    value={criteria.weights[key]}
                    onChange={(event) => updateWeight(key, event.target.value)}
                    className={`${inputClass} mt-1.5`}
                  />
                </div>
              ))}
            </div>

            <div className='mt-5 overflow-x-auto'>
              <table className='min-w-full text-sm'>
                <thead className='text-left text-xs uppercase tracking-wide text-muted'>
                  <tr>
                    <th className='py-2 pr-3'>Supplier</th>
                    <th className='px-3 py-2'>Compliance 0-100</th>
                    <th className='px-3 py-2'>Payment 0-100</th>
                    <th className='px-3 py-2'>Performance 0-100</th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-border'>
                  {selectedQuotations.map((quotation) => {
                    const assessment = criteria.assessments[quotation.id]
                    return (
                      <tr key={quotation.id}>
                        <td className='py-2 pr-3 font-medium text-foreground'>
                          {quotation.supplierName}
                        </td>
                        <td className='px-3 py-2'>
                          <input
                            type='number'
                            min={0}
                            max={100}
                            value={assessment?.complianceScore ?? ''}
                            onChange={(event) =>
                              updateAssessment(
                                quotation.id,
                                'complianceScore',
                                event.target.value,
                              )
                            }
                            className={inputClass}
                            placeholder='—'
                          />
                        </td>
                        <td className='px-3 py-2'>
                          <input
                            type='number'
                            min={0}
                            max={100}
                            value={assessment?.paymentScore ?? ''}
                            onChange={(event) =>
                              updateAssessment(
                                quotation.id,
                                'paymentScore',
                                event.target.value,
                              )
                            }
                            className={inputClass}
                            placeholder='—'
                          />
                        </td>
                        <td className='px-3 py-2'>
                          <input
                            type='number'
                            min={0}
                            max={100}
                            value={assessment?.performanceScore ?? ''}
                            onChange={(event) =>
                              updateAssessment(
                                quotation.id,
                                'performanceScore',
                                event.target.value,
                              )
                            }
                            className={inputClass}
                            placeholder='—'
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className='mt-3 text-xs leading-5 text-muted'>
              Leave an assessment blank when it is not available. Blank scores
              are excluded from the weighted result rather than treated as zero.
            </p>
          </div>

          {calculation?.error ? <Alert tone='warning'>{calculation.error}</Alert> : null}

          {calculation?.results ? (
            <div className='space-y-4'>
              <ComparisonTable results={calculation.results} />

              {calculation.results.warnings.length > 0 ? (
                <Alert tone='warning'>
                  <p className='font-semibold'>Comparison warnings</p>
                  <ul className='mt-1 list-disc space-y-1 pl-5'>
                    {calculation.results.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </Alert>
              ) : null}

              {canAnalyze ? (
                <div className='flex flex-wrap items-center gap-3'>
                  <button
                    type='button'
                    onClick={() => void analyze()}
                    disabled={busy || selectedIds.length === 0}
                    className={buttonAccent}
                  >
                    {busy ? (
                      <Loader2 size={15} className='animate-spin' />
                    ) : (
                      <Bot size={15} />
                    )}
                    Generate AI recommendation
                  </button>
                  <span className='text-xs text-muted'>
                    Saves the comparison and reuses the result when quotation
                    revisions and criteria are unchanged.
                  </span>
                </div>
              ) : null}
              {error ? <Alert>{error}</Alert> : null}
            </div>
          ) : null}
        </>
      )}

      <div className='space-y-4'>
        <div className='flex items-center justify-between'>
          <h3 className='text-lg font-semibold text-foreground'>
            Saved comparison reports
          </h3>
          <span className='inline-flex items-center gap-1.5 text-xs text-muted'>
            <ClipboardCheck size={13} /> Human review required
          </span>
        </div>

        {comparisonsLoading && comparisons.length === 0 ? (
          <div className='rounded-2xl border border-border bg-surface p-4'>
            <Spinner label='Loading saved comparisons…' />
          </div>
        ) : comparisons.length === 0 ? (
          <p className='text-sm text-muted'>
            No saved comparisons yet. Generate one after selecting quotations.
          </p>
        ) : (
          <div className='space-y-4'>
            <div className='flex flex-wrap gap-2'>
              {comparisons.map((comparison) => (
                <button
                  key={comparison.id}
                  type='button'
                  onClick={() => setActiveId(comparison.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    activeComparison?.id === comparison.id
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-surface text-muted hover:text-foreground'
                  }`}
                >
                  {new Date(comparison.createdAt).toLocaleDateString()} ·{' '}
                  {comparison.quotationIds.length} quotes
                </button>
              ))}
            </div>

            {cached && activeComparison?.aiAnalysis ? (
              <Alert tone='info'>
                <span className='inline-flex items-center gap-1.5'>
                  <RefreshCw size={14} /> Reused a saved analysis because the
                  quotation revisions and evaluation criteria were unchanged.
                </span>
              </Alert>
            ) : null}

            {activeComparison ? (
              <>
                <AnalysisReport
                  comparison={activeComparison}
                  canApprove={canApprove}
                  onReviewed={async (status, note) => {
                    await review(status, note)
                    setCached(false)
                  }}
                />
                <div className='rounded-2xl border border-border bg-surface p-4'>
                  <p className='flex items-center gap-2 text-sm font-semibold text-foreground'>
                    <BadgeCheck size={16} className='text-primary' />
                    Calculated comparison used for this report
                  </p>
                  <div className='mt-3'>
                    <ComparisonTable results={activeComparison.results} />
                  </div>
                </div>
              </>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
