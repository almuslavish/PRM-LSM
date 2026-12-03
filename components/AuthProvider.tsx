'use client'

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth'
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase'

type SignUpInput = {
  fullName: string
  email: string
  password: string
}

type AuthContextValue = {
  user: User | null
  loading: boolean
  configured: boolean
  emailVerified: boolean
  signIn: (email: string, password: string) => Promise<User>
  signUp: (input: SignUpInput) => Promise<User>
  signInWithGoogle: () => Promise<User>
  signOut: () => Promise<void>
  sendPasswordReset: (email: string) => Promise<void>
  sendVerificationEmail: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function requireAuth() {
  const auth = getFirebaseAuth()
  if (!auth) {
    throw new Error('Firebase Auth is not configured.')
  }
  return auth
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [emailVerified, setEmailVerified] = useState(false)
  const [loading, setLoading] = useState(() => isFirebaseConfigured())

  useEffect(() => {
    const auth = getFirebaseAuth()
    if (!auth) return

    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser)
      setEmailVerified(nextUser?.emailVerified ?? false)
      setLoading(false)
    })
  }, [])

  const signIn = async (email: string, password: string) => {
    const credential = await signInWithEmailAndPassword(
      requireAuth(),
      email,
      password,
    )
    setUser(credential.user)
    setEmailVerified(credential.user.emailVerified)
    return credential.user
  }

  const signUp = async ({ fullName, email, password }: SignUpInput) => {
    const credential = await createUserWithEmailAndPassword(
      requireAuth(),
      email,
      password,
    )

    const name = fullName.trim()
    if (name) {
      await updateProfile(credential.user, { displayName: name })
    }

    await sendEmailVerification(credential.user).catch(() => undefined)

    setUser(credential.user)
    setEmailVerified(credential.user.emailVerified)
    return credential.user
  }

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider()
    const credential = await signInWithPopup(requireAuth(), provider)
    setUser(credential.user)
    setEmailVerified(credential.user.emailVerified)
    return credential.user
  }

  const signOut = async () => {
    await firebaseSignOut(requireAuth())
    setUser(null)
    setEmailVerified(false)
  }

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(requireAuth(), email.trim())
  }

  const sendVerificationEmail = async () => {
    const auth = requireAuth()
    if (!auth.currentUser) {
      throw new Error('You must be signed in to verify your email.')
    }
    if (auth.currentUser.emailVerified) return
    await sendEmailVerification(auth.currentUser)
  }

  const refreshUser = async () => {
    const auth = requireAuth()
    if (!auth.currentUser) return
    await auth.currentUser.reload()
    setUser(auth.currentUser)
    setEmailVerified(auth.currentUser.emailVerified)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        configured: isFirebaseConfigured(),
        emailVerified,
        signIn,
        signUp,
        signInWithGoogle,
        signOut,
        sendPasswordReset,
        sendVerificationEmail,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.')
  }
  return context
}
