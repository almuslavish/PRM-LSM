'use client'

import type { ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react'

export const inputClass =
  'w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none transition placeholder:text-muted/70 focus:border-primary'

export const labelClass =
  'text-xs font-semibold uppercase tracking-wide text-muted'

export const buttonPrimary =
  'inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60'

export const buttonSecondary =
  'inline-flex items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-60'

export const buttonAccent =
  'inline-flex items-center justify-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60'

export function Spinner({ label }: { label?: string }) {
  return (
    <span className='inline-flex items-center gap-2 text-sm text-muted'>
      <Loader2 size={15} className='animate-spin' />
      {label ?? 'Loading…'}
    </span>
  )
}

export function Alert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'success' | 'info' | 'warning'
  children: ReactNode
}) {
  const tones = {
    error: 'border-rose-300 bg-rose-50 text-rose-800',
    success: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    info: 'border-sky-300 bg-sky-50 text-sky-800',
    warning: 'border-amber-300 bg-amber-50 text-amber-800',
  } as const

  const Icon = tone === 'success' ? CheckCircle2 : AlertCircle

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2 rounded-xl border p-3 text-sm leading-6 ${tones[tone]}`}
    >
      <Icon size={17} className='mt-0.5 shrink-0' />
      <div>{children}</div>
    </div>
  )
}

const statusTones: Record<string, string> = {
  open: 'bg-sky-50 text-sky-700',
  draft: 'bg-border text-muted',
  closed: 'bg-slate-100 text-slate-600',
  cancelled: 'bg-rose-50 text-rose-700',
  extracted: 'bg-amber-50 text-amber-800',
  reviewed: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-rose-50 text-rose-700',
  pending: 'bg-amber-50 text-amber-800',
  approved: 'bg-emerald-50 text-emerald-700',
  changes_requested: 'bg-sky-50 text-sky-700',
  active: 'bg-emerald-50 text-emerald-700',
  invited: 'bg-amber-50 text-amber-800',
  disabled: 'bg-border text-muted',
}

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase()
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
        statusTones[normalized] ?? 'bg-primary/10 text-primary'
      }`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  )
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className='flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-background px-6 py-12 text-center'>
      <span className='grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary'>
        {icon}
      </span>
      <h3 className='mt-4 text-base font-semibold text-foreground'>{title}</h3>
      <p className='mt-1 max-w-sm text-sm leading-6 text-muted'>{body}</p>
      {action ? <div className='mt-4'>{action}</div> : null}
    </div>
  )
}

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div className='fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/50 p-4 backdrop-blur-sm sm:items-center'>
      <div
        role='dialog'
        aria-modal='true'
        aria-label={title}
        className={`my-8 w-full rounded-2xl border border-border bg-surface p-5 shadow-xl sm:p-6 ${
          wide ? 'max-w-5xl' : 'max-w-xl'
        }`}
      >
        <div className='flex items-start justify-between gap-4'>
          <h2 className='text-lg font-semibold text-foreground'>{title}</h2>
          <button
            type='button'
            onClick={onClose}
            className='grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-background hover:text-foreground'
            aria-label='Close'
          >
            <X size={17} />
          </button>
        </div>
        <div className='mt-4'>{children}</div>
      </div>
    </div>
  )
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className='flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between'>
      <div>
        {eyebrow ? (
          <p className='text-xs font-semibold uppercase tracking-[0.2em] text-primary'>
            {eyebrow}
          </p>
        ) : null}
        <h2 className='mt-1 text-xl font-semibold tracking-tight text-foreground'>
          {title}
        </h2>
        {description ? (
          <p className='mt-1 max-w-2xl text-sm leading-6 text-muted'>
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  )
}
