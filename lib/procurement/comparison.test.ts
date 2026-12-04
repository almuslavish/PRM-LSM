import { describe, expect, it } from 'vitest'
import { computeComparison } from './comparison'
import type {
  AiExtraction,
  EvaluationCriteria,
  Quotation,
  Supplier,
} from './schemas'

function extraction(currency = 'USD'): AiExtraction {
  return {
    supplierName: 'Supplier',
    currency,
    lines: [
      {
        description: 'Line',
        quantity: '1',
        unit: 'units',
        unitPrice: '1',
        specifications: null,
      },
    ],
    discountType: 'none',
    discountValue: null,
    deliveryCost: '0',
    taxRatePercent: null,
    taxInclusive: null,
    taxAppliesToDelivery: null,
    quotedTotal: null,
    deliveryTimeDays: null,
    paymentTerms: null,
    warrantyText: null,
    warrantyMonths: null,
    validityDate: null,
    specifications: [],
    missingFields: [],
    uncertainties: [],
  }
}

function quote(input: {
  id: string
  supplierId: string
  totalMicros: number
  currency?: string
  deliveryTimeDays?: number | null
  warrantyMonths?: number | null
}): Quotation {
  const currency = input.currency ?? 'USD'
  const deliveryTimeDays = input.deliveryTimeDays ?? null
  const warrantyMonths = input.warrantyMonths ?? null
  return {
    id: input.id,
    orgId: 'org-1',
    requestId: 'request-1',
    supplierId: input.supplierId,
    supplierName: `Supplier ${input.supplierId}`,
    data: {
      currency,
      lines: [
        {
          description: 'Line',
          quantity: 1,
          unit: 'units',
          unitPriceMicros: input.totalMicros,
          specifications: '',
        },
      ],
      discount: { type: 'none' },
      deliveryMicros: 0,
      tax: null,
      quotedTotalMicros: input.totalMicros,
    },
    totals: {
      currency,
      lineTotalsMicros: [input.totalMicros],
      subtotalMicros: input.totalMicros,
      discountMicros: 0,
      netSubtotalMicros: input.totalMicros,
      deliveryMicros: 0,
      taxMicros: 0,
      totalMicros: input.totalMicros,
      warnings: [],
      reconciliation: null,
    },
    source: {
      storagePath: 'organizations/org-1/quotations/request-1/quote.pdf',
      fileName: 'quote.pdf',
      contentType: 'application/pdf',
      sizeBytes: 100,
      textCharCount: 10,
      uploadedBy: 'user-1',
      uploadedAt: '2026-01-01T00:00:00.000Z',
    },
    extraction: extraction(currency),
    originalExtraction: extraction(currency),
    deliveryTimeDays,
    paymentTerms: null,
    warrantyText: null,
    warrantyMonths,
    validityDate: null,
    specifications: [],
    warnings: [],
    status: 'extracted',
    revision: 0,
    createdBy: 'user-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    correctedBy: null,
    correctedAt: null,
  }
}

function costOnlyCriteria(): EvaluationCriteria {
  return {
    weights: {
      cost: 100,
      compliance: 0,
      delivery: 0,
      warranty: 0,
      payment: 0,
      performance: 0,
    },
    assessments: {},
    notes: '',
  }
}

const suppliers: Supplier[] = [
  {
    id: 'a',
    orgId: 'org-1',
    name: 'Supplier a',
    contactName: '',
    email: '',
    phone: '',
    country: '',
    website: '',
    notes: '',
    performanceScore: 90,
    createdBy: 'user-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'b',
    orgId: 'org-1',
    name: 'Supplier b',
    contactName: '',
    email: '',
    phone: '',
    country: '',
    website: '',
    notes: '',
    performanceScore: null,
    createdBy: 'user-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
]

describe('computeComparison', () => {
  it('scores the cheapest quotation highest on a cost-only comparison', () => {
    const result = computeComparison(
      [
        quote({ id: 'q1', supplierId: 'a', totalMicros: 100_000_000 }),
        quote({ id: 'q2', supplierId: 'b', totalMicros: 200_000_000 }),
      ],
      costOnlyCriteria(),
      suppliers,
    )

    expect(result.currency).toBe('USD')
    expect(result.lowestTotalQuotationId).toBe('q1')
    expect(result.highestScoreQuotationId).toBe('q1')
    expect(result.quotes[0].scores.cost).toBe(100)
    expect(result.quotes[1].scores.cost).toBe(50)
    expect(result.quotes[0].weightedScore).toBe(100)
    expect(result.quotes[1].weightedScore).toBe(50)
    expect(result.missing).toEqual([])
  })

  it('renormalizes weights when a qualitative assessment is missing', () => {
    const criteria = costOnlyCriteria()
    criteria.weights = {
      cost: 50,
      compliance: 50,
      delivery: 0,
      warranty: 0,
      payment: 0,
      performance: 0,
    }
    criteria.assessments = {
      q1: { complianceScore: 80, paymentScore: null, performanceScore: null },
      q2: { complianceScore: null, paymentScore: null, performanceScore: null },
    }

    const result = computeComparison(
      [
        quote({ id: 'q1', supplierId: 'a', totalMicros: 100_000_000 }),
        quote({ id: 'q2', supplierId: 'b', totalMicros: 100_000_000 }),
      ],
      criteria,
      suppliers,
    )

    expect(result.quotes[0].weightedScore).toBe(90)
    expect(result.quotes[1].weightedScore).toBe(100)
    expect(result.highestScoreQuotationId).toBe('q2')
    expect(result.missing).toContain('Supplier b: missing specification compliance')
  })

  it('uses supplier performance as a fallback assessment', () => {
    const criteria: EvaluationCriteria = {
      weights: {
        cost: 0,
        compliance: 0,
        delivery: 0,
        warranty: 0,
        payment: 0,
        performance: 100,
      },
      assessments: {},
      notes: '',
    }

    const result = computeComparison(
      [
        quote({ id: 'q1', supplierId: 'a', totalMicros: 100 }),
        quote({ id: 'q2', supplierId: 'b', totalMicros: 100 }),
      ],
      criteria,
      suppliers,
    )

    expect(result.quotes[0].scores.performance).toBe(90)
    expect(result.quotes[1].scores.performance).toBeNull()
    expect(result.quotes[0].weightedScore).toBe(90)
  })

  it('rejects mixed currencies', () => {
    expect(() =>
      computeComparison(
        [
          quote({ id: 'q1', supplierId: 'a', totalMicros: 100 }),
          quote({
            id: 'q2',
            supplierId: 'b',
            totalMicros: 100,
            currency: 'EUR',
          }),
        ],
        costOnlyCriteria(),
      ),
    ).toThrow(/different currencies/i)
  })

  it('rejects an all-zero weight configuration', () => {
    const criteria = costOnlyCriteria()
    criteria.weights.cost = 0

    expect(() =>
      computeComparison(
        [quote({ id: 'q1', supplierId: 'a', totalMicros: 100 })],
        criteria,
      ),
    ).toThrow(/weight/i)
  })

  it('warns about duplicate suppliers and identical totals', () => {
    const result = computeComparison(
      [
        quote({ id: 'q1', supplierId: 'a', totalMicros: 100 }),
        quote({ id: 'q2', supplierId: 'a', totalMicros: 100 }),
      ],
      costOnlyCriteria(),
    )

    expect(result.warnings.join(' ')).toMatch(/same supplier/i)
    expect(result.warnings.join(' ')).toMatch(/same calculated total/i)
  })
})
