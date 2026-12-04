import {
  type AiExtraction,
  type QuoteData,
  type Quotation,
} from './schemas'
import {
  microsToDecimalString,
  normalizeCurrency,
  parseDecimalToMicros,
  isSupportedCurrency,
} from './money'
import { calculateQuoteTotals, type QuoteCalculationResult } from './money'

export class QuoteDataError extends Error {
  readonly missing: string[]

  constructor(message: string, missing: string[] = []) {
    super(message)
    this.name = 'QuoteDataError'
    this.missing = missing
  }
}

export function parsePercentToBps(value: string | null): number | null {
  if (value === null) return null
  const micros = parseDecimalToMicros(value.replace('%', '').trim())
  if (micros === null) return null
  const bps = Math.round(micros / 10_000)
  if (bps < 0 || bps > 10_000) return null
  return bps
}

export function parseMonthsFromText(value: string | null): number | null {
  if (!value) return null
  const match = /(\d{1,3})\s*(month|months|mo)\b/i.exec(value)
  if (!match) return null
  const months = Number(match[1])
  return Number.isInteger(months) && months >= 0 && months <= 600
    ? months
    : null
}

export type NormalizedExtraction = {
  supplierName: string | null
  data: QuoteData
  deliveryTimeDays: number | null
  paymentTerms: string | null
  warrantyText: string | null
  warrantyMonths: number | null
  validityDate: string | null
  specifications: string[]
  warnings: string[]
  missing: string[]
}

export function normalizeAiExtraction(
  extraction: AiExtraction,
  options: {
    fallbackCurrency?: string
    fallbackSupplierName?: string
  } = {},
): NormalizedExtraction {
  const missing: string[] = []
  const warnings: string[] = [...extraction.uncertainties]

  const currency = normalizeCurrency(
    extraction.currency?.trim() ||
      options.fallbackCurrency?.trim() ||
      '',
  )
  if (!isSupportedCurrency(currency)) {
    missing.push('currency')
    throw new QuoteDataError(
      'The quotation currency is missing or invalid. Select the quoted currency.',
      missing,
    )
  }

  if (extraction.lines.length === 0) {
    missing.push('line items')
    throw new QuoteDataError(
      'No quotation line items were found. Add at least one line with a quantity and unit price.',
      missing,
    )
  }

  const lines = extraction.lines.map((line, index) => {
    const description = line.description.trim() || `Line ${index + 1}`
    const quantity = line.quantity
      ? Number(String(line.quantity).replace(/[^0-9]/g, ''))
      : Number.NaN
    if (!Number.isInteger(quantity) || quantity <= 0) {
      missing.push(`line ${index + 1} quantity`)
    }

    const unitPriceMicros = line.unitPrice
      ? parseDecimalToMicros(line.unitPrice)
      : null
    if (unitPriceMicros === null || unitPriceMicros < 0) {
      missing.push(`line ${index + 1} unit price`)
    }

    return {
      description,
      quantity: Number.isInteger(quantity) && quantity > 0 ? quantity : 0,
      unit: line.unit?.trim() || 'units',
      unitPriceMicros: unitPriceMicros ?? 0,
      specifications: line.specifications?.trim() ?? '',
    }
  })

  if (missing.length > 0) {
    throw new QuoteDataError(
      `Review the extracted quotation before saving. Missing or invalid: ${missing.join(', ')}.`,
      missing,
    )
  }

  let discount: QuoteData['discount'] = { type: 'none' }
  if (extraction.discountType === 'percent') {
    const bps = parsePercentToBps(extraction.discountValue)
    if (bps === null) {
      missing.push('discount percentage')
      throw new QuoteDataError(
        'The quotation discount percentage is invalid. Enter 0-100 or set the discount to none.',
        missing,
      )
    }
    discount = { type: 'percent', percentBps: bps }
  } else if (extraction.discountType === 'fixed') {
    const micros = extraction.discountValue
      ? parseDecimalToMicros(extraction.discountValue)
      : null
    if (micros === null || micros < 0) {
      missing.push('discount amount')
      throw new QuoteDataError(
        'The quotation discount amount is invalid.',
        missing,
      )
    }
    discount = { type: 'fixed', amountMicros: micros }
  }

  let deliveryMicros = 0
  if (extraction.deliveryCost) {
    const parsed = parseDecimalToMicros(extraction.deliveryCost)
    if (parsed === null || parsed < 0) {
      warnings.push(
        'Delivery cost could not be read reliably. Review the delivery charge before relying on the total.',
      )
      missing.push('delivery cost')
    } else {
      deliveryMicros = parsed
    }
  } else {
    warnings.push(
      'No delivery cost was found. The calculated total currently excludes delivery, which may understate the evaluated cost.',
    )
    missing.push('delivery cost')
  }

  let tax: QuoteData['tax'] = null
  if (extraction.taxRatePercent) {
    const rateBps = parsePercentToBps(extraction.taxRatePercent)
    if (rateBps === null) {
      warnings.push(
        'The tax rate could not be read reliably. Review tax treatment before relying on the total.',
      )
      missing.push('tax rate')
    } else {
      tax = {
        rateBps,
        inclusive: extraction.taxInclusive === true,
        appliesToDelivery: extraction.taxAppliesToDelivery === true,
      }
      if (extraction.taxInclusive === null) {
        warnings.push(
          'It is unclear whether quoted prices include tax. The calculation currently treats tax as additional.',
        )
      }
      if (extraction.taxAppliesToDelivery === null) {
        warnings.push(
          'It is unclear whether tax applies to delivery. The calculation currently applies tax to goods only.',
        )
      }
    }
  }

  let quotedTotalMicros: number | null = null
  if (extraction.quotedTotal) {
    const parsed = parseDecimalToMicros(extraction.quotedTotal)
    if (parsed !== null && parsed >= 0) {
      quotedTotalMicros = parsed
    } else {
      warnings.push(
        'The quoted total could not be read reliably and was excluded from reconciliation.',
      )
      missing.push('quoted total')
    }
  }

  const warrantyMonths =
    extraction.warrantyMonths ??
    parseMonthsFromText(extraction.warrantyText)

  if (!extraction.deliveryTimeDays) {
    missing.push('delivery time')
  }
  if (warrantyMonths === null) {
    missing.push('warranty')
  }
  if (!extraction.paymentTerms) {
    missing.push('payment terms')
  }

  const data: QuoteData = {
    currency,
    lines,
    discount,
    deliveryMicros,
    tax,
    quotedTotalMicros,
  }

  return {
    supplierName:
      extraction.supplierName?.trim() ||
      options.fallbackSupplierName?.trim() ||
      null,
    data,
    deliveryTimeDays: extraction.deliveryTimeDays,
    paymentTerms: extraction.paymentTerms,
    warrantyText: extraction.warrantyText,
    warrantyMonths,
    validityDate: extraction.validityDate,
    specifications: extraction.specifications,
    warnings: [...new Set(warnings)],
    missing: [...new Set(missing)],
  }
}

