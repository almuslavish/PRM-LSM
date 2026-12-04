import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { getFirestore, type Firestore } from 'firebase/firestore'
import { getStorage, type FirebaseStorage } from 'firebase/storage'

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId,
  )
}

function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) return null
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
}

let cachedAuth: Auth | null = null

export function getFirebaseAuth(): Auth | null {
  if (typeof window === 'undefined') return null
  const app = getFirebaseApp()
  if (!app) return null
  cachedAuth ??= getAuth(app)
  return cachedAuth
}

let cachedDb: Firestore | null = null

export function getFirebaseDb(): Firestore | null {
  if (typeof window === 'undefined') return null
  const app = getFirebaseApp()
  if (!app) return null
  cachedDb ??= getFirestore(app)
  return cachedDb
}

export function isFirebaseStorageConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.storageBucket,
  )
}

let cachedStorage: FirebaseStorage | null = null

export function getFirebaseStorage(): FirebaseStorage | null {
  if (typeof window === 'undefined') return null
  const app = getFirebaseApp()
  if (!app) return null
  cachedStorage ??= getStorage(app)
  return cachedStorage
}
