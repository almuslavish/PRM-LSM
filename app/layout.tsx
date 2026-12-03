import type { Metadata } from 'next'
import { Inter, Space_Grotesk } from 'next/font/google'
import { siteDescription, siteName, siteUrl } from '@/lib/site'
import { AuthProvider } from '@/components/AuthProvider'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const grotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-grotesk',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Sourcely — Find and compare suppliers',
    template: '%s — Sourcely',
  },
  description: siteDescription,
  applicationName: siteName,
  keywords: [
    'supplier directory',
    'sourcing software',
    'compare suppliers',
    'B2B sourcing',
    'verified suppliers',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: siteUrl,
    siteName,
    title: 'Sourcely — Find and compare suppliers',
    description: siteDescription,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sourcely — Find and compare suppliers',
    description: siteDescription,
  },
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang='en'
      className={`${inter.variable} ${grotesk.variable} h-full antialiased`}
    >
      <body className='flex min-h-full flex-col'>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  )
}
