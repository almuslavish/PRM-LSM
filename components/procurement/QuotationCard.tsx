'use client'

import { useState } from 'react'
import {
  Download,
  FileText,
  Pencil,
  TriangleAlert,
} from 'lucide-react'
import {
  apiJson,
  authFetch,
  errorMessage,
} from '@/lib/procurement/client'
import { formatMicros } from '@/lib/procurement/money'
import { quoteToExtraction } from '@/lib/procurement/normalize'
import type {
  AiExtraction,
  Quotation,
} from '@/lib/procurement/schemas'
import ExtractionEditor from './ExtractionEditor'
import {
  Alert,
  buttonSecondary,
  Modal,
  StatusBadge,
} from './ui'

export default function QuotationCard({
  orgId,
  quotation,
  canEdit,
  onUpdated,
}: {
  orgId: string
  quotation: Quotation
  canEdit: boolean
  onUpdated: (quotation: Quotation) => void
}) {
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)

  const download = async () => {
    setDownloadError(null)
    try {
      const response = await authFetch(
        `/api/procurement/quotations/download?orgId=${encodeURIComponent(
          orgId,
        )}&quotationId=${encodeURIComponent(quotation.id)}`,
      )
      if (!response.ok) {
        let message = 'Could not download the quotation document.'
        try {
          const payload = (await response.json()) as { error?: string }
          if (payload.error) message = payload.error
        } catch {
          // ignore non-JSON error
        }
        throw new Error(message)
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = quotation.source.fileName
      anchor.rel = 'noopener'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
    } catch (err) {
      setDownloadError(errorMessage(err))
    }
  }

  const save = async (extraction: AiExtraction) => {
    setBusy(true)
    setError(null)
    try {
      const response = await apiJson<{ quotation: Quotation }>(
        '/api/procurement/quotations',
        {
          method: 'PATCH',
          body: JSON.stringify({
            orgId,
            quotationId: quotation.id,
            extraction,
          }),
        },
      )
      onUpdated(response.quotation)
      setEditing(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className='rounded-2xl border border-border bg-surface p-5'>
        <div className='flex flex-wrap items-start justify-between gap-3'>
          <div>
            <div className='flex flex-wrap items-center gap-2'>
              <h3 className='text-base font-semibold text-foreground'>
                {quotation.supplierName}
              </h3>
              <StatusBadge status={quotation.status} />
              <span className='rounded-full bg-background px-2 py-0.5 text-xs font-medium text-muted'>
                Rev {quotation.revision}
              </span>
            </div>
            <p className='mt-1 flex items-center gap-1.5 text-xs text-muted'>
              <FileText size={13} />
              {quotation.source.fileName}
            </p>
          </div>
          <p className='text-right text-lg font-semibold tracking-tight text-foreground'>
            {formatMicros(
              quotation.totals.totalMicros,
              quotation.data.currency,
            )}
            <span className='block text-xs font-normal text-muted'>
              calculated total
            </span>
          </p>
        </div>

        <div className='mt-4 grid gap-2 rounded-xl border border-border bg-background p-3 text-xs sm:grid-cols-3'>
          <div>
            <p className='font-semibold uppercase tracking-wide text-muted'>
              Delivery
            </p>
            <p className='mt-0.5 text-foreground'>
              {quotation.deliveryTimeDays === null
                ? 'Not provided'
                : `${quotation.deliveryTimeDays} days`}
            </p>
          </div>
          <div>
            <p className='font-semibold uppercase tracking-wide text-muted'>
              Warranty
            </p>
            <p className='mt-0.5 text-foreground'>
              {quotation.warrantyMonths !== null
                ? `${quotation.warrantyMonths} months`
                : quotation.warrantyText || 'Not provided'}
            </p>
          </div>
          <div>
            <p className='font-semibold uppercase tracking-wide text-muted'>
              Payment
            </p>
            <p className='mt-0.5 text-foreground'>
              {quotation.paymentTerms || 'Not provided'}
            </p>
          </div>
        </div>

        <ul className='mt-3 space-y-1 text-xs text-muted'>
          {quotation.data.lines.slice(0, 4).map((line, index) => (
            <li key={index} className='flex items-center justify-between gap-3'>
              <span className='truncate'>
                {line.quantity} × {line.description}
              </span>
              <span className='shrink-0 font-medium text-foreground'>
                {formatMicros(
                  quotation.totals.lineTotalsMicros[index] ?? 0,
                  quotation.data.currency,
                )}
              </span>
            </li>
          ))}
          {quotation.data.lines.length > 4 ? (
            <li>+{quotation.data.lines.length - 4} more line(s)</li>
          ) : null}
        </ul>

        {quotation.warnings.length > 0 ? (
          <div className='mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900'>
            <p className='flex items-center gap-1.5 font-semibold'>
              <TriangleAlert size={13} /> Review warnings
            </p>
            <ul className='mt-1 list-disc space-y-0.5 pl-4'>
              {quotation.warnings.slice(0, 4).map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {downloadError ? (
          <div className='mt-3'>
            <Alert>{downloadError}</Alert>
          </div>
        ) : null}

        <div className='mt-4 flex flex-wrap gap-2'>
          <button type='button' onClick={download} className={buttonSecondary}>
            <Download size={14} />
            View document
          </button>
          {canEdit ? (
            <button
              type='button'
              onClick={() => {
                setError(null)
                setEditing(true)
              }}
              className={buttonSecondary}
            >
              <Pencil size={14} />
              Correct values
            </button>
          ) : null}
        </div>
      </div>

      {editing ? (
        <Modal title='Correct quotation values' onClose={() => setEditing(false)} wide>
          <ExtractionEditor
            extraction={quoteToExtraction(quotation)}
            busy={busy}
            submitLabel='Save corrections'
            error={error}
            onSubmit={save}
            onCancel={() => setEditing(false)}
          />
        </Modal>
      ) : null}
    </>
  )
}
