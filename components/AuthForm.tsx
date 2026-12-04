'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, LogIn, UserPlus } from 'lucide-react'
import { getAuthErrorMessage } from '@/lib/auth-errors'
import { useAuth } from './AuthProvider'

type Mode = 'sign-in' | 'sign-up'

const copy = {
  'sign-in': {
    title: 'Welcome back',
    subtitle: 'Sign in to manage your RFQs and shortlisted suppliers.',
    action: 'Sign in',
    altPrompt: 'New to Sourcely?',
    altLabel: 'Create an account',
    altHref: '/sign-up',
  },
  'sign-up': {
    title: 'Create your account',
    subtitle: 'Save suppliers, send RFQs, and track your sourcing in one place.',
    action: 'Create account',
    altPrompt: 'Already have an account?',
    altLabel: 'Sign in',
    altHref: '/sign-in',
  },
} as const

const fieldClass =
  'w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary'

export default function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter()
  const { configured, user, loading, signIn, signUp, signInWithGoogle } =
    useAuth()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [nextPath] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null
    const requested = new URLSearchParams(window.location.search).get('next')
    if (
      requested &&
      requested.startsWith('/') &&
      !requested.startsWith('//') &&
      !requested.startsWith('/\\')
    ) {
      return requested
    }
    return null
  })

  const content = copy[mode]
  const busy = submitting || googleLoading
  const destination = nextPath ?? '/account'

  useEffect(() => {
    if (!loading && user) {
      router.replace(destination)
    }
  }, [loading, user, router, destination])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (!email.trim()) {
      setError('Enter your email address.')
      return
    }

    if (!password) {
      setError('Enter your password.')
      return
    }

    if (mode === 'sign-up') {
      if (!fullName.trim()) {
        setError('Enter your name.')
        return
      }
      if (password.length < 6) {
        setError('Use a password with at least 6 characters.')
        return
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }
    }

    setSubmitting(true)
    try {
      if (mode === 'sign-up') {
        await signUp({ fullName, email: email.trim(), password })
      } else {
        await signIn(email.trim(), password)
      }
      router.push(destination)
    } catch (err) {
      setError(getAuthErrorMessage(err))
      setSubmitting(false)
    }
  }

  const handleGoogle = async () => {
    setError('')
    setGoogleLoading(true)
    try {
      await signInWithGoogle()
      router.push(destination)
    } catch (err) {
      setError(getAuthErrorMessage(err))
      setGoogleLoading(false)
    }
  }

  return (
    <div className='mx-auto w-full max-w-md'>
      <div className='rounded-2xl border border-border bg-surface p-6 sm:p-8'>
        <span className='grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary'>
          {mode === 'sign-up' ? <UserPlus size={20} /> : <LogIn size={20} />}
        </span>
        <h1 className='mt-5 text-2xl font-semibold tracking-tight text-foreground'>
          {content.title}
        </h1>
        <p className='mt-2 text-sm leading-6 text-muted'>{content.subtitle}</p>

        {!configured ? (
          <div className='mt-6 flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-800'>
            <AlertCircle size={16} className='mt-0.5 shrink-0' />
            <p>
              Firebase is not configured. Add the{' '}
              <code className='font-mono'>NEXT_PUBLIC_FIREBASE_*</code>{' '}
              environment variables to enable authentication.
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
          {mode === 'sign-up' ? (
            <div>
              <label
                htmlFor='fullName'
                className='mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted'
              >
                Full name
              </label>
              <input
                id='fullName'
                type='text'
                autoComplete='name'
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                disabled={!configured || busy}
                className={fieldClass}
                placeholder='Ada Lovelace'
              />
            </div>
          ) : null}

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
              disabled={!configured || busy}
              className={fieldClass}
              placeholder='you@company.com'
            />
          </div>

          <div>
            <div className='mb-1.5 flex items-center justify-between'>
              <label
                htmlFor='password'
                className='block text-xs font-semibold uppercase tracking-wide text-muted'
              >
                Password
              </label>
              {mode === 'sign-in' ? (
                <Link
                  href='/forgot-password'
                  className='text-xs font-semibold text-primary transition hover:underline'
                >
                  Forgot password?
                </Link>
              ) : null}
            </div>
            <input
              id='password'
              type='password'
              autoComplete={
                mode === 'sign-up' ? 'new-password' : 'current-password'
              }
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={!configured || busy}
              className={fieldClass}
              placeholder='••••••••'
            />
          </div>

          {mode === 'sign-up' ? (
            <div>
              <label
                htmlFor='confirmPassword'
                className='mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted'
              >
                Confirm password
              </label>
              <input
                id='confirmPassword'
                type='password'
                autoComplete='new-password'
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                disabled={!configured || busy}
                className={fieldClass}
                placeholder='••••••••'
              />
            </div>
          ) : null}

          <button
            type='submit'
            disabled={!configured || busy}
            className='inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60'
          >
            {submitting ? <Loader2 size={16} className='animate-spin' /> : null}
            {content.action}
          </button>
        </form>

        <div className='my-5 flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-muted'>
          <span className='h-px flex-1 bg-border' />
          or
          <span className='h-px flex-1 bg-border' />
        </div>

        <button
          type='button'
          onClick={handleGoogle}
          disabled={!configured || busy}
          className='inline-flex w-full items-center justify-center gap-2 rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-60'
        >
          {googleLoading ? (
            <Loader2 size={16} className='animate-spin' />
          ) : (
            <span className='font-heading text-base font-bold text-primary'>G</span>
          )}
          Continue with Google
        </button>

        <p className='mt-6 text-center text-sm text-muted'>
          {content.altPrompt}{' '}
          <Link
            href={content.altHref}
            className='font-semibold text-primary transition hover:underline'
          >
            {content.altLabel}
          </Link>
        </p>
      </div>
    </div>
  )
}
