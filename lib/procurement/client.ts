'use client'

import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type Firestore,
  type FirestoreDataConverter,
  type Query,
  type QuerySnapshot,
  type Unsubscribe,
} from 'firebase/firestore'
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { getFirebaseAuth, getFirebaseDb, getFirebaseStorage } from '@/lib/firebase'
import type {
  AuditLog,
  Comparison,
  Membership,
  ProcurementRequest,
  Quotation,
  Supplier,
  TenderRecord,
} from './schemas'

export class ClientApiError extends Error {
  readonly code: string
  readonly status: number
  readonly details: unknown

  constructor(
    message: string,
    code: string,
    status: number,
    details: unknown = null,
  ) {
    super(message)
    this.name = 'ClientApiError'
    this.code = code
    this.status = status
    this.details = details
  }
}

export async function authFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const auth = getFirebaseAuth()
  const user = auth?.currentUser
  if (!user) {
    throw new ClientApiError(
      'Sign in to continue.',
      'unauthenticated',
      401,
    )
  }

  const token = await user.getIdToken()
  const headers = new Headers(init.headers)
  headers.set('authorization', `Bearer ${token}`)
  if (init.body && !headers.has('content-type')) {
    headers.set('content-type', 'application/json')
  }

  return fetch(input, { ...init, headers })
}

export async function apiJson<T>(
  input: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await authFetch(input, init)
  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const record =
      payload && typeof payload === 'object'
        ? (payload as Record<string, unknown>)
        : null
    throw new ClientApiError(
      typeof record?.error === 'string'
        ? record.error
        : `Request failed (${response.status}).`,
      typeof record?.code === 'string' ? record.code : 'request_failed',
      response.status,
      record?.details ?? null,
    )
  }

  return payload as T
}

export function isClientApiError(error: unknown): error is ClientApiError {
  return error instanceof ClientApiError
}

export function errorMessage(error: unknown): string {
  if (error instanceof ClientApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Something went wrong.'
}

const maxUploadBytes = 10 * 1024 * 1024
const allowedUploadTypes = new Set([
  'application/pdf',
  'text/csv',
  'application/csv',
  'text/plain',
])

function safeFileName(name: string): string {
  return (
    name
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '')
      .slice(-140) || 'document'
  )
}

export async function uploadStagingDocument(
  file: File,
  uid: string,
  kind: 'quotation' | 'tender',
): Promise<{ stagingPath: string; fileName: string; contentType: string; sizeBytes: number }> {
  const storage = getFirebaseStorage()
  if (!storage) {
    throw new ClientApiError(
      'Firebase Storage is not configured. Add the Firebase storage bucket environment variable.',
      'storage_not_configured',
      503,
    )
  }
  if (file.size <= 0) {
    throw new ClientApiError('The selected file is empty.', 'empty_file', 400)
  }
  if (file.size > maxUploadBytes) {
    throw new ClientApiError(
      'The selected file exceeds the 10 MB limit.',
      'file_too_large',
      400,
    )
  }

  const contentType =
    file.type ||
    (file.name.toLowerCase().endsWith('.pdf')
      ? 'application/pdf'
      : file.name.toLowerCase().endsWith('.csv')
        ? 'text/csv'
        : 'text/plain')

  if (!allowedUploadTypes.has(contentType)) {
    throw new ClientApiError(
      'Only PDF and CSV documents are supported.',
      'unsupported_file_type',
      400,
    )
  }

  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  const fileName = safeFileName(file.name)
  const stagingPath = `staging/${uid}/${kind}-${id}-${fileName}`
  const storageRef = ref(storage, stagingPath)

  await uploadBytes(storageRef, file, {
    contentType,
    customMetadata: { uid, kind },
  })

  return {
    stagingPath,
    fileName,
    contentType,
    sizeBytes: file.size,
  }
}

export async function deleteStagingDocument(stagingPath: string): Promise<void> {
  const storage = getFirebaseStorage()
  if (!storage) return
  await deleteObject(ref(storage, stagingPath)).catch(() => undefined)
}

export async function getDocumentUrl(stagingPath: string): Promise<string | null> {
  const storage = getFirebaseStorage()
  if (!storage) return null
  return getDownloadURL(ref(storage, stagingPath)).catch(() => null)
}

