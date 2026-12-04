'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  subscribeToAuditLogs,
  subscribeToComparisons,
  subscribeToMembers,
  subscribeToQuotations,
  subscribeToRecentComparisons,
  subscribeToRecentQuotations,
  subscribeToRequests,
  subscribeToSuppliers,
  subscribeToTenders,
} from '@/lib/procurement/client'
import type {
  AuditLog,
  Comparison,
  Membership,
  ProcurementRequest,
  Quotation,
  Supplier,
  TenderRecord,
} from '@/lib/procurement/schemas'

export type LiveState<T> = {
  data: T[]
  loading: boolean
  error: string | null
}

function useLive<T>(
  orgId: string | null,
  subscribe: (
    orgId: string,
    onChange: (items: T[]) => void,
    onError: (error: Error) => void,
  ) => () => void,
  extraKey = '',
  enabled = true,
): LiveState<T> {
  const [state, setState] = useState<LiveState<T>>({
    data: [],
    loading: Boolean(orgId) && enabled,
    error: null,
  })

  useEffect(() => {
    if (!orgId || !enabled) return

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((current) => ({ ...current, loading: true, error: null }))

    return subscribe(
      orgId,
      (items) => setState({ data: items, loading: false, error: null }),
      (error) =>
        setState((current) => ({
          ...current,
          loading: false,
          error: error.message,
        })),
    )
  }, [orgId, extraKey, enabled, subscribe])

  if (!orgId || !enabled) {
    return { data: [], loading: false, error: null }
  }

  return state
}

export function useRequests(orgId: string | null): LiveState<ProcurementRequest> {
  return useLive(orgId, subscribeToRequests)
}

export function useSuppliers(orgId: string | null): LiveState<Supplier> {
  return useLive(orgId, subscribeToSuppliers)
}

export function useQuotations(
  orgId: string | null,
  requestId: string | null,
): LiveState<Quotation> {
  const subscribe = useCallback(
    (
      id: string,
      onChange: (items: Quotation[]) => void,
      onError: (error: Error) => void,
    ) => subscribeToQuotations(id, requestId ?? '', onChange, onError),
    [requestId],
  )
  return useLive(
    orgId,
    subscribe,
    requestId ?? '',
    Boolean(orgId && requestId),
  )
}

export function useComparisons(
  orgId: string | null,
  requestId: string | null,
): LiveState<Comparison> {
  const subscribe = useCallback(
    (
      id: string,
      onChange: (items: Comparison[]) => void,
      onError: (error: Error) => void,
    ) => subscribeToComparisons(id, requestId ?? '', onChange, onError),
    [requestId],
  )
  return useLive(
    orgId,
    subscribe,
    requestId ?? '',
    Boolean(orgId && requestId),
  )
}

export function useAuditLogs(orgId: string | null): LiveState<AuditLog> {
  return useLive(orgId, subscribeToAuditLogs)
}

export function useMembers(orgId: string | null): LiveState<Membership> {
  return useLive(orgId, subscribeToMembers)
}

export function useTenders(orgId: string | null): LiveState<TenderRecord> {
  return useLive(orgId, subscribeToTenders)
}

export function useRecentQuotations(orgId: string | null): LiveState<Quotation> {
  return useLive(orgId, subscribeToRecentQuotations)
}

export function useRecentComparisons(
  orgId: string | null,
): LiveState<Comparison> {
  return useLive(orgId, subscribeToRecentComparisons)
}
