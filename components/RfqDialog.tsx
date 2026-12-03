'use client'

import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import { CheckCircle2, Copy, Loader2, Mail, X } from 'lucide-react'
import type { Supplier } from '@/lib/suppliers'
import {
  buildRfqEmail,
  emptyRfqForm,
  getRfqEndpoint,
  hasRfqErrors,
  submitRfq,
  validateRfq,
  type RfqErrors,
  type RfqFormValues,
} from '@/lib/rfq'

function Field({
  label,
  htmlFor,
  error,
  className = '',
  children,
}: {
  label: string
  htmlFor: string
  error?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={className}>
      <label
        htmlFor={htmlFor}
        className='mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted'
      >
        {label}
      </label>
      {children}
      {error ? <p className='mt-1 text-xs text-rose-600'>{error}</p> : null}
    </div>
  )
}

function fieldClass(invalid: boolean) {
  return `w-full rounded-lg border bg-background px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary ${
    invalid ? 'border-rose-400' : 'border-border'
  }`
}

export default function RfqDialog({
  supplier,
  onClose,
}: {
  supplier: Supplier
  onClose: () => void
}) {
  const [values, setValues] = useState<RfqFormValues>({ ...emptyRfqForm })
  const [errors, setErrors] = useState<RfqErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [copied, setCopied] = useState(false)
  const [sending, setSending] = useState(false)
  const [delivery, setDelivery] = useState<'sent' | 'email' | null>(null)
  const [notice, setNotice] = useState('')
  const firstFieldRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeyDown)

    const timer = window.setTimeout(() => firstFieldRef.current?.focus(), 50)

    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
      window.clearTimeout(timer)
    }
  }, [onClose])

  const email = buildRfqEmail(supplier, values)
  const canSubmit = Boolean(getRfqEndpoint())

  const update =
    (field: keyof RfqFormValues) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = event.target.value
      setValues((prev) => ({ ...prev, [field]: value }))
      setErrors((prev) =>
        prev[field] ? { ...prev, [field]: undefined } : prev,
      )
    }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors = validateRfq(values)
    setErrors(nextErrors)
    if (hasRfqErrors(nextErrors)) {
      const firstInvalid = Object.keys(nextErrors)[0]
      document.getElementById(`rfq-${firstInvalid}`)?.focus()
      return
    }

    if (canSubmit) {
      setSending(true)
      const result = await submitRfq(supplier.id, values)
      setSending(false)
      if (result.ok) {
        setDelivery('sent')
        setSubmitted(true)
        return
      }
      setNotice(
        'We could not send your RFQ automatically, so we prepared an email instead.',
      )
    }

    window.location.href = buildRfqEmail(supplier, values).mailto
    setDelivery('email')
    setSubmitted(true)
  }

  const handleCopy = async () => {
    const composed = buildRfqEmail(supplier, values)
    try {
      await navigator.clipboard.writeText(
        `${composed.subject}\n\n${composed.body}`,
      )
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div
      className='fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/50 p-4 backdrop-blur-sm'
      onClick={onClose}
    >
      <div
        role='dialog'
        aria-modal='true'
        aria-labelledby='rfq-title'
        onClick={(event) => event.stopPropagation()}
        className='my-8 w-full max-w-2xl rounded-2xl bg-surface shadow-2xl'
      >
        <div className='flex items-start justify-between gap-4 border-b border-border p-6'>
          <div>
            <p className='text-xs font-semibold uppercase tracking-[0.18em] text-primary'>
              Request for quote
            </p>
            <h2
              id='rfq-title'
              className='mt-1 text-xl font-semibold text-foreground'
            >
              {supplier.name}
            </h2>
            <p className='mt-1 text-sm text-muted'>
              Tell them what you need and we&apos;ll compose an email you can
              send.
            </p>
          </div>
          <button
            type='button'
            onClick={onClose}
            aria-label='Close request for quote'
            className='rounded-lg p-1.5 text-muted transition hover:bg-background hover:text-foreground'
          >
            <X size={20} />
          </button>
        </div>

        {submitted ? (
          <div className='p-8 text-center'>
            <span className='mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary'>
              <CheckCircle2 size={26} />
            </span>
            {delivery === 'sent' ? (
              <>
                <h3 className='mt-4 text-lg font-semibold text-foreground'>
                  Your RFQ was sent
                </h3>
                <p className='mx-auto mt-2 max-w-md text-sm leading-6 text-muted'>
                  We sent your request to {supplier.name}. They&apos;ll reply
                  directly to {values.email.trim()}.
                </p>
              </>
            ) : (
              <>
                <h3 className='mt-4 text-lg font-semibold text-foreground'>
                  Your RFQ is ready to send
                </h3>
                <p className='mx-auto mt-2 max-w-md text-sm leading-6 text-muted'>
                  We opened a pre-filled email to {supplier.name}. Review it,
                  add anything else, and hit send — they&apos;ll reply directly
                  to you.
                </p>
                {notice ? (
                  <p className='mx-auto mt-3 max-w-md rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800'>
                    {notice}
                  </p>
                ) : null}
              </>
            )}
            <div className='mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center'>
              {delivery !== 'sent' ? (
                <a
                  href={email.mailto}
                  className='inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90'
                >
                  <Mail size={15} />
                  Open email again
                </a>
              ) : null}
              <button
                type='button'
                onClick={handleCopy}
                className='inline-flex items-center justify-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition hover:bg-background'
              >
                <Copy size={15} />
                {copied ? 'Copied to clipboard' : 'Copy RFQ'}
              </button>
              {delivery === 'sent' ? (
                <button
                  type='button'
                  onClick={onClose}
                  className='inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90'
                >
                  Done
                </button>
              ) : null}
            </div>
            {delivery !== 'sent' ? (
              <button
                type='button'
                onClick={onClose}
                className='mt-4 text-sm font-medium text-muted transition hover:text-foreground'
              >
                Done
              </button>
            ) : null}
          </div>
        ) : (
          <form onClick={(event) => event.stopPropagation()} onSubmit={handleSubmit} noValidate>
            <div className='grid gap-4 p-6 sm:grid-cols-2'>
              <Field
                label='Contact name *'
                htmlFor='rfq-fullName'
                error={errors.fullName}
              >
                <input
                  ref={firstFieldRef}
                  id='rfq-fullName'
                  type='text'
                  autoComplete='name'
                  value={values.fullName}
                  onChange={update('fullName')}
                  aria-invalid={Boolean(errors.fullName)}
                  className={fieldClass(Boolean(errors.fullName))}
                  placeholder='Jordan Lee'
                />
              </Field>

              <Field
                label='Work email *'
                htmlFor='rfq-email'
                error={errors.email}
              >
                <input
                  id='rfq-email'
                  type='email'
                  autoComplete='email'
                  value={values.email}
                  onChange={update('email')}
                  aria-invalid={Boolean(errors.email)}
                  className={fieldClass(Boolean(errors.email))}
                  placeholder='you@company.com'
                />
              </Field>

              <Field
                label='Company *'
                htmlFor='rfq-company'
                error={errors.company}
                className='sm:col-span-2'
              >
                <input
                  id='rfq-company'
                  type='text'
                  autoComplete='organization'
                  value={values.company}
                  onChange={update('company')}
                  aria-invalid={Boolean(errors.company)}
                  className={fieldClass(Boolean(errors.company))}
                  placeholder='Acme Retail Co.'
                />
              </Field>

              <Field
                label='Product / specification *'
                htmlFor='rfq-product'
                error={errors.product}
                className='sm:col-span-2'
              >
                <input
                  id='rfq-product'
                  type='text'
                  value={values.product}
                  onChange={update('product')}
                  aria-invalid={Boolean(errors.product)}
                  className={fieldClass(Boolean(errors.product))}
                  placeholder='Custom mailer boxes, 30×20×10 cm, recycled board'
                />
              </Field>

              <Field
                label='Quantity *'
                htmlFor='rfq-quantity'
                error={errors.quantity}
              >
                <input
                  id='rfq-quantity'
                  type='number'
                  min={1}
                  step={1}
                  inputMode='numeric'
                  value={values.quantity}
                  onChange={update('quantity')}
                  aria-invalid={Boolean(errors.quantity)}
                  className={fieldClass(Boolean(errors.quantity))}
                  placeholder='5000'
                />
              </Field>

              <Field
                label='Target unit price'
                htmlFor='rfq-targetUnitPrice'
                error={errors.targetUnitPrice}
              >
                <input
                  id='rfq-targetUnitPrice'
                  type='text'
                  inputMode='decimal'
                  value={values.targetUnitPrice}
                  onChange={update('targetUnitPrice')}
                  aria-invalid={Boolean(errors.targetUnitPrice)}
                  className={fieldClass(Boolean(errors.targetUnitPrice))}
                  placeholder='Optional, e.g. $0.85'
                />
              </Field>

              <Field
                label='Target lead time (days)'
                htmlFor='rfq-targetLeadTime'
                error={errors.targetLeadTime}
              >
                <input
                  id='rfq-targetLeadTime'
                  type='number'
                  min={1}
                  step={1}
                  inputMode='numeric'
                  value={values.targetLeadTime}
                  onChange={update('targetLeadTime')}
                  aria-invalid={Boolean(errors.targetLeadTime)}
                  className={fieldClass(Boolean(errors.targetLeadTime))}
                  placeholder='Optional, e.g. 21'
                />
              </Field>

              <Field
                label='Delivery country / region *'
                htmlFor='rfq-destination'
                error={errors.destination}
              >
                <input
                  id='rfq-destination'
                  type='text'
                  value={values.destination}
                  onChange={update('destination')}
                  aria-invalid={Boolean(errors.destination)}
                  className={fieldClass(Boolean(errors.destination))}
                  placeholder='United States'
                />
              </Field>

              <Field
                label='Requirements *'
                htmlFor='rfq-message'
                error={errors.message}
                className='sm:col-span-2'
              >
                <textarea
                  id='rfq-message'
                  rows={4}
                  value={values.message}
                  onChange={update('message')}
                  aria-invalid={Boolean(errors.message)}
                  className={`${fieldClass(Boolean(errors.message))} resize-y`}
                  placeholder='Share specs, certifications you need, packaging, deadlines, and any questions.'
                />
              </Field>
            </div>

            <div className='flex flex-col-reverse gap-3 border-t border-border p-5 sm:flex-row sm:items-center sm:justify-between'>
              <p className='text-xs text-muted'>
                {canSubmit
                  ? 'Sent via Sourcely · Replies go to your email'
                  : 'Opens your email app · No account needed'}
              </p>
              <div className='flex justify-end gap-2'>
                <button
                  type='button'
                  onClick={onClose}
                  className='rounded-full px-4 py-2 text-sm font-semibold text-muted transition hover:text-foreground'
                >
                  Cancel
                </button>
                <button
                  type='submit'
                  disabled={sending}
                  className='inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60'
                >
                  {sending ? (
                    <>
                      <Loader2 size={15} className='animate-spin' />
                      Sending RFQ…
                    </>
                  ) : (
                    <>
                      {canSubmit ? 'Send RFQ' : 'Create RFQ email'}
                      <Mail size={15} />
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