function dataConverter<T>(): FirestoreDataConverter<T> {
  return {
    toFirestore: (value: T) => {
      const record = { ...(value as Record<string, unknown>) }
      delete record.id
      return record
    },
    fromFirestore: (snapshot) => {
      const data = snapshot.data()
      return { ...data, id: snapshot.id } as T
    },
  }
}

function listen<T>(
  factory: (db: Firestore) => Query<T>,
  onChange: (items: T[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb()
  if (!db) {
    onError(new Error('Firebase is not configured.'))
    return () => undefined
  }

  let queryRef: Query<T>
  try {
    queryRef = factory(db)
  } catch (error) {
    onError(error instanceof Error ? error : new Error('Query failed.'))
    return () => undefined
  }

  return onSnapshot(
    queryRef,
    (snapshot: QuerySnapshot<T>) => {
      onChange(snapshot.docs.map((doc) => doc.data()))
    },
    (error) => onError(error),
  )
}

export function subscribeToRequests(
  orgId: string,
  onChange: (items: ProcurementRequest[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return listen<ProcurementRequest>(
    (db) =>
      query(
        collection(db, 'organizations', orgId, 'procurementRequests').withConverter(
          dataConverter<ProcurementRequest>(),
        ),
        orderBy('createdAt', 'desc'),
        limit(100),
      ),
    onChange,
    onError,
  )
}

export function subscribeToSuppliers(
  orgId: string,
  onChange: (items: Supplier[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return listen<Supplier>(
    (db) =>
      query(
        collection(db, 'organizations', orgId, 'suppliers').withConverter(
          dataConverter<Supplier>(),
        ),
        orderBy('createdAt', 'desc'),
        limit(200),
      ),
    onChange,
    onError,
  )
}

export function subscribeToQuotations(
  orgId: string,
  requestId: string,
  onChange: (items: Quotation[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return listen<Quotation>(
    (db) =>
      query(
        collection(db, 'organizations', orgId, 'quotations').withConverter(
          dataConverter<Quotation>(),
        ),
        where('requestId', '==', requestId),
        limit(50),
      ),
    (items) =>
      onChange(
        [...items].sort((a, b) =>
          a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0,
        ),
      ),
    onError,
  )
}

export function subscribeToComparisons(
  orgId: string,
  requestId: string,
  onChange: (items: Comparison[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return listen<Comparison>(
    (db) =>
      query(
        collection(db, 'organizations', orgId, 'comparisons').withConverter(
          dataConverter<Comparison>(),
        ),
        where('requestId', '==', requestId),
        limit(20),
      ),
    (items) =>
      onChange(
        [...items].sort((a, b) =>
          a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0,
        ),
      ),
    onError,
  )
}

export function subscribeToAuditLogs(
  orgId: string,
  onChange: (items: AuditLog[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return listen<AuditLog>(
    (db) =>
      query(
        collection(db, 'organizations', orgId, 'auditLogs').withConverter(
          dataConverter<AuditLog>(),
        ),
        orderBy('createdAt', 'desc'),
        limit(20),
      ),
    onChange,
    onError,
  )
}

export function subscribeToMembers(
  orgId: string,
  onChange: (items: Membership[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return listen<Membership>(
    (db) =>
      query(
        collection(db, 'organizations', orgId, 'members').withConverter(
          dataConverter<Membership>(),
        ),
        limit(200),
      ),
    onChange,
    onError,
  )
}

export function subscribeToTenders(
  orgId: string,
  onChange: (items: TenderRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return listen<TenderRecord>(
    (db) =>
      query(
        collection(db, 'organizations', orgId, 'tenders').withConverter(
          dataConverter<TenderRecord>(),
        ),
        orderBy('createdAt', 'desc'),
        limit(20),
      ),
    onChange,
    onError,
  )
}

export function subscribeToRecentQuotations(
  orgId: string,
  onChange: (items: Quotation[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return listen<Quotation>(
    (db) =>
      query(
        collection(db, 'organizations', orgId, 'quotations').withConverter(
          dataConverter<Quotation>(),
        ),
        orderBy('createdAt', 'desc'),
        limit(500),
      ),
    onChange,
    onError,
  )
}

export function subscribeToRecentComparisons(
  orgId: string,
  onChange: (items: Comparison[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return listen<Comparison>(
    (db) =>
      query(
        collection(db, 'organizations', orgId, 'comparisons').withConverter(
          dataConverter<Comparison>(),
        ),
        orderBy('createdAt', 'desc'),
        limit(100),
      ),
    onChange,
    onError,
  )
}
