'use client'

import { useEffect, useRef, useState } from 'react'
import { addDoc, collection, onSnapshot } from 'firebase/firestore'
import { Loader2, Settings2 } from 'lucide-react'
import { useAuth } from './AuthProvider'
import { getFirebaseDb } from '@/lib/firebase'
import { getBillingReturnUrls } from '@/lib/billing'

export default function ManageSubscriptionButton() {
  const { user } = useAuth()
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
    if (!user) {
      setError('You must be signed in.')
      return
    }

    const db = getFirebaseDb()
    if (!db) {
      setError('Firestore is not available.')
      return
    }

    setLoading(true)
    try {
      const { portalReturn } = getBillingReturnUrls()
      const ref = await addDoc(
        collection(db, 'customers', user.uid, 'portal_links'),
        { return_url: portalReturn },
      )

      unsubscribeRef.current?.()
      unsubscribeRef.current = onSnapshot(
        ref,
        (snapshot) => {
          const data = snapshot.data()
          if (!data) return

          const failure = data.error as { message?: string } | undefined
          if (failure) {
            setError(failure.message ?? 'Could not open the billing portal.')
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
      setError(
        err instanceof Error ? err.message : 'Could not open the billing portal.',
      )
      setLoading(false)
    }
  }

  return (
    <>
      <button
        type='button'
        onClick={handleClick}
        disabled={loading}
        className='inline-flex items-center justify-center gap-2 rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-60'
      >
        {loading ? (
          <Loader2 size={15} className='animate-spin' />
        ) : (
          <Settings2 size={15} />
        )}
        {loading ? 'Opening portal…' : 'Manage subscription'}
      </button>
      {error ? (
        <p className='mt-2 text-center text-xs text-rose-600'>{error}</p>
      ) : null}
    </>
  )
}
