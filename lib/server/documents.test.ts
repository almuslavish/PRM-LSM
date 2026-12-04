import { describe, expect, it } from 'vitest'
import {
  normalizeContentType,
  parseCsvQuotation,
  validateDocumentBytes,
} from './documents'

const csv = `Supplier,Description,Quantity,Unit,Unit Price,Currency,Delivery Cost,Tax Rate,Lead Time,Payment Terms,Warranty,Specifications,Total
Acme Packaging,Recycled mailer box,10,units,2.50,USD,5.00,20%,14 days,Net 30,12 months,FSC certified,30.00
Acme Packaging,Printed tape,2,rolls,4.00,USD,,,,,,Water based,8.00
`

describe('parseCsvQuotation', () => {
  it('parses line items and shared commercial terms from CSV', () => {
    const result = parseCsvQuotation(csv)

    expect(result.rowCount).toBe(2)
    expect(result.extraction.supplierName).toBe('Acme Packaging')
    expect(result.extraction.currency).toBe('USD')
    expect(result.extraction.lines).toHaveLength(2)
    expect(result.extraction.lines[0]).toMatchObject({
      description: 'Recycled mailer box',
      quantity: '10',
      unit: 'units',
      unitPrice: '2.50',
    })
    expect(result.extraction.deliveryCost).toBe('5.00')
    expect(result.extraction.taxRatePercent).toBe('20%')
    expect(result.extraction.deliveryTimeDays).toBe(14)
    expect(result.extraction.paymentTerms).toBe('Net 30')
    expect(result.extraction.warrantyText).toBe('12 months')
    expect(result.extraction.warrantyMonths).toBe(12)
    expect(result.extraction.specifications).toContain('FSC certified')
    expect(result.extraction.quotedTotal).toBe('30.00')
  })

  it('records missing columns rather than inventing values', () => {
    const result = parseCsvQuotation(
      'Description,Quantity,Unit Price\nBox,1,2.50\n',
    )

    expect(result.extraction.missingFields).toContain('currency')
    expect(result.extraction.missingFields).toContain('delivery cost')
    expect(result.extraction.missingFields).toContain('delivery time')
    expect(result.extraction.missingFields).toContain('payment terms')
    expect(result.extraction.missingFields).toContain('warranty')
  })

  it('rejects empty CSV input', () => {
    expect(() => parseCsvQuotation('')).toThrow(/does not contain any rows/i)
  })
})

describe('document validation', () => {
  it('detects supported types from MIME or extension', () => {
    expect(normalizeContentType('application/pdf; charset=binary', 'x')).toBe(
      'application/pdf',
    )
    expect(normalizeContentType('', 'quote.CSV')).toBe('text/csv')
    expect(normalizeContentType('', 'quote.png')).toBeNull()
  })

  it('validates PDF magic bytes and size limits', () => {
    const pdf = new TextEncoder().encode('%PDF-1.7 test')
    expect(validateDocumentBytes(pdf, 'application/pdf')).toEqual({ ok: true })

    const fakePdf = new TextEncoder().encode('not a pdf')
    expect(validateDocumentBytes(fakePdf, 'application/pdf')).toMatchObject({
      ok: false,
    })

    expect(validateDocumentBytes(new Uint8Array(), 'text/csv')).toMatchObject({
      ok: false,
    })
  })
})
