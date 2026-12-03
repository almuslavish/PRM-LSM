'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MailQuestion,
} from 'lucide-react'
import { getAuthErrorMessage } from '@/lib/auth-errors'
import { useAuth } from './AuthProvider'

const fieldClass =
  'w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary'

export default function ForgotPasswordForm() {
  const { configured, sendPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (!email.trim()) {
      setError('Enter your email address.')
      return
    }

    setSubmitting(true)
    try {
      await sendPasswordReset(email)
      setSent(true)
    } catch (err) {
      setError(getAuthErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className='mx-auto w-full max-w-md'>
      <div className='rounded-2xl border border-border bg-surface p-6 sm:p-8'>
        <span className='grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary'>
          <MailQuestion size={20} />
        </span>
        <h1 className='mt-5 text-2xl font-semibold tracking-tight text-foreground'>
          Reset your password
        </h1>
        <p className='mt-2 text-sm leading-6 text-muted'>
          Enter the email linked to your account and we&apos;ll send a reset
          link.
        </p>

        {!configured ? (
          <div className='mt-6 flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-800'>
            <AlertCircle size={16} className='mt-0.5 shrink-0' />
            <p>
              Firebase is not configured. Add the{' '}
              <code className='font-mono'>NEXT_PUBLIC_FIREBASE_*</code>{' '}
              environment variables to enable password resets.
            </p>
          </div>
        ) : null}

        {sent ? (
          <div
            role='status'
            className='mt-6 flex gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm leading-6 text-emerald-800'
          >
            <CheckCircle2 size={16} className='mt-0.5 shrink-0' />
            <p>
              If an account exists for <strong>{email.trim()}</strong>, a reset
              link is on its way. Check your inbox and spam folder.
            </p>
          </div>
        ) : null}

        {error ? (
          <div
            role='alert'
            className='mt-6 flex gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700'
          >
            <AlertCircle size={16} className='mt-0.5 shrink-0' />
            <p>{error}</p>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className='mt-6 space-y-4'>
          <div>
            <label
              htmlFor='email'
              className='mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted'
            >
              Work email
            </label>
            <input
              id='email'
              type='email'
              autoComplete='email'
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={!configured || submitting}
              className={fieldClass}
              placeholder='you@company.com'
            />
          </div>

          <button
            type='submit'
            disabled={!configured || submitting}
            className='inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60'
          >
            {submitting ? <Loader2 size={16} className='animate-spin' /> : null}
            {sent ? 'Send again' : 'Send reset link'}
          </button>
        </form>

        <Link
          href='/sign-in'
          className='mt-6 inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-primary transition hover:underline'
        >
          <ArrowLeft size={14} />
          Back to sign in
        </Link>
      </div>
    </div>
  )
}
