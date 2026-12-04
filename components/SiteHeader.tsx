import Link from 'next/link'
import { Boxes, ClipboardList, Scale } from 'lucide-react'
import AuthNav from './AuthNav'

export default function SiteHeader() {
  return (
    <header className='sticky top-0 z-40 border-b border-border bg-surface/85 backdrop-blur-md'>
      <div className='mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3.5'>
        <Link href='/' className='flex items-center gap-2.5'>
          <span className='grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground'>
            <Boxes size={18} />
          </span>
          <span className='font-heading text-lg font-semibold tracking-tight text-foreground'>
            Sourcely
          </span>
        </Link>

        <nav className='hidden items-center gap-7 md:flex'>
          <Link
            href='/#suppliers'
            className='inline-flex items-center gap-1.5 text-sm font-medium text-foreground/70 transition hover:text-primary'
          >
            <Scale size={15} />
            Suppliers
          </Link>
          <Link
            href='/procurement'
            className='inline-flex items-center gap-1.5 text-sm font-medium text-foreground/70 transition hover:text-primary'
          >
            <ClipboardList size={15} />
            Procurement
          </Link>
          <Link
            href='/#how-it-works'
            className='text-sm font-medium text-foreground/70 transition hover:text-primary'
          >
            How it works
          </Link>
          <Link
            href='/#pricing'
            className='text-sm font-medium text-foreground/70 transition hover:text-primary'
          >
            Pricing
          </Link>
        </nav>

        <div className='flex items-center gap-2'>
          <AuthNav />
          <Link
            href='/#suppliers'
            className='inline-flex items-center rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90'
          >
            Browse suppliers
          </Link>
        </div>
      </div>
    </header>
  )
}
