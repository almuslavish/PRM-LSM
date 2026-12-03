'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  LogOut,
  Mail,
  MailCheck,
  RefreshCw,
  Send,
  User as UserIcon,
} from 'lucide-react'
import SiteHeader from '@/components/SiteHeader'
import { useAuth } from '@/components/AuthProvider'
import UpgradeButton from '@/components/UpgradeButton'
import ManageSubscriptionButton from '@/components/ManageSubscriptionButton'
import { useSubscription } from '@/components/useSubscription'
import { getAuthErrorMessage } from '@/lib/auth-errors'

function formatDate(value: string | undefined) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export default function AccountPage() {
  const router = useRouter()
  const {
    user,
    loading,
    configured,
    emailVerified,
    signOut,
    sendVerificationEmail,
    refreshUser,
  } = useAuth()
  const subscription = useSubscription()
  const [signingOut, setSigningOut] = useState(false)
  const [resending, setResending] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [verifyStatus, setVerifyStatus] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  useEffect(() => {
    if (!loading && configured && !user) {
      router.replace('/sign-in')
    }
  }, [loading, configured, user, router])

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await signOut()
      router.push('/')
    } finally {
      setSigningOut(false)
    }
  }

  const handleResend = async () => {
    setVerifyStatus(null)
    setResending(true)
    try {
      await sendVerificationEmail()
      setVerifyStatus({
        type: 'success',
        text: 'Verification email sent. Check your inbox.',
      })
    } catch (err) {
      setVerifyStatus({ type: 'error', text: getAuthErrorMessage(err) })
    } finally {
      setResending(false)
    }
  }

  const handleRefresh = async () => {
    setVerifyStatus(null)
    setRefreshing(true)
    try {
      await refreshUser()
      if (!user?.emailVerified) {
        setVerifyStatus({
          type: 'error',
          text: 'Not verified yet. Open the link in your email, then try again.',
        })
      }
    } catch (err) {
      setVerifyStatus({ type: 'error', text: getAuthErrorMessage(err) })
    } finally {
      setRefreshing(false)
    }
  }

  const name = user?.displayName?.trim() || user?.email || 'Your account'
  const memberSince = formatDate(user?.metadata.creationTime)

  return (
    <div className='flex min-h-screen flex-col'>
      <SiteHeader />
      <main className='flex flex-1 items-center justify-center px-6 py-16'>
        {loading || (configured && !user) ? (
          <div className='flex items-center gap-2 text-sm text-muted'>
            <Loader2 size={16} className='animate-spin' />
            Loading your account…
          </div>
        ) : !configured ? (
          <div className='mx-auto flex max-w-md gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-800'>
            <AlertCircle size={18} className='mt-0.5 shrink-0' />
            <p>
              Firebase is not configured, so accounts are unavailable. Add the{' '}
              <code className='font-mono'>NEXT_PUBLIC_FIREBASE_*</code>{' '}
              environment variables to enable sign-in.
            </p>
          </div>
        ) : (
          <div className='w-full max-w-md rounded-2xl border border-border bg-surface p-6 sm:p-8'>
            <span className='grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary'>
              <UserIcon size={22} />
            </span>
            <h1 className='mt-5 text-2xl font-semibold tracking-tight text-foreground'>
              {name}
            </h1>
            <p className='mt-1 flex items-center gap-1.5 text-sm text-muted'>
              <Mail size={14} />
              {user?.email}
            </p>

            {!emailVerified ? (
              <div className='mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4'>
                <p className='flex items-center gap-2 text-sm font-semibold text-amber-800'>
                  <MailCheck size={16} />
                  Verify your email
                </p>
                <p className='mt-1 text-xs leading-5 text-amber-800'>
                  We sent a verification link to your inbox. Confirm your email
                  to secure your account.
                </p>

                {verifyStatus ? (
                  <p
                    role='status'
                    className={`mt-3 flex items-start gap-1.5 text-xs ${
                      verifyStatus.type === 'success'
                        ? 'text-emerald-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {verifyStatus.type === 'success' ? (
                      <CheckCircle2 size={14} className='mt-0.5 shrink-0' />
                    ) : (
                      <AlertCircle size={14} className='mt-0.5 shrink-0' />
                    )}
                    {verifyStatus.text}
                  </p>
                ) : null}

                <div className='mt-3 flex flex-wrap gap-2'>
                  <button
                    type='button'
                    onClick={handleResend}
                    disabled={resending || refreshing}
                    className='inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60'
                  >
                    {resending ? (
                      <Loader2 size={13} className='animate-spin' />
                    ) : (
                      <Send size={13} />
                    )}
                    Resend email
                  </button>
                  <button
                    type='button'
                    onClick={handleRefresh}
                    disabled={resending || refreshing}
                    className='inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60'
                  >
                    {refreshing ? (
                      <Loader2 size={13} className='animate-spin' />
                    ) : (
                      <RefreshCw size={13} />
                    )}
                    I&apos;ve verified
                  </button>
                </div>
              </div>
            ) : null}

            {memberSince ? (
              <p className='mt-4 text-xs uppercase tracking-wide text-muted'>
                Member since {memberSince}
              </p>
            ) : null}

            <div className='mt-6 rounded-xl border border-border bg-background p-4'>
              <div className='flex items-center justify-between gap-3'>
                <div>
                  <p className='text-sm font-semibold text-foreground'>Plan</p>
                  <p className='mt-0.5 text-xs text-muted'>
                    {subscription.loading
                      ? 'Checking…'
                      : subscription.active
                        ? 'Sourcing (Premium)'
                        : 'Explorer (Free)'}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    subscription.active
                      ? 'bg-primary/10 text-primary'
                      : 'bg-border text-muted'
                  }`}
                >
                  {subscription.active ? 'Active' : 'Free'}
                </span>
              </div>

              {subscription.error ? (
                <p className='mt-2 text-xs text-rose-600'>
                  {subscription.error}
                </p>
              ) : null}

              <div className='mt-3'>
                {subscription.active ? (
                  <ManageSubscriptionButton />
                ) : (
                  <UpgradeButton />
                )}
              </div>
            </div>

            <div className='mt-6 flex flex-col gap-2'>
              <Link
                href='/#suppliers'
                className='inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90'
              >
                Browse suppliers
                <ArrowRight size={15} />
              </Link>
              <button
                type='button'
                onClick={handleSignOut}
                disabled={signingOut}
                className='inline-flex items-center justify-center gap-2 rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-60'
              >
                {signingOut ? (
                  <Loader2 size={15} className='animate-spin' />
                ) : (
                  <LogOut size={15} />
                )}
                Sign out
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
