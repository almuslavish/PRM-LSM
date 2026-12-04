'use client'

import { useState } from 'react'
import {
  Building2,
  CalendarDays,
  FileText,
  Loader2,
  Plus,
  Wallet,
} from 'lucide-react'
import {
  apiJson,
  errorMessage,
} from '@/lib/procurement/client'
import { formatMicros } from '@/lib/procurement/money'
import type {
  MembershipRole,
  ProcurementRequest,
  RequestStatus,
  Supplier,
} from '@/lib/procurement/schemas'
import { writeRoles } from '@/lib/procurement/schemas'
import { useComparisons, useQuotations, type LiveState } from './hooks'
import {
  Alert,
  buttonPrimary,
  buttonSecondary,
  EmptyState,
  inputClass,
  labelClass,
  Modal,
  SectionHeading,
  Spinner,
  StatusBadge,
} from './ui'
import QuotationUploader from './QuotationUploader'
import QuotationCard from './QuotationCard'
import ComparisonPanel from './ComparisonPanel'

function formatDate(value: string | null): string {
  if (!value) return 'Not set'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function SupplierForm({
  orgId,
  onCancel,
  onCreated,
}: {
  orgId: string
  onCancel: () => void
  onCreated: (supplier: Supplier) => void
}) {
  const [name, setName] = useState('')
  const [contactName, setContactName] = useState('')
  const [email, setEmail] = useState('')
  const [country, setCountry] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const response = await apiJson<{ supplier: Supplier }>(
        '/api/procurement/suppliers',
        {
          method: 'POST',
          body: JSON.stringify({
            orgId,
            name: name.trim(),
            contactName: contactName.trim(),
            email: email.trim(),
            country: country.trim(),
            notes: notes.trim(),
          }),
        },
      )
      onCreated(response.supplier)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className='space-y-4'>
      <div className='grid gap-3 sm:grid-cols-2'>
        <div>
          <label className={labelClass} htmlFor='supplier-name'>
            Supplier name
          </label>
          <input
            id='supplier-name'
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={`${inputClass} mt-1.5`}
            placeholder='Northwind Packaging'
            required
            minLength={2}
            maxLength={200}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='supplier-contact'>
            Contact name
          </label>
          <input
            id='supplier-contact'
            value={contactName}
            onChange={(event) => setContactName(event.target.value)}
            className={`${inputClass} mt-1.5`}
            placeholder='Jane Doe'
            maxLength={160}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='supplier-email'>
            Email
          </label>
          <input
            id='supplier-email'
            type='email'
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={`${inputClass} mt-1.5`}
            placeholder='sales@supplier.com'
            maxLength={320}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor='supplier-country'>
            Country
          </label>
          <input
            id='supplier-country'
            value={country}
            onChange={(event) => setCountry(event.target.value)}
            className={`${inputClass} mt-1.5`}
            placeholder='United Kingdom'
            maxLength={120}
          />
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor='supplier-notes'>
          Notes
        </label>
        <textarea
          id='supplier-notes'
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={`${inputClass} mt-1.5 min-h-20`}
          placeholder='Capabilities, references, certifications, commercial history.'
          maxLength={4000}
        />
      </div>
      {error ? <Alert>{error}</Alert> : null}
      <div className='flex flex-wrap gap-2'>
        <button type='submit' disabled={busy} className={buttonPrimary}>
          {busy ? <Loader2 size={15} className='animate-spin' /> : <Plus size={15} />}
          Add supplier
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
    </form>
  )
}

