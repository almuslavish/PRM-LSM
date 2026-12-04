import { describe, expect, it } from 'vitest'
import {
  calculateQuoteTotals,
  formatMicros,
  microsToDecimalString,
  parseDecimalToMicros,
  toMicrosFromUnits,
} from './money'

describe('parseDecimalToMicros', () => {
  it('parses plain, grouped, and parenthesized amounts', () => {
    expect(parseDecimalToMicros('1250.50')).toBe(1_250_500_000)
    expect(parseDecimalToMicros('$1,250.50')).toBe(1_250_500_000)
    expect(parseDecimalToMicros('(1.50)')).toBe(-1_500_000)
    expect(parseDecimalToMicros('-0.000001')).toBe(-1)
  })

  it('rounds beyond six fraction digits', () => {
    expect(parseDecimalToMicros('1.0000004')).toBe(1_000_000)
    expect(parseDecimalToMicros('1.0000005')).toBe(1_000_001)
  })

  it('rejects empty and malformed values', () => {
    expect(parseDecimalToMicros('')).toBeNull()
    expect(parseDecimalToMicros('n/a')).toBeNull()
    expect(parseDecimalToMicros('1.2.3')).toBeNull()
    expect(parseDecimalToMicros(Number.NaN)).toBeNull()
  })
})

describe('micros helpers', () => {
  it('converts and formats without floating point currency math', () => {
    expect(toMicrosFromUnits(19.99)).toBe(19_990_000)
    expect(microsToDecimalString(19_990_000, 2)).toBe('19.99')
    expect(microsToDecimalString(1_000_001, 6)).toBe('1.000001')
    expect(formatMicros(19_990_000, 'USD')).toBe('$19.99')
  })
})

describe('calculateQuoteTotals', () => {
  it('calculates subtotal, discount, delivery, and exclusive tax', () => {
    const result = calculateQuoteTotals({
      currency: 'usd',
      lines: [
        { quantity: 2, unitPriceMicros: 19_990_000 },
        { quantity: 1, unitPriceMicros: 5_000_000 },
      ],
      discount: { type: 'percent', percentBps: 1_000 },
      deliveryMicros: 3_000_000,
      tax: { rateBps: 2_000, inclusive: false, appliesToDelivery: false },
      quotedTotalMicros: 50_000_000,
    })

    expect(result.currency).toBe('USD')
    expect(result.subtotalMicros).toBe(44_980_000)
    expect(result.discountMicros).toBe(4_498_000)
    expect(result.netSubtotalMicros).toBe(40_482_000)
    expect(result.taxMicros).toBe(8_096_400)
    expect(result.totalMicros).toBe(51_578_400)
    expect(result.reconciliation?.differenceMicros).toBe(-1_578_400)
    expect(result.warnings).toHaveLength(1)
  })

  it('caps fixed discounts at the subtotal', () => {
    const result = calculateQuoteTotals({
      currency: 'EUR',
      lines: [{ quantity: 1, unitPriceMicros: 100_000 }],
      discount: { type: 'fixed', amountMicros: 200_000 },
    })

    expect(result.discountMicros).toBe(100_000)
    expect(result.totalMicros).toBe(0)
    expect(result.warnings[0]).toContain('capped')
  })

  it('extracts inclusive tax from the taxable base', () => {
    const result = calculateQuoteTotals({
      currency: 'GBP',
      lines: [{ quantity: 1, unitPriceMicros: 12_000_000 }],
      deliveryMicros: 2_000_000,
      tax: { rateBps: 2_000, inclusive: true, appliesToDelivery: true },
    })

    expect(result.taxMicros).toBe(2_333_333)
    expect(result.totalMicros).toBe(14_000_000)
  })

  it('rejects invalid input', () => {
    expect(() =>
      calculateQuoteTotals({
        currency: 'US',
        lines: [{ quantity: 1, unitPriceMicros: 1 }],
      }),
    ).toThrow(/currency/i)

    expect(() =>
      calculateQuoteTotals({
        currency: 'USD',
        lines: [{ quantity: 0, unitPriceMicros: 1 }],
      }),
    ).toThrow(/quantity/i)

    expect(() =>
      calculateQuoteTotals({
        currency: 'USD',
        lines: [{ quantity: 1, unitPriceMicros: 1 }],
        discount: { type: 'percent', percentBps: 10_001 },
      }),
    ).toThrow(/discount/i)
  })
})
