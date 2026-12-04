export type Money = {
  amountMicros: number
  currency: string
}

export const MICROS_PER_UNIT = 1_000_000

const currencyPattern = /^[A-Z]{3}$/
const maxSafeMicros = Number.MAX_SAFE_INTEGER

export function isSupportedCurrency(value: string): boolean {
  return currencyPattern.test(value)
}

export function normalizeCurrency(value: string): string {
  return value.trim().toUpperCase()
}

export function toMicrosFromUnits(units: number): number {
  if (!Number.isFinite(units)) {
    throw new Error('Amount is not a finite number.')
  }
  const micros = Math.round(units * MICROS_PER_UNIT)
  if (!Number.isSafeInteger(micros) || Math.abs(micros) > maxSafeMicros) {
    throw new Error('Amount is outside the supported range.')
  }
  return micros
}

export function fromMicrosToUnits(micros: number): number {
  return micros / MICROS_PER_UNIT
}

function normalizeNumericText(value: string): {
  negative: boolean
  integer: string
  fraction: string
} | null {
  let text = value.trim()
  if (!text) return null

  let negative = false

  const parenthesized = /^\((.*)\)$/.exec(text)
  if (parenthesized) {
    negative = true
    text = parenthesized[1].trim()
  }

  text = text.replace(/[^0-9.,\-+\s]/g, '').replace(/\s/g, '')
  if (!text) return null

  if (text.startsWith('-')) {
    negative = !negative
    text = text.slice(1)
  } else if (text.startsWith('+')) {
    text = text.slice(1)
  }

  const normalized = text.replace(/,/g, '')
  if (!/^\d*(\.\d*)?$/.test(normalized)) return null

  const [rawInteger = '0', rawFraction = ''] = normalized.split('.')
  const integer = rawInteger || '0'
  const fraction = rawFraction

  return { negative, integer, fraction }
}

export function parseDecimalToMicros(value: string | number): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    return toMicrosFromUnits(value)
  }

  const normalized = normalizeNumericText(value)
  if (!normalized) return null

  const fraction = normalized.fraction
  const padded = fraction.length <= 6 ? fraction.padEnd(6, '0') : fraction.slice(0, 6)
  const roundingDigit = fraction.length > 6 ? Number(fraction[6]) : 0
  const fractionMicros = Number(padded || '0') + (roundingDigit >= 5 ? 1 : 0)

  const integerPart = BigInt(normalized.integer || '0')
  const micros = integerPart * BigInt(MICROS_PER_UNIT) + BigInt(fractionMicros)
  const signed = normalized.negative ? -micros : micros

  if (
    signed > BigInt(maxSafeMicros) ||
    signed < BigInt(-maxSafeMicros)
  ) {
    return null
  }

  return Number(signed)
}

export function microsToDecimalString(
  micros: number,
  maxFractionDigits = 4,
): string {
  if (!Number.isSafeInteger(micros)) {
    throw new Error('Micros must be a safe integer.')
  }

  const negative = micros < 0
  const absolute = Math.abs(micros)
  const whole = Math.floor(absolute / MICROS_PER_UNIT)
  const fraction = String(absolute % MICROS_PER_UNIT).padStart(6, '0')

  let trimmed = fraction.slice(0, Math.max(0, Math.min(6, maxFractionDigits)))
  trimmed = trimmed.replace(/0+$/, '')

  const result = trimmed ? `${whole}.${trimmed}` : String(whole)
  return negative ? `-${result}` : result
}

export function formatMoney(money: Money, locale = 'en-US'): string {
  if (!isSupportedCurrency(money.currency)) {
    return `${microsToDecimalString(money.amountMicros, 2)} ${money.currency}`
  }

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: money.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(fromMicrosToUnits(money.amountMicros))
}

export function formatMicros(micros: number, currency: string, locale = 'en-US') {
  return formatMoney({ amountMicros: micros, currency }, locale)
}

export type QuoteLineCalculationInput = {
  quantity: number
  unitPriceMicros: number
}

export type QuoteDiscount =
  | { type: 'none' }
  | { type: 'percent'; percentBps: number }
  | { type: 'fixed'; amountMicros: number }

export type QuoteTax = {
  rateBps: number
  inclusive: boolean
  appliesToDelivery: boolean
}

export type QuoteCalculationInput = {
  currency: string
  lines: QuoteLineCalculationInput[]
  discount?: QuoteDiscount | null
  deliveryMicros?: number | null
  tax?: QuoteTax | null
  quotedTotalMicros?: number | null
}

export type QuoteCalculationResult = {
  currency: string
  lineTotalsMicros: number[]
  subtotalMicros: number
  discountMicros: number
  netSubtotalMicros: number
  deliveryMicros: number
  taxMicros: number
  totalMicros: number
  warnings: string[]
  reconciliation:
    | {
        quotedTotalMicros: number
        calculatedTotalMicros: number
        differenceMicros: number
      }
    | null
}

