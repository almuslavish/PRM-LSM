import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from 'firebase-admin/app'
import { getAuth, type Auth } from 'firebase-admin/auth'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import { getStorage, type Storage } from 'firebase-admin/storage'

export class FirebaseAdminNotConfiguredError extends Error {
  constructor() {
    super(
      'Firebase Admin is not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY (or FIREBASE_SERVICE_ACCOUNT_JSON).',
    )
    this.name = 'FirebaseAdminNotConfiguredError'
  }
}

type AdminConfig = {
  projectId: string
  storageBucket: string
  credential:
    | { type: 'service-account'; serviceAccount: ServiceAccount }
    | { type: 'default' }
}

function normalizePrivateKey(value: string): string {
  return value.replace(/\\n/g, '\n')
}

function readServiceAccountJson(value: string): ServiceAccount | null {
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>
    if (
      typeof parsed.project_id !== 'string' ||
      typeof parsed.client_email !== 'string' ||
      typeof parsed.private_key !== 'string'
    ) {
      return null
    }
    return {
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey: normalizePrivateKey(parsed.private_key),
    }
  } catch {
    return null
  }
}

export function readFirebaseAdminConfig(
  env: NodeJS.ProcessEnv = process.env,
): AdminConfig | null {
  const projectId =
    env.FIREBASE_PROJECT_ID?.trim() ||
    env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    ''

  const jsonAccount = env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()
  if (jsonAccount) {
    const serviceAccount = readServiceAccountJson(jsonAccount)
    if (serviceAccount) {
      return {
        projectId,
        storageBucket:
          env.FIREBASE_STORAGE_BUCKET?.trim() ||
          env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ||
          `${serviceAccount.projectId}.firebasestorage.app`,
        credential: { type: 'service-account', serviceAccount },
      }
    }
  }

  const clientEmail = env.FIREBASE_CLIENT_EMAIL?.trim()
  const privateKey = env.FIREBASE_PRIVATE_KEY?.trim()
  if (projectId && clientEmail && privateKey) {
    return {
      projectId,
      storageBucket:
        env.FIREBASE_STORAGE_BUCKET?.trim() ||
        env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ||
        `${projectId}.firebasestorage.app`,
      credential: {
        type: 'service-account',
        serviceAccount: {
          projectId,
          clientEmail,
          privateKey: normalizePrivateKey(privateKey),
        },
      },
    }
  }

  if (
    projectId &&
    (env.GOOGLE_APPLICATION_CREDENTIALS?.trim() ||
      env.FIREBASE_USE_APPLICATION_DEFAULT === 'true')
  ) {
    return {
      projectId,
      storageBucket:
        env.FIREBASE_STORAGE_BUCKET?.trim() ||
        env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ||
        `${projectId}.firebasestorage.app`,
      credential: { type: 'default' },
    }
  }

  return null
}

export function isFirebaseAdminConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return readFirebaseAdminConfig(env) !== null
}

let cachedApp: App | null = null

export function getAdminApp(): App {
  if (cachedApp) return cachedApp

  const existing = getApps()[0]
  if (existing) {
    cachedApp = existing
    return existing
  }

  const config = readFirebaseAdminConfig()
  if (!config) throw new FirebaseAdminNotConfiguredError()

  const credential =
    config.credential.type === 'service-account'
      ? cert(config.credential.serviceAccount)
      : applicationDefault()

  cachedApp = initializeApp({
    projectId: config.projectId,
    credential,
    storageBucket: config.storageBucket,
  })
  return cachedApp
}

let cachedDb: Firestore | null = null

export function getAdminDb(): Firestore {
  if (cachedDb) return cachedDb
  cachedDb = getFirestore(getAdminApp())
  return cachedDb
}

let cachedAuth: Auth | null = null

export function getAdminAuth(): Auth {
  if (cachedAuth) return cachedAuth
  cachedAuth = getAuth(getAdminApp())
  return cachedAuth
}

let cachedStorage: Storage | null = null

export function getAdminStorage(): Storage {
  if (cachedStorage) return cachedStorage
  cachedStorage = getStorage(getAdminApp())
  return cachedStorage
}

export function getStorageBucketName(): string {
  const config = readFirebaseAdminConfig()
  if (!config) throw new FirebaseAdminNotConfiguredError()
  return config.storageBucket
}
