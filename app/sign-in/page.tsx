import type { Metadata } from 'next'
import SiteHeader from '@/components/SiteHeader'
import AuthForm from '@/components/AuthForm'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to your Sourcely account.',
}

export default function SignInPage() {
  return (
    <div className='flex min-h-screen flex-col'>
      <SiteHeader />
      <main className='flex flex-1 items-center justify-center px-6 py-16'>
        <AuthForm mode='sign-in' />
      </main>
    </div>
  )
}