function assertSafeMicros(value: number, label: string) {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} must be a safe integer amount in micros.`)
  }
}

function roundHalfAwayFromZero(value: number): number {
  return value >= 0 ? Math.round(value) : -Math.round(-value)
}

export function calculateQuoteTotals(
  input: QuoteCalculationInput,
): QuoteCalculationResult {
  const currency = normalizeCurrency(input.currency)
  if (!isSupportedCurrency(currency)) {
    throw new Error('A valid ISO 4217 currency code is required.')
  }

  if (!Array.isArray(input.lines) || input.lines.length === 0) {
    throw new Error('At least one quotation line is required.')
  }

  const warnings: string[] = []
  const lineTotalsMicros = input.lines.map((line, index) => {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new Error(`Line ${index + 1} quantity must be a positive integer.`)
    }
    assertSafeMicros(line.unitPriceMicros, `Line ${index + 1} unit price`)
    if (line.unitPriceMicros < 0) {
      throw new Error(`Line ${index + 1} unit price cannot be negative.`)
    }
    const total = line.quantity * line.unitPriceMicros
    if (!Number.isSafeInteger(total)) {
      throw new Error(`Line ${index + 1} total is outside the supported range.`)
    }
    return total
  })

  const subtotalMicros = lineTotalsMicros.reduce((sum, value) => sum + value, 0)
  assertSafeMicros(subtotalMicros, 'Subtotal')

  let discountMicros = 0
  const discount = input.discount ?? { type: 'none' }

  if (discount.type === 'percent') {
    if (
      !Number.isInteger(discount.percentBps) ||
      discount.percentBps < 0 ||
      discount.percentBps > 10_000
    ) {
      throw new Error('Discount percentage must be between 0 and 100.')
    }
    discountMicros = roundHalfAwayFromZero(
      (subtotalMicros * discount.percentBps) / 10_000,
    )
  } else if (discount.type === 'fixed') {
    assertSafeMicros(discount.amountMicros, 'Discount')
    if (discount.amountMicros < 0) {
      throw new Error('Discount cannot be negative.')
    }
    discountMicros = Math.min(discount.amountMicros, subtotalMicros)
    if (discount.amountMicros > subtotalMicros) {
      warnings.push('Fixed discount exceeded the subtotal and was capped.')
    }
  }

  const netSubtotalMicros = subtotalMicros - discountMicros
  if (netSubtotalMicros < 0) {
    throw new Error('Discount cannot exceed the subtotal.')
  }

  const deliveryMicros = input.deliveryMicros ?? 0
  assertSafeMicros(deliveryMicros, 'Delivery cost')
  if (deliveryMicros < 0) {
    throw new Error('Delivery cost cannot be negative.')
  }

  const tax = input.tax ?? null
  let taxMicros = 0

  if (tax) {
    if (
      !Number.isInteger(tax.rateBps) ||
      tax.rateBps < 0 ||
      tax.rateBps > 10_000
    ) {
      throw new Error('Tax rate must be between 0 and 100 percent.')
    }

    const taxableBase =
      netSubtotalMicros + (tax.appliesToDelivery ? deliveryMicros : 0)

    if (tax.inclusive) {
      const divisor = 10_000 + tax.rateBps
      taxMicros =
        divisor === 0
          ? 0
          : roundHalfAwayFromZero((taxableBase * tax.rateBps) / divisor)
    } else {
      taxMicros = roundHalfAwayFromZero(
        (taxableBase * tax.rateBps) / 10_000,
      )
    }
  }

  const totalMicros =
    netSubtotalMicros + deliveryMicros + (tax?.inclusive ? 0 : taxMicros)

  if (!Number.isSafeInteger(totalMicros) || totalMicros < 0) {
    throw new Error('Calculated total is outside the supported range.')
  }

  let reconciliation: QuoteCalculationResult['reconciliation'] = null
  if (typeof input.quotedTotalMicros === 'number') {
    assertSafeMicros(input.quotedTotalMicros, 'Quoted total')
    if (input.quotedTotalMicros < 0) {
      throw new Error('Quoted total cannot be negative.')
    }
    const differenceMicros = input.quotedTotalMicros - totalMicros
    reconciliation = {
      quotedTotalMicros: input.quotedTotalMicros,
      calculatedTotalMicros: totalMicros,
      differenceMicros,
    }
    if (Math.abs(differenceMicros) > 1) {
      warnings.push(
        'The quoted total does not match the calculated total. Review taxes, delivery charges, and whether the total already includes them.',
      )
    }
  }

  return {
    currency,
    lineTotalsMicros,
    subtotalMicros,
    discountMicros,
    netSubtotalMicros,
    deliveryMicros,
    taxMicros,
    totalMicros,
    warnings,
    reconciliation,
  }
}

export function sumMoneyByCurrency(items: Money[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const item of items) {
    if (!isSupportedCurrency(item.currency)) continue
    totals.set(
      item.currency,
      (totals.get(item.currency) ?? 0) + item.amountMicros,
    )
  }
  return totals
}
