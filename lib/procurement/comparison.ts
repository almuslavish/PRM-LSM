import {
  type ComparedQuote,
  type ComparisonResult,
  type EvaluationCriteria,
  type Quotation,
  type Supplier,
} from './schemas'
import { normalizeCurrency } from './money'

type CriterionKey = keyof EvaluationCriteria['weights']

const criterionLabels: Record<CriterionKey, string> = {
  cost: 'cost',
  compliance: 'specification compliance',
  delivery: 'delivery time',
  warranty: 'warranty',
  payment: 'payment terms',
  performance: 'supplier performance',
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10))
}

function scoreCost(totalMicros: number, lowestMicros: number): number | null {
  if (lowestMicros <= 0) return null
  return clampScore((lowestMicros / totalMicros) * 100)
}

function scoreLeadTime(
  days: number | null,
  minimumDays: number | null,
): number | null {
  if (days === null || minimumDays === null) return null
  if (days <= 0) return 100
  if (minimumDays <= 0) return 100
  return clampScore((minimumDays / days) * 100)
}

function scoreWarranty(
  months: number | null,
  maximumMonths: number | null,
): number | null {
  if (months === null || maximumMonths === null || maximumMonths <= 0) {
    return null
  }
  return clampScore((months / maximumMonths) * 100)
}

export function computeComparison(
  quotes: Quotation[],
  criteria: EvaluationCriteria,
  suppliers: Supplier[] = [],
): ComparisonResult {
  if (quotes.length === 0) {
    throw new Error('Select at least one quotation to compare.')
  }

  const currencies = new Set(
    quotes.map((quote) => normalizeCurrency(quote.data.currency)),
  )
  if (currencies.size > 1) {
    throw new Error(
      'Selected quotations use different currencies. Compare quotations in the same currency or add verified exchange rates.',
    )
  }

  const currency = [...currencies][0]
  const totalWeight = Object.values(criteria.weights).reduce(
    (sum, weight) => sum + weight,
    0,
  )
  if (totalWeight <= 0) {
    throw new Error('Configure at least one evaluation weight above zero.')
  }

  const supplierById = new Map(
    suppliers.map((supplier) => [supplier.id, supplier]),
  )

  const lowestMicros = Math.min(
    ...quotes.map((quote) => quote.totals.totalMicros),
  )
  const leadTimes = quotes
    .map((quote) => quote.deliveryTimeDays)
    .filter((days): days is number => typeof days === 'number')
  const minimumDays = leadTimes.length > 0 ? Math.min(...leadTimes) : null
  const warrantyMonths = quotes
    .map((quote) => quote.warrantyMonths)
    .filter((months): months is number => typeof months === 'number')
  const maximumMonths =
    warrantyMonths.length > 0 ? Math.max(...warrantyMonths) : null

  const resultWarnings = new Set<string>()
  const resultMissing = new Set<string>()

  const compared: ComparedQuote[] = quotes.map((quote) => {
    const assessment = criteria.assessments[quote.id] ?? {
      complianceScore: null,
      paymentScore: null,
      performanceScore: null,
    }
    const supplier = supplierById.get(quote.supplierId)

    const scores: ComparedQuote['scores'] = {
      cost: scoreCost(quote.totals.totalMicros, lowestMicros),
      compliance: assessment.complianceScore,
      delivery: scoreLeadTime(quote.deliveryTimeDays, minimumDays),
      warranty: scoreWarranty(quote.warrantyMonths, maximumMonths),
      payment: assessment.paymentScore,
      performance:
        assessment.performanceScore ??
        supplier?.performanceScore ??
        null,
    }

    const missing: string[] = []
    for (const [key, score] of Object.entries(scores) as [
      CriterionKey,
      number | null,
    ][]) {
      if (score === null && criteria.weights[key] > 0) {
        missing.push(`Missing ${criterionLabels[key]} score`)
        resultMissing.add(
          `${quote.supplierName}: missing ${criterionLabels[key]}`,
        )
      }
    }

    for (const warning of quote.totals.warnings) {
      resultWarnings.add(`${quote.supplierName}: ${warning}`)
    }

    const availableWeight = (
      Object.keys(criteria.weights) as CriterionKey[]
    ).reduce((sum, key) => {
      const weight = criteria.weights[key]
      return scores[key] === null ? sum : sum + weight
    }, 0)

    const weightedScore =
      availableWeight > 0
        ? clampScore(
            (Object.keys(criteria.weights) as CriterionKey[]).reduce(
              (sum, key) => {
                const score = scores[key]
                return score === null
                  ? sum
                  : sum + score * criteria.weights[key]
              },
              0,
            ) / availableWeight,
          )
        : null

    return {
      quotationId: quote.id,
      supplierId: quote.supplierId,
      supplierName: quote.supplierName,
      totalMicros: quote.totals.totalMicros,
      deliveryTimeDays: quote.deliveryTimeDays,
      warrantyMonths: quote.warrantyMonths,
      scores,
      weightedScore,
      missing,
    }
  })

  const lowest = compared.reduce((best, quote) =>
    quote.totalMicros < best.totalMicros ? quote : best,
  )

  const scored = compared.filter(
    (quote): quote is ComparedQuote & { weightedScore: number } =>
      quote.weightedScore !== null,
  )
  const highest =
    scored.length > 0
      ? scored.reduce((best, quote) =>
          quote.weightedScore > best.weightedScore ? quote : best,
        )
      : null

  if (compared.length > 1) {
    const allTotalsEqual = compared.every(
      (quote) => quote.totalMicros === lowest.totalMicros,
    )
    if (allTotalsEqual) {
      resultWarnings.add(
        'All selected quotations have the same calculated total. Review specifications and qualitative criteria.',
      )
    }
  }

  if (new Set(quotes.map((quote) => quote.supplierId)).size < quotes.length) {
    resultWarnings.add(
      'More than one quotation comes from the same supplier. Confirm which quotation is authoritative.',
    )
  }

  return {
    currency,
    quotes: compared,
    lowestTotalQuotationId: lowest.quotationId,
    highestScoreQuotationId: highest?.quotationId ?? null,
    warnings: [...resultWarnings],
    missing: [...resultMissing],
  }
}
