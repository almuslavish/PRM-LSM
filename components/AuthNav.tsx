'use client'

import Link from 'next/link'
import { User as UserIcon } from 'lucide-react'
import { useAuth } from './AuthProvider'

export default function AuthNav() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <span
        aria-hidden
        className='hidden h-9 w-20 animate-pulse rounded-full bg-primary/5 sm:inline-block'
      />
    )
  }

  if (!user) {
    return (
      <Link
        href='/sign-in'
        className='hidden rounded-full px-4 py-2 text-sm font-semibold text-primary transition hover:bg-primary/5 sm:inline-flex'
      >
        Sign in
      </Link>
    )
  }

  const label =
    user.displayName?.trim().split(' ')[0] || user.email?.split('@')[0] || 'Account'

  return (
    <Link
      href='/account'
      className='hidden items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-primary transition hover:bg-primary/5 sm:inline-flex'
    >
      <UserIcon size={15} />
      <span className='max-w-24 truncate'>{label}</span>
    </Link>
  )
}
