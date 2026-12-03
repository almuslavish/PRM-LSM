import { describe, expect, it } from 'vitest'
import type { Supplier } from './suppliers'
import {
  buildRfqEmail,
  emptyRfqForm,
  hasRfqErrors,
  validateRfq,
  type RfqFormValues,
} from './rfq'

const supplier: Supplier = {
  id: 'novapack-solutions',
  name: 'NovaPack Solutions',
  tagline: 'Custom sustainable packaging at scale',
  description: '',
  categories: ['Packaging & Labels'],
  country: 'China',
  city: 'Shenzhen',
  priceIndex: 22,
  moq: 500,
  leadTimeDays: 18,
  rating: 4.6,
  reviews: 214,
  onTimeRate: 94,
  certifications: ['ISO 9001', 'FSC'],
  verified: true,
  founded: 2011,
  employees: '250-500',
  paymentTerms: 'Net 30',
  strengths: [],
  website: 'novapack.example.com',
  email: 'sales@novapack.example.com',
  phone: '+86 755 000 0000',
}

const validValues: RfqFormValues = {
  fullName: 'Jordan Lee',
  email: 'jordan@acmeretail.com',
  company: 'Acme Retail Co.',
  product: 'Custom mailer boxes',
  quantity: '5000',
  targetUnitPrice: '0.85',
  targetLeadTime: '21',
  destination: 'United States',
  message: 'Recycled board preferred. Please include samples.',
}

describe('validateRfq', () => {
  it('accepts a complete request', () => {
    expect(validateRfq(validValues)).toEqual({})
    expect(hasRfqErrors(validateRfq(validValues))).toBe(false)
  })

  it('requires the required fields', () => {
    const errors = validateRfq({ ...emptyRfqForm })
    expect(Object.keys(errors).sort()).toEqual(
      [
        'company',
        'destination',
        'email',
        'fullName',
        'message',
        'product',
        'quantity',
      ].sort(),
    )
    expect(hasRfqErrors(errors)).toBe(true)
  })

  it('rejects an invalid email address', () => {
    expect(validateRfq({ ...validValues, email: 'not-an-email' }).email).toBe(
      'Enter a valid email address.',
    )
  })

  it('rejects invalid quantities', () => {
    expect(validateRfq({ ...validValues, quantity: '0' }).quantity).toBeDefined()
    expect(
      validateRfq({ ...validValues, quantity: '2.5' }).quantity,
    ).toBeDefined()
    expect(
      validateRfq({ ...validValues, quantity: 'many' }).quantity,
    ).toBeDefined()
  })

  it('allows optional target price and lead time to be blank', () => {
    const errors = validateRfq({
      ...validValues,
      targetUnitPrice: '',
      targetLeadTime: '',
    })
    expect(errors).toEqual({})
  })

  it('rejects invalid optional target price and lead time', () => {
    expect(
      validateRfq({ ...validValues, targetUnitPrice: '-1' }).targetUnitPrice,
    ).toBeDefined()
    expect(
      validateRfq({ ...validValues, targetLeadTime: '1.5' }).targetLeadTime,
    ).toBeDefined()
  })

  it('requires a detailed message', () => {
    expect(validateRfq({ ...validValues, message: 'Hi' }).message).toBeDefined()
  })
})

describe('buildRfqEmail', () => {
  it('builds a subject and body from the request', () => {
    const { subject, body } = buildRfqEmail(supplier, validValues)

    expect(subject).toBe('RFQ: Custom mailer boxes (5000 units)')
    expect(body).toContain('Hello NovaPack Solutions,')
    expect(body).toContain('Product / specification: Custom mailer boxes')
    expect(body).toContain('Quantity: 5000 units')
    expect(body).toContain('Target unit price: 0.85')
    expect(body).toContain('Target lead time: 21 days')
    expect(body).toContain('Delivery country / region: United States')
    expect(body).toContain('Recycled board preferred.')
    expect(body).toContain('jordan@acmeretail.com')
    expect(body).toContain('Sent via Sourcely')
  })

  it('marks blank optional targets as open to quote', () => {
    const { body } = buildRfqEmail(supplier, {
      ...validValues,
      targetUnitPrice: '',
      targetLeadTime: '',
    })

    expect(body).toContain('Target unit price: Open to quote')
    expect(body).toContain('Target lead time: Open to quote')
  })

  it('creates an encoded mailto link to the supplier', () => {
    const { subject, body, mailto } = buildRfqEmail(supplier, validValues)

    expect(mailto).toBe(
      `mailto:${supplier.email}?subject=${encodeURIComponent(
        subject,
      )}&body=${encodeURIComponent(body)}`,
    )
    expect(mailto.startsWith('mailto:sales@novapack.example.com?')).toBe(true)
    expect(mailto).not.toContain(' ')
  })
})
