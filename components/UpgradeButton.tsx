'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { addDoc, collection, onSnapshot } from 'firebase/firestore'
import { Loader2, Sparkles } from 'lucide-react'
import { useAuth } from './AuthProvider'
import { getFirebaseDb } from '@/lib/firebase'
import {
  getBillingReturnUrls,
  getStripePriceId,
  isBillingConfigured,
} from '@/lib/billing'

const defaultClass =
  'inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60'

export default function UpgradeButton({
  className = defaultClass,
  label = 'Upgrade to Sourcing',
}: {
  className?: string
  label?: string
}) {
  const router = useRouter()
  const { user, configured } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const unsubscribeRef = useRef<(() => void) | null>(null)

  useEffect(
    () => () => {
      unsubscribeRef.current?.()
    },
    [],
  )

  const handleClick = async () => {
    setError('')

    if (!isBillingConfigured()) {
      setError('Billing is not configured yet.')
      return
    }
    if (!configured) {
      setError('Accounts are not configured yet.')
      return
    }
    if (!user) {
      router.push('/sign-in')
      return
    }

    const db = getFirebaseDb()
    if (!db) {
      setError('Firestore is not available.')
      return
    }

    setLoading(true)
    try {
      const { success, cancel } = getBillingReturnUrls()
      const ref = await addDoc(
        collection(db, 'customers', user.uid, 'checkout_sessions'),
        {
          price: getStripePriceId(),
          success_url: success,
          cancel_url: cancel,
        },
      )

      unsubscribeRef.current?.()
      unsubscribeRef.current = onSnapshot(
        ref,
        (snapshot) => {
          const data = snapshot.data()
          if (!data) return

          const failure = data.error as { message?: string } | undefined
          if (failure) {
            setError(failure.message ?? 'Could not start checkout.')
            setLoading(false)
            unsubscribeRef.current?.()
            return
          }

          if (typeof data.url === 'string' && data.url) {
            unsubscribeRef.current?.()
            window.location.assign(data.url)
          }
        },
        (err) => {
          setError(err.message)
          setLoading(false)
          unsubscribeRef.current?.()
        },
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start checkout.')
      setLoading(false)
    }
  }

  return (
    <>
      <button
        type='button'
        onClick={handleClick}
        disabled={loading}
        className={className}
      >
        {loading ? (
          <Loader2 size={16} className='animate-spin' />
        ) : (
          <Sparkles size={16} />
        )}
        {loading ? 'Opening checkout…' : label}
      </button>
      {error ? (
        <p className='mt-2 text-center text-xs text-rose-600'>{error}</p>
      ) : null}
    </>
  )
}
