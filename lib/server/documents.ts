import { parse } from 'csv-parse/sync'
import type { AiExtraction } from '@/lib/procurement/schemas'

export const maxDocumentBytes = 10 * 1024 * 1024

const supportedTypes = [
  'application/pdf',
  'text/csv',
  'application/csv',
  'text/plain',
] as const

export type SupportedContentType = (typeof supportedTypes)[number]

export function normalizeContentType(
  contentType: string,
  fileName: string,
): SupportedContentType | null {
  const type = contentType.toLowerCase().split(';')[0].trim()
  if (supportedTypes.includes(type as SupportedContentType)) {
    return type as SupportedContentType
  }
  const extension = fileName.toLowerCase().split('.').pop()
  if (extension === 'pdf') return 'application/pdf'
  if (extension === 'csv') return 'text/csv'
  if (extension === 'txt') return 'text/plain'
  return null
}

export function validateDocumentBytes(
  bytes: Uint8Array,
  contentType: SupportedContentType,
): { ok: true } | { ok: false; reason: string } {
  if (bytes.byteLength === 0) {
    return { ok: false, reason: 'The uploaded document is empty.' }
  }
  if (bytes.byteLength > maxDocumentBytes) {
    return {
      ok: false,
      reason: 'The uploaded document exceeds the 10 MB limit.',
    }
  }

  if (contentType === 'application/pdf') {
    const header = new TextDecoder().decode(bytes.slice(0, 5))
    if (!header.startsWith('%PDF-')) {
      return {
        ok: false,
        reason: 'The file content is not a valid PDF document.',
      }
    }
  }

  return { ok: true }
}

function headerKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const headerAliases = {
  description: [
    'description',
    'item description',
    'product',
    'product description',
    'product service',
    'service',
    'item',
    'details',
  ],
  quantity: ['quantity', 'qty', 'units', 'unit qty'],
  unit: ['unit', 'uom', 'unit of measure'],
  unitPrice: [
    'unit price',
    'price per unit',
    'price',
    'unit cost',
    'rate',
    'unit rate',
  ],
  currency: ['currency', 'ccy', 'curr'],
  discountPercent: [
    'discount percent',
    'discount percentage',
    'discount pct',
    'discount',
  ],
  discountAmount: ['discount amount', 'discount value'],
  taxRate: ['tax', 'tax rate', 'tax percent', 'vat', 'vat rate', 'gst', 'gst rate'],
  deliveryCost: [
    'delivery',
    'delivery cost',
    'delivery charge',
    'shipping',
    'shipping cost',
    'freight',
    'freight cost',
  ],
  total: [
    'total',
    'line total',
    'total price',
    'extended price',
    'amount',
    'subtotal',
    'grand total',
  ],
  supplier: ['supplier', 'supplier name', 'vendor', 'vendor name'],
  leadTime: [
    'lead time',
    'lead time days',
    'delivery days',
    'delivery time',
    'lead time in days',
  ],
  paymentTerms: ['payment terms', 'terms', 'payment'],
  warranty: ['warranty', 'warranty period', 'guarantee'],
  validity: ['validity', 'valid until', 'quote validity', 'validity period'],
  specifications: ['specifications', 'specification', 'specs', 'spec'],
} as const

type FieldName = keyof typeof headerAliases

function buildColumnMap(row: Record<string, unknown>): Partial<Record<FieldName, string>> {
  const map: Partial<Record<FieldName, string>> = {}
  const keys = Object.keys(row)
  for (const [field, aliases] of Object.entries(headerAliases) as [
    FieldName,
    readonly string[],
  ][]) {
    const found = keys.find((key) => {
      const normalized = headerKey(key)
      return aliases.some((alias) => normalized === alias)
    })
    if (found) map[field] = found
  }
  return map
}

function cell(
  row: Record<string, unknown>,
  columnMap: Partial<Record<FieldName, string>>,
  field: FieldName,
): string {
  const key = columnMap[field]
  if (!key) return ''
  const value = row[key]
  if (value === null || value === undefined) return ''
  return String(value).trim()
}

function parseInteger(value: string): number | null {
  const cleaned = value.replace(/[^0-9]/g, '')
  if (!cleaned) return null
  const parsed = Number(cleaned)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null
}

function parseMonths(value: string): number | null {
  if (!value) return null
  const match = /(\d{1,3})\s*(month|months|mo)\b/i.exec(value)
  if (!match) {
    const number = Number(value.replace(/[^0-9]/g, ''))
    return Number.isInteger(number) && number >= 0 && number <= 600
      ? number
      : null
  }
  return Number(match[1])
}

function cleanMoney(value: string): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (/^(n\/?a|none|included|tbd|-)$/i.test(trimmed)) return null
  return trimmed
}

export type CsvParseResult = {
  extraction: AiExtraction
  rowCount: number
}

