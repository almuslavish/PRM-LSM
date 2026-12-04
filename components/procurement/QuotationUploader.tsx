'use client'

import { useRef, useState } from 'react'
import { FileUp, Loader2, Upload } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import {
  apiJson,
  deleteStagingDocument,
  errorMessage,
  uploadStagingDocument,
} from '@/lib/procurement/client'
import type {
  AiExtraction,
  Quotation,
  Supplier,
} from '@/lib/procurement/schemas'
import ExtractionEditor from './ExtractionEditor'
import {
  Alert,
  buttonPrimary,
  buttonSecondary,
  inputClass,
  labelClass,
} from './ui'

type StagingInfo = {
  stagingPath: string
  fileName: string
  contentType: string
  sizeBytes: number
}

type ExtractResponse = {
  extraction: AiExtraction
  source: StagingInfo & { textCharCount: number }
  detected: string
  suggestedCurrency: string | null
  provider: string
  model: string | null
  warnings: string[]
}

export default function QuotationUploader({
  orgId,
  requestId,
  suppliers,
  suggestedCurrency,
  onSaved,
}: {
  orgId: string
  requestId: string
  suppliers: Supplier[]
  suggestedCurrency: string | null
  onSaved: (quotation: Quotation) => void
}) {
  const { user } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [supplierId, setSupplierId] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [staging, setStaging] = useState<StagingInfo | null>(null)
  const [extraction, setExtraction] = useState<AiExtraction | null>(null)
  const [detected, setDetected] = useState<string | null>(null)
  const [provider, setProvider] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const reset = () => {
    setFile(null)
    setStaging(null)
    setExtraction(null)
    setDetected(null)
    setProvider(null)
    setError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const cancel = () => {
    if (staging) void deleteStagingDocument(staging.stagingPath)
    reset()
  }

  const extract = async () => {
    setError(null)
    setSuccess(null)

    if (!user) {
      setError('Sign in before uploading a quotation.')
      return
    }
    if (!supplierId) {
      setError('Select the supplier this quotation belongs to.')
      return
    }
    if (!file) {
      setError('Choose a PDF or CSV quotation.')
      return
    }

    setBusy(true)
    let uploaded: StagingInfo | null = null
    try {
      uploaded = await uploadStagingDocument(file, user.uid, 'quotation')
      setStaging(uploaded)

      const response = await apiJson<ExtractResponse>(
        '/api/procurement/quotations/extract',
        {
          method: 'POST',
          body: JSON.stringify({
            orgId,
            requestId,
            stagingPath: uploaded.stagingPath,
            fileName: uploaded.fileName,
            contentType: uploaded.contentType,
          }),
        },
      )

      const nextExtraction = {
        ...response.extraction,
        currency:
          response.extraction.currency ??
          response.suggestedCurrency ??
          suggestedCurrency ??
          null,
      }
      setExtraction(nextExtraction)
      setDetected(response.detected)
      setProvider(response.model ? `${response.provider} · ${response.model}` : response.provider)
    } catch (err) {
      setError(errorMessage(err))
      if (uploaded) {
        await deleteStagingDocument(uploaded.stagingPath)
      }
      setStaging(null)
    } finally {
      setBusy(false)
    }
  }

  const save = async (values: AiExtraction) => {
    if (!staging) {
      setError('The staged document is no longer available. Upload it again.')
      return
    }
    if (!supplierId) {
      setError('Select a supplier before saving.')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const response = await apiJson<{ quotation: Quotation }>(
        '/api/procurement/quotations',
        {
          method: 'POST',
          body: JSON.stringify({
            orgId,
            requestId,
            supplierId,
            stagingPath: staging.stagingPath,
            fileName: staging.fileName,
            contentType: staging.contentType,
            extraction: values,
          }),
        },
      )
      reset()
      setSuccess('Quotation saved. Review the calculated totals and add another quote to compare.')
      onSaved(response.quotation)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (extraction && staging) {
    return (
      <div className='rounded-2xl border border-border bg-surface p-5 sm:p-6'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div>
            <h3 className='text-base font-semibold text-foreground'>
              Review extracted quotation
            </h3>
            <p className='mt-1 text-xs text-muted'>
              {detected === 'csv' ? 'CSV parsed deterministically' : 'AI extraction'}
              {provider ? ` · ${provider}` : ''} · Review every value before saving.
            </p>
          </div>
          <span className='rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800'>
            Not saved yet
          </span>
        </div>
        <div className='mt-4'>
          <ExtractionEditor
            extraction={extraction}
            busy={busy}
            submitLabel='Save quotation'
            error={error}
            onSubmit={save}
            onCancel={cancel}
          />
        </div>
      </div>
    )
  }

  return (
    <div className='rounded-2xl border border-border bg-surface p-5 sm:p-6'>
      <div className='flex items-center gap-2'>
        <span className='grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary'>
          <FileUp size={17} />
        </span>
        <div>
          <h3 className='text-base font-semibold text-foreground'>
            Upload supplier quotation
          </h3>
          <p className='text-xs text-muted'>
            PDF or CSV up to 10 MB. Files stay private and are downloaded through an authorized endpoint.
          </p>
        </div>
      </div>

      <div className='mt-4 grid gap-3 sm:grid-cols-2'>
        <div>
          <label className={labelClass} htmlFor='quote-supplier-select'>
            Supplier
          </label>
          <select
            id='quote-supplier-select'
            className={`${inputClass} mt-1.5`}
            value={supplierId}
            onChange={(event) => setSupplierId(event.target.value)}
            disabled={busy}
          >
            <option value=''>Select supplier…</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
          {suppliers.length === 0 ? (
            <p className='mt-1 text-xs text-amber-700'>
              Add a supplier below before uploading.
            </p>
          ) : null}
        </div>
        <div>
          <label className={labelClass} htmlFor='quote-file'>
            Quotation file
          </label>
          <input
            ref={fileInputRef}
            id='quote-file'
            type='file'
            accept='.pdf,.csv,text/csv,application/pdf'
            className={`${inputClass} mt-1.5 file:mr-3 file:rounded-full file:border-0 file:bg-primary/10 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-primary`}
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            disabled={busy}
          />
        </div>
      </div>

      {error ? (
        <div className='mt-3'>
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {success ? (
        <div className='mt-3'>
          <Alert tone='success'>{success}</Alert>
        </div>
      ) : null}

      <div className='mt-4 flex flex-wrap gap-2'>
        <button
          type='button'
          onClick={extract}
          disabled={busy || suppliers.length === 0}
          className={buttonPrimary}
        >
          {busy ? <Loader2 size={15} className='animate-spin' /> : <Upload size={15} />}
          Extract quotation
        </button>
        {file ? (
          <button
            type='button'
            onClick={() => {
              reset()
              setError(null)
            }}
            disabled={busy}
            className={buttonSecondary}
          >
            Clear file
          </button>
        ) : null}
      </div>
      <p className='mt-3 text-xs leading-5 text-muted'>
        AI extraction is used for PDFs. CSV values are parsed by application
        code. All totals are recalculated deterministically in TypeScript, never
        by the AI model.
      </p>
    </div>
  )
}
