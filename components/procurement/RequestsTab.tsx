'use client'

import { useState } from 'react'
import {
  CalendarDays,
  ClipboardList,
  Plus,
  Wallet,
} from 'lucide-react'
import type {
  MembershipRole,
  ProcurementRequest,
  Supplier,
} from '@/lib/procurement/schemas'
import { writeRoles } from '@/lib/procurement/schemas'
import { formatMicros } from '@/lib/procurement/money'
import type { LiveState } from './hooks'
import {
  Alert,
  buttonPrimary,
  EmptyState,
  Modal,
  SectionHeading,
  Spinner,
  StatusBadge,
} from './ui'
import RequestForm from './RequestForm'
import RequestDetail from './RequestDetail'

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

export default function RequestsTab({
  orgId,
  role,
  requests,
  suppliers,
}: {
  orgId: string
  role: MembershipRole
  requests: LiveState<ProcurementRequest>
  suppliers: LiveState<Supplier>
}) {
  const [showCreate, setShowCreate] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const canWrite = writeRoles.includes(role)
  const effectiveSelectedId =
    selectedId && requests.data.some((request) => request.id === selectedId)
      ? selectedId
      : requests.data[0]?.id ?? null

  const selected =
    requests.data.find((request) => request.id === effectiveSelectedId) ?? null

  return (
    <div className='space-y-5'>
      <SectionHeading
        eyebrow='First workflow'
        title='Requests, quotations, and supplier comparisons'
        description='Create a request, upload supplier quotations, correct extracted values, compare calculated totals, and save an AI-assisted recommendation for human review.'
        action={
          canWrite ? (
            <button
              type='button'
              onClick={() => setShowCreate(true)}
              className={buttonPrimary}
            >
              <Plus size={15} />
              New request
            </button>
          ) : null
        }
      />

      {requests.error ? <Alert>{requests.error}</Alert> : null}

      {requests.loading && requests.data.length === 0 ? (
        <div className='rounded-2xl border border-border bg-surface p-6'>
          <Spinner label='Loading procurement requests…' />
        </div>
      ) : requests.data.length === 0 ? (
        <EmptyState
          icon={<ClipboardList size={22} />}
          title='No procurement requests yet'
          body='A request captures the products, quantities, specifications, budget, delivery date, and evaluation criteria used by every quotation analysis.'
          action={
            canWrite ? (
              <button
                type='button'
                onClick={() => setShowCreate(true)}
                className={buttonPrimary}
              >
                <Plus size={15} />
                Create the first request
              </button>
            ) : (
              <span className='text-sm text-muted'>
                Ask a procurement manager or officer to create a request.
              </span>
            )
          }
        />
      ) : (
        <div className='grid gap-5 lg:grid-cols-[320px_1fr]'>
          <div className='space-y-2'>
            {requests.data.map((request) => {
              const active = request.id === effectiveSelectedId
              return (
                <button
                  key={request.id}
                  type='button'
                  onClick={() => setSelectedId(request.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-primary bg-primary/5'
                      : 'border-border bg-surface hover:border-primary/40'
                  }`}
                >
                  <div className='flex items-start justify-between gap-2'>
                    <h3 className='text-sm font-semibold leading-5 text-foreground'>
                      {request.title}
                    </h3>
                    <StatusBadge status={request.status} />
                  </div>
                  <p className='mt-2 line-clamp-2 text-xs leading-5 text-muted'>
                    {request.description}
                  </p>
                  <div className='mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted'>
                    <span className='inline-flex items-center gap-1'>
                      <ClipboardList size={12} />
                      {request.items.length} line
                      {request.items.length === 1 ? '' : 's'}
                    </span>
                    <span className='inline-flex items-center gap-1'>
                      <CalendarDays size={12} />
                      {formatDate(request.requiredDeliveryDate)}
                    </span>
                    {request.budget ? (
                      <span className='inline-flex items-center gap-1'>
                        <Wallet size={12} />
                        {formatMicros(
                          request.budget.amountMicros,
                          request.budget.currency,
                        )}
                      </span>
                    ) : null}
                  </div>
                </button>
              )
            })}
          </div>

          <div>
            {selected ? (
              <RequestDetail
                orgId={orgId}
                role={role}
                request={selected}
                suppliers={suppliers.data}
                suppliersLoading={suppliers.loading}
                suppliersError={suppliers.error}
                onRequestChanged={() => undefined}
              />
            ) : null}
          </div>
        </div>
      )}

      {showCreate ? (
        <Modal
          title='Create procurement request'
          onClose={() => setShowCreate(false)}
          wide
        >
          <RequestForm
            orgId={orgId}
            onCancel={() => setShowCreate(false)}
            onCreated={(request) => {
              setSelectedId(request.id)
              setShowCreate(false)
            }}
          />
        </Modal>
      ) : null}
    </div>
  )
}