export default function RequestDetail({
  orgId,
  role,
  request,
  suppliers,
  suppliersLoading,
  suppliersError,
  onRequestChanged,
}: {
  orgId: string
  role: MembershipRole
  request: ProcurementRequest
  suppliers: Supplier[]
  suppliersLoading: boolean
  suppliersError: string | null
  onRequestChanged: () => void
}) {
  const canWrite = writeRoles.includes(role)
  const quotations = useQuotations(orgId, request.id)
  const comparisons = useComparisons(orgId, request.id)
  const [showSupplierForm, setShowSupplierForm] = useState(false)
  const [statusBusy, setStatusBusy] = useState<RequestStatus | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)

  const changeStatus = async (status: RequestStatus) => {
    setStatusBusy(status)
    setStatusError(null)
    try {
      await apiJson<{ ok: boolean }>('/api/procurement/requests', {
        method: 'PATCH',
        body: JSON.stringify({ orgId, requestId: request.id, status }),
      })
      onRequestChanged()
    } catch (err) {
      setStatusError(errorMessage(err))
    } finally {
      setStatusBusy(null)
    }
  }

  return (
    <div className='space-y-6'>
      <div className='rounded-2xl border border-border bg-surface p-5 sm:p-6'>
        <div className='flex flex-wrap items-start justify-between gap-3'>
          <div className='min-w-0'>
            <div className='flex flex-wrap items-center gap-2'>
              <h2 className='text-xl font-semibold tracking-tight text-foreground'>
                {request.title}
              </h2>
              <StatusBadge status={request.status} />
            </div>
            <p className='mt-2 max-w-2xl whitespace-pre-line text-sm leading-6 text-muted'>
              {request.description}
            </p>
          </div>
          {canWrite ? (
            <div className='flex flex-wrap gap-1.5'>
              {(['open', 'closed', 'cancelled'] as RequestStatus[]).map((status) => {
                const disabled =
                  request.status === status ||
                  Boolean(statusBusy) ||
                  (role === 'officer' && status !== 'open')
                return (
                  <button
                    key={status}
                    type='button'
                    onClick={() => void changeStatus(status)}
                    disabled={disabled}
                    className='inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs font-semibold capitalize text-muted transition hover:bg-background hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40'
                  >
                    {statusBusy === status ? (
                      <Loader2 size={11} className='animate-spin' />
                    ) : null}
                    {status}
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>

        {statusError ? (
          <div className='mt-3'>
            <Alert>{statusError}</Alert>
          </div>
        ) : null}

        <div className='mt-4 grid gap-3 sm:grid-cols-3'>
          <div className='rounded-xl border border-border bg-background p-3'>
            <p className={labelClass}>Budget</p>
            <p className='mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground'>
              <Wallet size={14} className='text-primary' />
              {request.budget
                ? formatMicros(request.budget.amountMicros, request.budget.currency)
                : 'Not set'}
            </p>
          </div>
          <div className='rounded-xl border border-border bg-background p-3'>
            <p className={labelClass}>Required delivery</p>
            <p className='mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground'>
              <CalendarDays size={14} className='text-primary' />
              {formatDate(request.requiredDeliveryDate)}
            </p>
          </div>
          <div className='rounded-xl border border-border bg-background p-3'>
            <p className={labelClass}>Line items</p>
            <p className='mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground'>
              <FileText size={14} className='text-primary' />
              {request.items.length}
            </p>
          </div>
        </div>

        <div className='mt-4'>
          <p className={labelClass}>Requirements</p>
          <ul className='mt-2 divide-y divide-border rounded-xl border border-border bg-background'>
            {request.items.map((item, index) => (
              <li key={index} className='px-3 py-2.5 text-sm'>
                <div className='flex items-start justify-between gap-3'>
                  <span className='text-foreground'>{item.description}</span>
                  <span className='shrink-0 text-xs font-medium text-muted'>
                    {item.quantity} {item.unit}
                  </span>
                </div>
                {item.specifications ? (
                  <p className='mt-1 text-xs leading-5 text-muted'>
                    {item.specifications}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>

        {request.evaluationCriteria ? (
          <div className='mt-4 rounded-xl border border-border bg-background p-3'>
            <p className={labelClass}>Evaluation criteria</p>
            <p className='mt-1 whitespace-pre-line text-sm leading-6 text-muted'>
              {request.evaluationCriteria}
            </p>
          </div>
        ) : null}
      </div>

      <div className='rounded-2xl border border-border bg-surface p-5 sm:p-6'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div>
            <h3 className='flex items-center gap-2 text-base font-semibold text-foreground'>
              <Building2 size={16} className='text-primary' />
              Suppliers
            </h3>
            <p className='mt-1 text-xs text-muted'>
              Suppliers are shared across procurement requests in this
              organization.
            </p>
          </div>
          {canWrite ? (
            <button
              type='button'
              onClick={() => setShowSupplierForm(true)}
              className={buttonSecondary}
            >
              <Plus size={14} />
              Add supplier
            </button>
          ) : null}
        </div>

        {suppliersError ? (
          <div className='mt-3'>
            <Alert>{suppliersError}</Alert>
          </div>
        ) : null}

        {suppliersLoading && suppliers.length === 0 ? (
          <div className='mt-3'>
            <Spinner label='Loading suppliers…' />
          </div>
        ) : suppliers.length === 0 ? (
          <p className='mt-3 text-sm text-muted'>
            No suppliers yet. Add the supplier before uploading their
            quotation.
          </p>
        ) : (
          <div className='mt-3 flex flex-wrap gap-2'>
            {suppliers.map((supplier) => (
              <span
                key={supplier.id}
                className='inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground'
              >
                <Building2 size={12} className='text-primary' />
                {supplier.name}
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        {canWrite ? (
          <QuotationUploader
            orgId={orgId}
            requestId={request.id}
            suppliers={suppliers}
            suggestedCurrency={request.budget?.currency ?? null}
            onSaved={() => undefined}
          />
        ) : (
          <Alert tone='info'>
            Your role can view procurement records but cannot upload or edit
            quotations.
          </Alert>
        )}
      </div>

      <div className='space-y-4'>
        <SectionHeading
          title='Supplier quotations'
          description='Each document is stored privately, extracted, and recalculated. Review warnings and correct values before comparing.'
        />
        {quotations.error ? <Alert>{quotations.error}</Alert> : null}
        {quotations.loading && quotations.data.length === 0 ? (
          <div className='rounded-2xl border border-border bg-surface p-4'>
            <Spinner label='Loading quotations…' />
          </div>
        ) : quotations.data.length === 0 ? (
          <EmptyState
            icon={<FileText size={22} />}
            title='No quotations yet'
            body='Upload a supplier PDF or CSV to extract line items, delivery, warranty, tax, and payment terms.'
          />
        ) : (
          <div className='grid gap-4 xl:grid-cols-2'>
            {quotations.data.map((quotation) => (
              <QuotationCard
                key={`${quotation.id}-${quotation.revision}`}
                orgId={orgId}
                quotation={quotation}
                canEdit={canWrite}
                onUpdated={() => undefined}
              />
            ))}
          </div>
        )}
      </div>

      <ComparisonPanel
        orgId={orgId}
        role={role}
        request={request}
        quotations={quotations.data}
        suppliers={suppliers}
        comparisons={comparisons.data}
        comparisonsLoading={comparisons.loading}
        comparisonsError={comparisons.error}
      />

      {showSupplierForm ? (
        <Modal
          title='Add supplier'
          onClose={() => setShowSupplierForm(false)}
        >
          <SupplierForm
            orgId={orgId}
            onCancel={() => setShowSupplierForm(false)}
            onCreated={() => setShowSupplierForm(false)}
          />
        </Modal>
      ) : null}
    </div>
  )
}
