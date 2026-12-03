import type { Metadata } from 'next'
import SiteHeader from '@/components/SiteHeader'
import AuthForm from '@/components/AuthForm'

export const metadata: Metadata = {
  title: 'Create an account',
  description: 'Create a Sourcely account to save suppliers and send RFQs.',
}

export default function SignUpPage() {
  return (
    <div className='flex min-h-screen flex-col'>
      <SiteHeader />
      <main className='flex flex-1 items-center justify-center px-6 py-16'>
        <AuthForm mode='sign-up' />
      </main>
    </div>
  )
}
