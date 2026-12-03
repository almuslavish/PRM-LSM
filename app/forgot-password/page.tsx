import type { Metadata } from 'next'
import SiteHeader from '@/components/SiteHeader'
import ForgotPasswordForm from '@/components/ForgotPasswordForm'

export const metadata: Metadata = {
  title: 'Reset password',
  description: 'Reset the password for your Sourcely account.',
}

export default function ForgotPasswordPage() {
  return (
    <div className='flex min-h-screen flex-col'>
      <SiteHeader />
      <main className='flex flex-1 items-center justify-center px-6 py-16'>
        <ForgotPasswordForm />
      </main>
    </div>
  )
}
