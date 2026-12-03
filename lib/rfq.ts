import type { Supplier } from './suppliers'

export type RfqFormValues = {
  fullName: string
  email: string
  company: string
  product: string
  quantity: string
  targetUnitPrice: string
  targetLeadTime: string
  destination: string
  message: string
}

export type RfqErrors = Partial<Record<keyof RfqFormValues, string>>

export type RfqEmail = {
  subject: string
  body: string
  mailto: string
}

export const emptyRfqForm: RfqFormValues = {
  fullName: '',
  email: '',
  company: '',
  product: '',
  quantity: '',
  targetUnitPrice: '',
  targetLeadTime: '',
  destination: '',
  message: '',
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isPositiveInteger(value: string) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0
}

function isPositiveNumber(value: string) {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0
}

export function validateRfq(values: RfqFormValues): RfqErrors {
  const errors: RfqErrors = {}

  if (!values.fullName.trim()) {
    errors.fullName = 'Enter your name.'
  }

  if (!values.email.trim()) {
    errors.email = 'Enter your work email.'
  } else if (!emailPattern.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }

  if (!values.company.trim()) {
    errors.company = 'Enter your company name.'
  }

  if (!values.product.trim()) {
    errors.product = 'Describe the product you need.'
  } else if (values.product.trim().length < 3) {
    errors.product = 'Add a little more detail about the product.'
  }

  if (!values.quantity.trim()) {
    errors.quantity = 'Enter the quantity you need.'
  } else if (!isPositiveInteger(values.quantity.trim())) {
    errors.quantity = 'Enter a whole number greater than zero.'
  }

  if (
    values.targetUnitPrice.trim() &&
    !isPositiveNumber(values.targetUnitPrice.trim())
  ) {
    errors.targetUnitPrice = 'Enter a positive number or leave it blank.'
  }

  if (
    values.targetLeadTime.trim() &&
    !isPositiveInteger(values.targetLeadTime.trim())
  ) {
    errors.targetLeadTime = 'Enter a whole number of days or leave it blank.'
  }

  if (!values.destination.trim()) {
    errors.destination = 'Enter the delivery country or region.'
  }

  if (!values.message.trim()) {
    errors.message = 'Add your requirements for the supplier.'
  } else if (values.message.trim().length < 10) {
    errors.message = 'Add a little more detail (at least 10 characters).'
  }

  return errors
}

export function hasRfqErrors(errors: RfqErrors) {
  return Object.keys(errors).length > 0
}

export function composeRfqMessage(
  values: RfqFormValues & { supplierName: string },
): { subject: string; body: string } {
  const product = values.product.trim()
  const quantity = values.quantity.trim()
  const targetPrice = values.targetUnitPrice.trim()
  const targetLeadTime = values.targetLeadTime.trim()

  const subject = `RFQ: ${product} (${quantity} units)`

  const body = [
    `Hello ${values.supplierName},`,
    '',
    `${values.company.trim()} would like to request a quote for the following:`,
    '',
    `Product / specification: ${product}`,
    `Quantity: ${quantity} units`,
    `Target unit price: ${targetPrice || 'Open to quote'}`,
    `Target lead time: ${targetLeadTime ? `${targetLeadTime} days` : 'Open to quote'}`,
    `Delivery country / region: ${values.destination.trim()}`,
    '',
    'Additional requirements:',
    values.message.trim(),
    '',
    'Contact:',
    values.fullName.trim(),
    values.company.trim(),
    values.email.trim(),
    '',
    'Sent via Sourcely',
  ].join('\n')

  return { subject, body }
}

export function buildRfqEmail(
  supplier: Supplier,
  values: RfqFormValues,
): RfqEmail {
  const { subject, body } = composeRfqMessage({
    ...values,
    supplierName: supplier.name,
  })

  const mailto = `mailto:${supplier.email}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(body)}`

  return { subject, body, mailto }
}

export function getRfqEndpoint() {
  return process.env.NEXT_PUBLIC_RFQ_ENDPOINT?.trim() ?? ''
}

export type RfqSubmitResult =
  | { ok: true }
  | { ok: false; reason: string }

export async function submitRfq(
  supplierId: string,
  values: RfqFormValues,
): Promise<RfqSubmitResult> {
  const endpoint = getRfqEndpoint()
  if (!endpoint) return { ok: false, reason: 'not-configured' }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ supplierId, ...values }),
    })

    if (!response.ok) return { ok: false, reason: 'request-failed' }

    const data: unknown = await response.json().catch(() => ({}))
    if (
      data &&
      typeof data === 'object' &&
      'delivered' in data &&
      data.delivered === false
    ) {
      const reason =
        'reason' in data && typeof data.reason === 'string'
          ? data.reason
          : 'request-failed'
      return { ok: false, reason }
    }

    return { ok: true }
  } catch {
    return { ok: false, reason: 'network' }
  }
}