export function parseCsvQuotation(text: string): CsvParseResult {
  const records = parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
    bom: true,
  }) as Record<string, unknown>[]

  if (records.length === 0) {
    throw new Error('The CSV file does not contain any rows.')
  }

  const columnMap = buildColumnMap(records[0])
  const lines: AiExtraction['lines'] = []
  const missingFields = new Set<string>()
  const uncertainties: string[] = []
  let supplierName: string | null = null
  let currency: string | null = null
  let discountType: AiExtraction['discountType'] = 'none'
  let discountValue: string | null = null
  let taxRatePercent: string | null = null
  let deliveryCost: string | null = null
  let quotedTotal: string | null = null
  let deliveryTimeDays: number | null = null
  let paymentTerms: string | null = null
  let warrantyText: string | null = null
  let warrantyMonths: number | null = null
  let validityDate: string | null = null
  const specifications: string[] = []

  for (const row of records) {
    const description = cell(row, columnMap, 'description')
    const quantityText = cell(row, columnMap, 'quantity')
    const unitPriceText = cell(row, columnMap, 'unitPrice')
    const rowTotalText = cell(row, columnMap, 'total')
    const rowCurrency = cell(row, columnMap, 'currency')
    const isSummaryRow =
      /^(grand\s+)?(sub)?total$/i.test(description) ||
      (/total/i.test(description) && !quantityText && !unitPriceText)

    if (!supplierName) supplierName = cell(row, columnMap, 'supplier') || null
    if (!currency && rowCurrency) currency = rowCurrency.toUpperCase()

    const rowDiscountPercent = cell(row, columnMap, 'discountPercent')
    const rowDiscountAmount = cell(row, columnMap, 'discountAmount')
    const rowTaxRate = cell(row, columnMap, 'taxRate')
    const rowDelivery = cell(row, columnMap, 'deliveryCost')
    const rowLeadTime = cell(row, columnMap, 'leadTime')
    const rowPayment = cell(row, columnMap, 'paymentTerms')
    const rowWarranty = cell(row, columnMap, 'warranty')
    const rowValidity = cell(row, columnMap, 'validity')
    const rowSpecs = cell(row, columnMap, 'specifications')

    if (discountType === 'none' && rowDiscountPercent) {
      discountType = 'percent'
      discountValue = rowDiscountPercent
    } else if (discountType === 'none' && rowDiscountAmount) {
      discountType = 'fixed'
      discountValue = rowDiscountAmount
    }
    if (!taxRatePercent && rowTaxRate) taxRatePercent = rowTaxRate
    if (!deliveryCost && rowDelivery) deliveryCost = rowDelivery
    if (!deliveryTimeDays && rowLeadTime) {
      deliveryTimeDays = parseInteger(rowLeadTime)
    }
    if (!paymentTerms && rowPayment) paymentTerms = rowPayment
    if (!warrantyText && rowWarranty) {
      warrantyText = rowWarranty
      warrantyMonths = parseMonths(rowWarranty)
    }
    if (!validityDate && rowValidity) validityDate = rowValidity
    if (rowSpecs) specifications.push(rowSpecs)

    if (isSummaryRow) {
      const total = cleanMoney(rowTotalText)
      if (total) quotedTotal = total
      continue
    }

    const quantity = parseInteger(quantityText)
    const unitPrice = cleanMoney(unitPriceText)
    if (!description && !quantity && !unitPrice) continue

    if (description || quantity || unitPrice) {
      lines.push({
        description: description || `Line ${lines.length + 1}`,
        quantity: quantity === null ? null : String(quantity),
        unit: cell(row, columnMap, 'unit') || 'units',
        unitPrice: unitPrice,
        specifications: rowSpecs || null,
      })
      if (quantity === null) missingFields.add('quantity')
      if (!unitPrice) missingFields.add('unit price')
    }

    if (!quotedTotal) {
      const total = cleanMoney(rowTotalText)
      if (total && lines.length === 1) quotedTotal = total
    }
  }

  if (lines.length === 0) {
    missingFields.add('line items')
    uncertainties.push(
      'No line items with quantity and unit price were detected. Add them manually.',
    )
  }
  if (!currency) missingFields.add('currency')
  if (!deliveryCost) missingFields.add('delivery cost')
  if (deliveryTimeDays === null) missingFields.add('delivery time')
  if (!paymentTerms) missingFields.add('payment terms')
  if (!warrantyText) missingFields.add('warranty')

  return {
    extraction: {
      supplierName,
      currency,
      lines,
      discountType,
      discountValue,
      deliveryCost,
      taxRatePercent,
      taxInclusive: null,
      taxAppliesToDelivery: null,
      quotedTotal,
      deliveryTimeDays,
      paymentTerms,
      warrantyText,
      warrantyMonths,
      validityDate,
      specifications: [...new Set(specifications)].slice(0, 100),
      missingFields: [...missingFields],
      uncertainties,
    },
    rowCount: records.length,
  }
}

export async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: true,
  })
  const document = await loadingTask.promise
  const pages: string[] = []

  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber)
      const content = await page.getTextContent()
      const pageText = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
      pages.push(`[[page ${pageNumber}]] ${pageText}`)
    }
  } finally {
    await document.destroy()
  }

  return pages.join('\n\n').trim()
}

export async function extractDocumentText(
  bytes: Uint8Array,
  contentType: SupportedContentType,
): Promise<{ text: string; kind: 'csv' | 'pdf' | 'text' }> {
  if (contentType === 'application/pdf') {
    return { text: await extractPdfText(bytes), kind: 'pdf' }
  }

  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  return { text, kind: contentType === 'text/plain' ? 'text' : 'csv' }
}
