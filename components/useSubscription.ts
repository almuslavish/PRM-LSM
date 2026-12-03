'use client'

import { useEffect, useState } from 'react'
import { collection, onSnapshot } from 'firebase/firestore'
import { useAuth } from './AuthProvider'
import { getFirebaseDb } from '@/lib/firebase'
import { isActiveSubscriptionStatus } from '@/lib/billing'

export type SubscriptionState = {
  loading: boolean
  active: boolean
  status: string | null
  error: string | null
}

const idle: SubscriptionState = {
  loading: false,
  active: false,
  status: null,
  error: null,
}

type StoredState = {
  uid: string
  active: boolean
  status: string | null
  error: string | null
}

export function useSubscription(): SubscriptionState {
  const { user, configured } = useAuth()
  const uid = user?.uid ?? null
  const enabled = configured && Boolean(uid)
  const [data, setData] = useState<StoredState | null>(null)

  useEffect(() => {
    if (!enabled || !uid) return
    const db = getFirebaseDb()
    if (!db) return

    return onSnapshot(
      collection(db, 'customers', uid, 'subscriptions'),
      (snapshot) => {
        let status: string | null = null
        snapshot.forEach((doc) => {
          const next = doc.get('status')
          if (!status && isActiveSubscriptionStatus(next)) {
            status = next as string
          }
        })
        setData({ uid, active: Boolean(status), status, error: null })
      },
      (error) => {
        setData({ uid, active: false, status: null, error: error.message })
      },
    )
  }, [enabled, uid])

  if (!enabled) return idle
  if (!data || data.uid !== uid) return { ...idle, loading: true }
  return {
    loading: false,
    active: data.active,
    status: data.status,
    error: data.error,
  }
}