export function calculateFromExtraction(
  extraction: AiExtraction,
  options: {
    fallbackCurrency?: string
    fallbackSupplierName?: string
  } = {},
): {
  normalized: NormalizedExtraction
  totals: QuoteCalculationResult
} {
  const normalized = normalizeAiExtraction(extraction, options)
  const totals = calculateQuoteTotals({
    currency: normalized.data.currency,
    lines: normalized.data.lines.map((line) => ({
      quantity: line.quantity,
      unitPriceMicros: line.unitPriceMicros,
    })),
    discount: normalized.data.discount,
    deliveryMicros: normalized.data.deliveryMicros,
    tax: normalized.data.tax,
    quotedTotalMicros: normalized.data.quotedTotalMicros,
  })

  normalized.warnings = [
    ...new Set([...normalized.warnings, ...totals.warnings]),
  ]

  return { normalized, totals }
}

export function quoteToExtraction(quote: Quotation): AiExtraction {
  const discount =
    quote.data.discount.type === 'percent'
      ? {
          discountType: 'percent' as const,
          discountValue: microsToDecimalString(
            quote.data.discount.percentBps * 10_000,
            2,
          ),
        }
      : quote.data.discount.type === 'fixed'
        ? {
            discountType: 'fixed' as const,
            discountValue: microsToDecimalString(
              quote.data.discount.amountMicros,
              2,
            ),
          }
        : { discountType: 'none' as const, discountValue: null }

  return {
    supplierName: quote.supplierName,
    currency: quote.data.currency,
    lines: quote.data.lines.map((line) => ({
      description: line.description,
      quantity: String(line.quantity),
      unit: line.unit,
      unitPrice: microsToDecimalString(line.unitPriceMicros, 6),
      specifications: line.specifications || null,
    })),
    discountType: discount.discountType,
    discountValue: discount.discountValue,
    deliveryCost: microsToDecimalString(quote.data.deliveryMicros, 2),
    taxRatePercent: quote.data.tax
      ? microsToDecimalString(quote.data.tax.rateBps * 10_000, 2)
      : null,
    taxInclusive: quote.data.tax?.inclusive ?? null,
    taxAppliesToDelivery: quote.data.tax?.appliesToDelivery ?? null,
    quotedTotal:
      quote.data.quotedTotalMicros === null
        ? null
        : microsToDecimalString(quote.data.quotedTotalMicros, 2),
    deliveryTimeDays: quote.deliveryTimeDays,
    paymentTerms: quote.paymentTerms,
    warrantyText: quote.warrantyText,
    warrantyMonths: quote.warrantyMonths,
    validityDate: quote.validityDate,
    specifications: quote.specifications,
    missingFields: quote.extraction.missingFields,
    uncertainties: quote.extraction.uncertainties,
  }
}

export function emptyExtraction(
  supplierName: string | null = null,
  currency: string | null = null,
): AiExtraction {
  return {
    supplierName,
    currency,
    lines: [
      {
        description: '',
        quantity: '',
        unit: 'units',
        unitPrice: '',
        specifications: null,
      },
    ],
    discountType: 'none',
    discountValue: null,
    deliveryCost: null,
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
