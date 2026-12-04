import type { Metadata } from 'next'
import ProcurementDashboard from '@/components/procurement/ProcurementDashboard'

export const metadata: Metadata = {
  title: 'Procurement workspace',
  description:
    'Create procurement requests, extract supplier quotations, compare calculated totals, and save AI-assisted recommendations for human review.',
}

export default function ProcurementPage() {
  return <ProcurementDashboard />
}
