import { describe, expect, it } from 'vitest'
import {
  calculateFromExtraction,
  normalizeAiExtraction,
  parseMonthsFromText,
  parsePercentToBps,
  quoteToExtraction,
} from './normalize'
import type { AiExtraction, Quotation } from './schemas'

function extraction(overrides: Partial<AiExtraction> = {}): AiExtraction {
  return {
    supplierName: 'Acme Packaging',
    currency: 'USD',
    lines: [
      {
        description: 'Recycled mailer box',
        quantity: '10',
        unit: 'units',
        unitPrice: '2.50',
        specifications: 'FSC certified',
      },
    ],
    discountType: 'none',
    discountValue: null,
    deliveryCost: '5.00',
    taxRatePercent: '20',
    taxInclusive: false,
    taxAppliesToDelivery: false,
    quotedTotal: null,
    deliveryTimeDays: 14,
    paymentTerms: 'Net 30',
    warrantyText: '12 months',
    warrantyMonths: 12,
    validityDate: null,
    specifications: ['FSC certified'],
    missingFields: [],
    uncertainties: ['Confirm board weight.'],
    ...overrides,
  }
}

describe('parsePercentToBps', () => {
  it('converts percentages to basis points', () => {
    expect(parsePercentToBps('5')).toBe(500)
    expect(parsePercentToBps('5.5%')).toBe(550)
    expect(parsePercentToBps('0')).toBe(0)
  })

  it('rejects invalid percentages', () => {
    expect(parsePercentToBps('101')).toBeNull()
    expect(parsePercentToBps('abc')).toBeNull()
    expect(parsePercentToBps(null)).toBeNull()
  })
})

describe('parseMonthsFromText', () => {
  it('reads common warranty wording', () => {
    expect(parseMonthsFromText('24 months')).toBe(24)
    expect(parseMonthsFromText('6 mo')).toBe(6)
    expect(parseMonthsFromText('no warranty')).toBeNull()
  })
})

describe('normalizeAiExtraction', () => {
  it('normalizes lines and computes deterministic totals', () => {
    const { normalized, totals } = calculateFromExtraction(extraction())

    expect(normalized.data.currency).toBe('USD')
    expect(normalized.data.lines[0]).toMatchObject({
      quantity: 10,
      unitPriceMicros: 2_500_000,
    })
    expect(normalized.deliveryTimeDays).toBe(14)
    expect(normalized.warrantyMonths).toBe(12)
    expect(normalized.warnings).toContain('Confirm board weight.')
    expect(totals.subtotalMicros).toBe(25_000_000)
    expect(totals.deliveryMicros).toBe(5_000_000)
    expect(totals.taxMicros).toBe(5_000_000)
    expect(totals.totalMicros).toBe(35_000_000)
  })

  it('warns when delivery cost is absent instead of silently assuming zero', () => {
    const normalized = normalizeAiExtraction(
      extraction({ deliveryCost: null, taxRatePercent: null }),
    )

    expect(normalized.missing).toContain('delivery cost')
    expect(
      normalized.warnings.some((warning) =>
        warning.includes('excludes delivery'),
      ),
    ).toBe(true)
  })

  it('uses fallback currency and supplier name', () => {
    const normalized = normalizeAiExtraction(
      extraction({ currency: null, supplierName: null }),
      { fallbackCurrency: 'eur', fallbackSupplierName: 'Fallback Supplier' },
    )

    expect(normalized.data.currency).toBe('EUR')
    expect(normalized.supplierName).toBe('Fallback Supplier')
  })

  it('throws when required line values are missing', () => {
    expect(() =>
      normalizeAiExtraction(
        extraction({
          lines: [
            {
              description: 'Box',
              quantity: null,
              unit: 'units',
              unitPrice: null,
              specifications: null,
            },
          ],
        }),
      ),
    ).toThrow(/Missing or invalid/)
  })

  it('throws for unsupported currencies', () => {
    expect(() => normalizeAiExtraction(extraction({ currency: 'US' }))).toThrow(
      /currency/i,
    )
  })

  it('parses percent and fixed discounts', () => {
    const percent = calculateFromExtraction(
      extraction({ discountType: 'percent', discountValue: '10' }),
    )
    expect(percent.normalized.data.discount).toEqual({
      type: 'percent',
      percentBps: 1_000,
    })

    const fixed = calculateFromExtraction(
      extraction({ discountType: 'fixed', discountValue: '7.50' }),
    )
    expect(fixed.normalized.data.discount).toEqual({
      type: 'fixed',
      amountMicros: 7_500_000,
    })
  })
})

describe('quoteToExtraction', () => {
  it('round-trips calculated quotation values into editable strings', () => {
    const { normalized, totals } = calculateFromExtraction(extraction())
    const quotation: Quotation = {
      id: 'quote-1',
      orgId: 'org-1',
      requestId: 'request-1',
      supplierId: 'supplier-1',
      supplierName: 'Acme Packaging',
      data: normalized.data,
      totals,
      source: {
        storagePath: 'organizations/org-1/quotations/request-1/quote-1.pdf',
        fileName: 'quote.pdf',
        contentType: 'application/pdf',
        sizeBytes: 1234,
        textCharCount: 100,
        uploadedBy: 'user-1',
        uploadedAt: '2026-01-01T00:00:00.000Z',
      },
      extraction: extraction(),
      originalExtraction: extraction(),
      deliveryTimeDays: normalized.deliveryTimeDays,
      paymentTerms: normalized.paymentTerms,
      warrantyText: normalized.warrantyText,
      warrantyMonths: normalized.warrantyMonths,
      validityDate: normalized.validityDate,
      specifications: normalized.specifications,
      warnings: normalized.warnings,
      status: 'extracted',
      revision: 0,
      createdBy: 'user-1',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      correctedBy: null,
      correctedAt: null,
    }

    const editable = quoteToExtraction(quotation)
    expect(editable.currency).toBe('USD')
    expect(editable.lines[0].quantity).toBe('10')
    expect(editable.lines[0].unitPrice).toBe('2.5')
    expect(editable.deliveryCost).toBe('5')
    expect(editable.taxRatePercent).toBe('20')
  })
})
