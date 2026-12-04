'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, Loader2, Plus, Trash2 } from 'lucide-react'
import {
  calculateFromExtraction,
  QuoteDataError,
} from '@/lib/procurement/normalize'
import { formatMicros } from '@/lib/procurement/money'
import type { AiExtraction } from '@/lib/procurement/schemas'
import {
  Alert,
  buttonPrimary,
  buttonSecondary,
  inputClass,
  labelClass,
} from './ui'

export type ExtractionEditorProps = {
  extraction: AiExtraction
  busy: boolean
  submitLabel: string
  error: string | null
  onSubmit: (extraction: AiExtraction) => void
  onCancel: () => void
}

function triStateValue(value: boolean | null): string {
  if (value === null) return ''
  return value ? 'yes' : 'no'
}

export default function ExtractionEditor({
  extraction: initial,
  busy,
  submitLabel,
  error,
  onSubmit,
  onCancel,
}: ExtractionEditorProps) {
  const [extraction, setExtraction] = useState<AiExtraction>(initial)

  const calculation = useMemo(() => {
    try {
      return {
        result: calculateFromExtraction(extraction),
        error: null as string | null,
      }
    } catch (err) {
      return {
        result: null,
        error:
          err instanceof QuoteDataError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'The quotation values are incomplete.',
      }
    }
  }, [extraction])

  const totals = calculation.result?.totals ?? null
  const warnings = calculation.result?.normalized.warnings ?? []
  const missing = calculation.result?.normalized.missing ?? extraction.missingFields

  const updateLine = (index: number, patch: Partial<AiExtraction['lines'][number]>) => {
    setExtraction((current) => ({
      ...current,
      lines: current.lines.map((line, lineIndex) =>
        lineIndex === index ? { ...line, ...patch } : line,
      ),
    }))
  }

  return (
    <div className='space-y-5'>
      {missing.length > 0 ? (
        <Alert tone='warning'>
          <span className='font-semibold'>Review missing information:</span>{' '}
          {missing.join(', ')}. Missing values are never invented.
        </Alert>
      ) : null}

      <div className='grid gap-4 sm:grid-cols-3'>
        <div>
          <label className={labelClass} htmlFor='quote-supplier'>
            Supplier name on document
          </label>
          <input
            id='quote-supplier'
            className={`${inputClass} mt-1.5`}
            value={extraction.supplierName ?? ''}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                supplierName: event.target.value || null,
              }))
            }
            placeholder='Supplier name'
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='quote-currency'>
            Quotation currency
          </label>
          <input
            id='quote-currency'
            className={`${inputClass} mt-1.5 uppercase`}
            value={extraction.currency ?? ''}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                currency: event.target.value.toUpperCase() || null,
              }))
            }
            maxLength={3}
            placeholder='USD'
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='quote-total'>
            Total printed on quotation
          </label>
          <input
            id='quote-total'
            className={`${inputClass} mt-1.5`}
            value={extraction.quotedTotal ?? ''}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                quotedTotal: event.target.value || null,
              }))
            }
            inputMode='decimal'
            placeholder='Optional'
          />
        </div>
      </div>

      <div>
        <div className='flex items-center justify-between'>
          <p className={labelClass}>Quotation lines</p>
          <button
            type='button'
            onClick={() =>
              setExtraction((current) => ({
                ...current,
                lines: [
                  ...current.lines,
                  {
                    description: '',
                    quantity: '1',
                    unit: 'units',
                    unitPrice: null,
                    specifications: null,
                  },
                ],
              }))
            }
            className={buttonSecondary}
          >
            <Plus size={14} />
            Add line
          </button>
        </div>
        <div className='mt-2 space-y-3'>
          {extraction.lines.map((line, index) => (
            <div key={index} className='rounded-xl border border-border bg-background p-3'>
              <div className='grid gap-3 sm:grid-cols-[2fr_0.7fr_0.7fr_0.8fr]'>
                <div>
                  <label className={labelClass} htmlFor={`line-${index}-description`}>
                    Description
                  </label>
                  <input
                    id={`line-${index}-description`}
                    className={`${inputClass} mt-1.5`}
                    value={line.description}
                    onChange={(event) =>
                      updateLine(index, { description: event.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`line-${index}-qty`}>
                    Quantity
                  </label>
                  <input
                    id={`line-${index}-qty`}
                    className={`${inputClass} mt-1.5`}
                    value={line.quantity ?? ''}
                    onChange={(event) =>
                      updateLine(index, { quantity: event.target.value || null })
                    }
                    inputMode='numeric'
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`line-${index}-unit`}>
                    Unit
                  </label>
                  <input
                    id={`line-${index}-unit`}
                    className={`${inputClass} mt-1.5`}
                    value={line.unit ?? ''}
                    onChange={(event) =>
                      updateLine(index, { unit: event.target.value || null })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`line-${index}-price`}>
                    Unit price
                  </label>
                  <input
                    id={`line-${index}-price`}
                    className={`${inputClass} mt-1.5`}
                    value={line.unitPrice ?? ''}
                    onChange={(event) =>
                      updateLine(index, {
                        unitPrice: event.target.value || null,
                      })
                    }
                    inputMode='decimal'
                  />
                </div>
              </div>
              <div className='mt-3 flex items-end gap-3'>
                <div className='flex-1'>
                  <label className={labelClass} htmlFor={`line-${index}-specs`}>
                    Line specifications
                  </label>
                  <input
                    id={`line-${index}-specs`}
                    className={`${inputClass} mt-1.5`}
                    value={line.specifications ?? ''}
                    onChange={(event) =>
                      updateLine(index, {
                        specifications: event.target.value || null,
                      })
                    }
                  />
                </div>
                <button
                  type='button'
                  onClick={() =>
                    setExtraction((current) => ({
                      ...current,
                      lines:
                        current.lines.length > 1
                          ? current.lines.filter(
                              (_, lineIndex) => lineIndex !== index,
                            )
                          : current.lines,
                    }))
                  }
                  disabled={extraction.lines.length <= 1}
                  className='inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border px-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40'
                >
                  <Trash2 size={14} />
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        <div>
          <label className={labelClass} htmlFor='quote-discount-type'>
            Discount type
          </label>
          <select
            id='quote-discount-type'
            className={`${inputClass} mt-1.5`}
            value={extraction.discountType}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                discountType: event.target.value as AiExtraction['discountType'],
                discountValue:
                  event.target.value === 'none' ? null : current.discountValue,
              }))
            }
          >
            <option value='none'>None</option>
            <option value='percent'>Percent</option>
            <option value='fixed'>Fixed amount</option>
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor='quote-discount-value'>
            Discount value
          </label>
          <input
            id='quote-discount-value'
            className={`${inputClass} mt-1.5`}
            value={extraction.discountValue ?? ''}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                discountValue: event.target.value || null,
              }))
            }
            disabled={extraction.discountType === 'none'}
            inputMode='decimal'
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='quote-delivery-cost'>
            Delivery cost
          </label>
          <input
            id='quote-delivery-cost'
            className={`${inputClass} mt-1.5`}
            value={extraction.deliveryCost ?? ''}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                deliveryCost: event.target.value || null,
              }))
            }
            inputMode='decimal'
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='quote-tax'>
            Tax rate (%)
          </label>
          <input
            id='quote-tax'
            className={`${inputClass} mt-1.5`}
            value={extraction.taxRatePercent ?? ''}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                taxRatePercent: event.target.value || null,
              }))
            }
            inputMode='decimal'
          />
        </div>
      </div>

      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        <div>
          <label className={labelClass} htmlFor='quote-tax-inclusive'>
            Tax treatment
          </label>
          <select
            id='quote-tax-inclusive'
            className={`${inputClass} mt-1.5`}
            value={triStateValue(extraction.taxInclusive)}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                taxInclusive:
                  event.target.value === ''
                    ? null
                    : event.target.value === 'yes',
              }))
            }
          >
            <option value=''>Unknown</option>
            <option value='no'>Tax added on top</option>
            <option value='yes'>Prices include tax</option>
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor='quote-tax-delivery'>
            Tax on delivery
          </label>
          <select
            id='quote-tax-delivery'
            className={`${inputClass} mt-1.5`}
            value={triStateValue(extraction.taxAppliesToDelivery)}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                taxAppliesToDelivery:
                  event.target.value === ''
                    ? null
                    : event.target.value === 'yes',
              }))
            }
          >
            <option value=''>Unknown</option>
            <option value='no'>Goods only</option>
            <option value='yes'>Goods and delivery</option>
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor='quote-lead'>
            Delivery time (days)
          </label>
          <input
            id='quote-lead'
            className={`${inputClass} mt-1.5`}
            value={extraction.deliveryTimeDays ?? ''}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                deliveryTimeDays: event.target.value
                  ? Number(event.target.value)
                  : null,
              }))
            }
            inputMode='numeric'
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='quote-warranty-months'>
            Warranty (months)
          </label>
          <input
            id='quote-warranty-months'
            className={`${inputClass} mt-1.5`}
            value={extraction.warrantyMonths ?? ''}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                warrantyMonths: event.target.value
                  ? Number(event.target.value)
                  : null,
              }))
            }
            inputMode='numeric'
          />
        </div>
      </div>

      <div className='grid gap-4 sm:grid-cols-3'>
        <div>
          <label className={labelClass} htmlFor='quote-payment'>
            Payment terms
          </label>
          <input
            id='quote-payment'
            className={`${inputClass} mt-1.5`}
            value={extraction.paymentTerms ?? ''}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                paymentTerms: event.target.value || null,
              }))
            }
            placeholder='Net 30, 30% deposit…'
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='quote-warranty-text'>
            Warranty text
          </label>
          <input
            id='quote-warranty-text'
            className={`${inputClass} mt-1.5`}
            value={extraction.warrantyText ?? ''}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                warrantyText: event.target.value || null,
              }))
            }
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='quote-validity'>
            Validity
          </label>
          <input
            id='quote-validity'
            className={`${inputClass} mt-1.5`}
            value={extraction.validityDate ?? ''}
            onChange={(event) =>
              setExtraction((current) => ({
                ...current,
                validityDate: event.target.value || null,
              }))
            }
            placeholder='Valid until…'
          />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor='quote-specifications'>
          Product specifications (one per line)
        </label>
        <textarea
          id='quote-specifications'
          className={`${inputClass} mt-1.5 min-h-20`}
          value={extraction.specifications.join('\n')}
          onChange={(event) =>
            setExtraction((current) => ({
              ...current,
              specifications: event.target.value
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean),
            }))
          }
        />
      </div>

      {calculation.error ? <Alert tone='warning'>{calculation.error}</Alert> : null}

      {warnings.length > 0 ? (
        <div className='rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900'>
          <p className='flex items-center gap-2 font-semibold'>
            <AlertTriangle size={16} /> Calculation and extraction warnings
          </p>
          <ul className='mt-2 list-disc space-y-1 pl-5'>
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {totals ? (
        <div className='rounded-2xl border border-border bg-background p-4'>
          <p className={labelClass}>Deterministic calculation</p>
          <dl className='mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3'>
            <div className='flex justify-between gap-3 sm:block'>
              <dt className='text-muted'>Subtotal</dt>
              <dd className='font-semibold text-foreground'>
                {formatMicros(totals.subtotalMicros, totals.currency)}
              </dd>
            </div>
            <div className='flex justify-between gap-3 sm:block'>
              <dt className='text-muted'>Discount</dt>
              <dd className='font-semibold text-foreground'>
                −{formatMicros(totals.discountMicros, totals.currency)}
              </dd>
            </div>
            <div className='flex justify-between gap-3 sm:block'>
              <dt className='text-muted'>Delivery</dt>
              <dd className='font-semibold text-foreground'>
                {formatMicros(totals.deliveryMicros, totals.currency)}
              </dd>
            </div>
            <div className='flex justify-between gap-3 sm:block'>
              <dt className='text-muted'>Tax</dt>
              <dd className='font-semibold text-foreground'>
                {formatMicros(totals.taxMicros, totals.currency)}
              </dd>
            </div>
            <div className='flex justify-between gap-3 sm:block'>
              <dt className='text-muted'>Calculated total</dt>
              <dd className='text-base font-semibold text-foreground'>
                {formatMicros(totals.totalMicros, totals.currency)}
              </dd>
            </div>
            {totals.reconciliation ? (
              <div className='flex justify-between gap-3 sm:block'>
                <dt className='text-muted'>Printed total difference</dt>
                <dd className='font-semibold text-foreground'>
                  {formatMicros(
                    totals.reconciliation.differenceMicros,
                    totals.currency,
                  )}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}

      {error ? <Alert>{error}</Alert> : null}

      <div className='flex flex-wrap gap-2'>
        <button
          type='button'
          disabled={busy || !calculation.result}
          onClick={() => onSubmit(extraction)}
          className={buttonPrimary}
        >
          {busy ? <Loader2 size={15} className='animate-spin' /> : null}
          {submitLabel}
        </button>
        <button
          type='button'
          onClick={onCancel}
          disabled={busy}
          className={buttonSecondary}
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
