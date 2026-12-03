'use client'

import { useCallback, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import type { Supplier } from '@/lib/suppliers'
import RfqDialog from './RfqDialog'

export default function ContactSupplier({ supplier }: { supplier: Supplier }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  return (
    <>
      <button
        type='button'
        onClick={() => setOpen(true)}
        className='mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90'
      >
        Contact supplier
        <ArrowRight size={15} />
      </button>
      {open && <RfqDialog supplier={supplier} onClose={close} />}
    </>
  )
}
