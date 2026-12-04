import { z } from 'zod'

export const membershipRoles = [
  'admin',
  'manager',
  'officer',
  'finance',
  'auditor',
] as const

export type MembershipRole = (typeof membershipRoles)[number]

export const writeRoles: MembershipRole[] = ['admin', 'manager', 'officer']
export const analysisRoles: MembershipRole[] = [
  'admin',
  'manager',
  'officer',
  'finance',
]
export const adminRoles: MembershipRole[] = ['admin']

export const membershipRoleSchema = z.enum(membershipRoles)

export const memberStatuses = ['active', 'invited', 'disabled'] as const
export type MemberStatus = (typeof memberStatuses)[number]
export const memberStatusSchema = z.enum(memberStatuses)

export const requestStatuses = ['draft', 'open', 'closed', 'cancelled'] as const
export type RequestStatus = (typeof requestStatuses)[number]
export const requestStatusSchema = z.enum(requestStatuses)

export const quotationStatuses = ['extracted', 'reviewed', 'rejected'] as const
export type QuotationStatus = (typeof quotationStatuses)[number]
export const quotationStatusSchema = z.enum(quotationStatuses)

export const reviewStatuses = [
  'pending',
  'approved',
  'rejected',
  'changes_requested',
] as const
export type ReviewStatus = (typeof reviewStatuses)[number]
export const reviewStatusSchema = z.enum(reviewStatuses)

export const idSchema = z
  .string()
  .min(1)
  .max(160)
  .regex(/^[A-Za-z0-9_\-:.]+$/, 'Invalid identifier.')

export const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, 'Use a three-letter ISO currency code.')

export const moneySchema = z.object({
  amountMicros: z.number().int().safe().nonnegative(),
  currency: currencySchema,
})

export type Money = z.infer<typeof moneySchema>

export const isoDateSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date.')

export const organizationSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(2).max(120),
  createdBy: idSchema,
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
  plan: z.enum(['free', 'sourcing', 'enterprise']).default('free'),
  aiMonthlyLimit: z.number().int().min(0).max(100_000).default(100),
})

export type Organization = z.infer<typeof organizationSchema>

export const membershipSchema = z.object({
  uid: idSchema,
  orgId: idSchema,
  email: z.string().email().max(320),
  displayName: z.string().trim().max(160).default(''),
  role: membershipRoleSchema,
  status: memberStatusSchema,
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
})

export type Membership = z.infer<typeof membershipSchema>

export const requestItemSchema = z.object({
  description: z.string().trim().min(1).max(2000),
  quantity: z.number().int().positive().max(1_000_000_000),
  unit: z.string().trim().max(40).default('units'),
  specifications: z.string().trim().max(4000).default(''),
})

export type RequestItem = z.infer<typeof requestItemSchema>

export const procurementRequestInputSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(8000),
  items: z.array(requestItemSchema).min(1).max(100),
  budget: moneySchema.nullable().default(null),
  requiredDeliveryDate: isoDateSchema.nullable().default(null),
  evaluationCriteria: z.string().trim().max(8000).default(''),
})

export type ProcurementRequestInput = z.infer<
  typeof procurementRequestInputSchema
>

export const procurementRequestSchema = procurementRequestInputSchema.extend({
  id: idSchema,
  orgId: idSchema,
  status: requestStatusSchema,
  createdBy: idSchema,
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
})

export type ProcurementRequest = z.infer<typeof procurementRequestSchema>

export const supplierInputSchema = z.object({
  name: z.string().trim().min(2).max(200),
  contactName: z.string().trim().max(160).default(''),
  email: z.string().email().max(320).or(z.literal('')).default(''),
  phone: z.string().trim().max(60).default(''),
  country: z.string().trim().max(120).default(''),
  website: z.string().trim().max(300).default(''),
  notes: z.string().trim().max(4000).default(''),
  performanceScore: z.number().min(0).max(100).nullable().default(null),
})

export type SupplierInput = z.infer<typeof supplierInputSchema>

export const supplierSchema = supplierInputSchema.extend({
  id: idSchema,
  orgId: idSchema,
  createdBy: idSchema,
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
})

export type Supplier = z.infer<typeof supplierSchema>

export const quoteLineSchema = z.object({
  description: z.string().trim().min(1).max(4000),
  quantity: z.number().int().positive().max(1_000_000_000),
  unit: z.string().trim().max(40).default('units'),
  unitPriceMicros: z.number().int().safe().nonnegative(),
  specifications: z.string().trim().max(4000).default(''),
})

export type QuoteLine = z.infer<typeof quoteLineSchema>

export const quoteDiscountSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('none') }),
  z.object({
    type: z.literal('percent'),
    percentBps: z.number().int().min(0).max(10_000),
  }),
  z.object({
    type: z.literal('fixed'),
    amountMicros: z.number().int().safe().nonnegative(),
  }),
])

export type QuoteDiscount = z.infer<typeof quoteDiscountSchema>

export const quoteTaxSchema = z.object({
  rateBps: z.number().int().min(0).max(10_000),
  inclusive: z.boolean(),
  appliesToDelivery: z.boolean(),
})

export type QuoteTax = z.infer<typeof quoteTaxSchema>

export const quoteCalculationResultSchema = z.object({
  currency: currencySchema,
  lineTotalsMicros: z.array(z.number().int().safe().nonnegative()),
  subtotalMicros: z.number().int().safe().nonnegative(),
  discountMicros: z.number().int().safe().nonnegative(),
  netSubtotalMicros: z.number().int().safe().nonnegative(),
  deliveryMicros: z.number().int().safe().nonnegative(),
  taxMicros: z.number().int().safe().nonnegative(),
  totalMicros: z.number().int().safe().nonnegative(),
  warnings: z.array(z.string()),
  reconciliation: z
    .object({
      quotedTotalMicros: z.number().int().safe().nonnegative(),
      calculatedTotalMicros: z.number().int().safe().nonnegative(),
      differenceMicros: z.number().int().safe(),
    })
    .nullable(),
})

export type QuoteCalculationResult = z.infer<
  typeof quoteCalculationResultSchema
>

export const quoteDataSchema = z.object({
  currency: currencySchema,
  lines: z.array(quoteLineSchema).min(1).max(200),
  discount: quoteDiscountSchema,
  deliveryMicros: z.number().int().safe().nonnegative(),
  tax: quoteTaxSchema.nullable(),
  quotedTotalMicros: z.number().int().safe().nonnegative().nullable(),
})

export type QuoteData = z.infer<typeof quoteDataSchema>

export const quoteSourceSchema = z.object({
  storagePath: z.string().min(1).max(1024),
  fileName: z.string().min(1).max(255),
  contentType: z.enum([
    'application/pdf',
    'text/csv',
    'application/csv',
    'text/plain',
  ]),
  sizeBytes: z.number().int().positive(),
  textCharCount: z.number().int().nonnegative(),
  uploadedBy: idSchema,
  uploadedAt: isoDateSchema,
})

export type QuoteSource = z.infer<typeof quoteSourceSchema>

export const aiExtractionSchema = z.object({
  supplierName: z.string().trim().max(200).nullable(),
  currency: z.string().trim().max(12).nullable(),
  lines: z
    .array(
      z.object({
        description: z.string().trim().max(4000),
        quantity: z.string().trim().max(60).nullable(),
        unit: z.string().trim().max(40).nullable(),
        unitPrice: z.string().trim().max(60).nullable(),
        specifications: z.string().trim().max(4000).nullable(),
      }),
    )
    .max(200),
  discountType: z.enum(['none', 'percent', 'fixed']),
  discountValue: z.string().trim().max(60).nullable(),
  deliveryCost: z.string().trim().max(60).nullable(),
  taxRatePercent: z.string().trim().max(60).nullable(),
  taxInclusive: z.boolean().nullable(),
  taxAppliesToDelivery: z.boolean().nullable(),
  quotedTotal: z.string().trim().max(60).nullable(),
  deliveryTimeDays: z.number().int().min(0).max(3650).nullable(),
  paymentTerms: z.string().trim().max(2000).nullable(),
  warrantyText: z.string().trim().max(2000).nullable(),
  warrantyMonths: z.number().int().min(0).max(600).nullable(),
  validityDate: z.string().trim().max(120).nullable(),
  specifications: z.array(z.string().trim().max(2000)).max(200),
  missingFields: z.array(z.string().trim().max(200)).max(100),
  uncertainties: z.array(z.string().trim().max(500)).max(100),
})

export type AiExtraction = z.infer<typeof aiExtractionSchema>

export const quotationSchema = z.object({
  id: idSchema,
  orgId: idSchema,
  requestId: idSchema,
  supplierId: idSchema,
  supplierName: z.string().trim().min(1).max(200),
  data: quoteDataSchema,
  totals: quoteCalculationResultSchema,
  source: quoteSourceSchema,
  extraction: aiExtractionSchema,
  originalExtraction: aiExtractionSchema,
  deliveryTimeDays: z.number().int().min(0).max(3650).nullable(),
  paymentTerms: z.string().max(2000).nullable(),
  warrantyText: z.string().max(2000).nullable(),
  warrantyMonths: z.number().int().min(0).max(600).nullable(),
  validityDate: z.string().max(120).nullable(),
  specifications: z.array(z.string().max(2000)),
  warnings: z.array(z.string()),
  status: quotationStatusSchema,
  revision: z.number().int().nonnegative(),
  createdBy: idSchema,
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
  correctedBy: idSchema.nullable(),
  correctedAt: isoDateSchema.nullable(),
})

export type Quotation = z.infer<typeof quotationSchema>

export const evaluationWeightsSchema = z.object({
  cost: z.number().int().min(0).max(100),
  compliance: z.number().int().min(0).max(100),
  delivery: z.number().int().min(0).max(100),
  warranty: z.number().int().min(0).max(100),
  payment: z.number().int().min(0).max(100),
  performance: z.number().int().min(0).max(100),
})

export type EvaluationWeights = z.infer<typeof evaluationWeightsSchema>

export const evaluationAssessmentSchema = z.object({
  complianceScore: z.number().min(0).max(100).nullable().default(null),
  paymentScore: z.number().min(0).max(100).nullable().default(null),
  performanceScore: z.number().min(0).max(100).nullable().default(null),
})

export type EvaluationAssessment = z.infer<
  typeof evaluationAssessmentSchema
>

export const evaluationCriteriaSchema = z.object({
  weights: evaluationWeightsSchema,
  assessments: z.record(idSchema, evaluationAssessmentSchema).default({}),
  notes: z.string().trim().max(4000).default(''),
})

export type EvaluationCriteria = z.infer<typeof evaluationCriteriaSchema>

export const defaultEvaluationCriteria: EvaluationCriteria = {
  weights: {
    cost: 40,
    compliance: 20,
    delivery: 15,
    warranty: 10,
    payment: 10,
    performance: 5,
  },
  assessments: {},
  notes: '',
}

export const comparedQuoteSchema = z.object({
  quotationId: idSchema,
  supplierId: idSchema,
  supplierName: z.string(),
  totalMicros: z.number().int().safe().nonnegative(),
  deliveryTimeDays: z.number().int().min(0).nullable(),
  warrantyMonths: z.number().int().min(0).nullable(),
  scores: z.object({
    cost: z.number().min(0).max(100).nullable(),
    compliance: z.number().min(0).max(100).nullable(),
    delivery: z.number().min(0).max(100).nullable(),
    warranty: z.number().min(0).max(100).nullable(),
    payment: z.number().min(0).max(100).nullable(),
    performance: z.number().min(0).max(100).nullable(),
  }),
  weightedScore: z.number().min(0).max(100).nullable(),
  missing: z.array(z.string()),
})

export type ComparedQuote = z.infer<typeof comparedQuoteSchema>

export const comparisonResultSchema = z.object({
  currency: currencySchema,
  quotes: z.array(comparedQuoteSchema),
  lowestTotalQuotationId: idSchema.nullable(),
  highestScoreQuotationId: idSchema.nullable(),
  warnings: z.array(z.string()),
  missing: z.array(z.string()),
})

export type ComparisonResult = z.infer<typeof comparisonResultSchema>

export const quotationAiAnalysisSchema = z.object({
  recommendedSupplierId: idSchema.nullable(),
  confidence: z.enum(['low', 'medium', 'high']),
  summary: z.string().trim().min(1).max(4000),
  reasons: z.array(z.string().max(2000)).max(30),
  costDifferences: z.array(z.string().max(2000)).max(30),
  strengths: z
    .array(
      z.object({
        supplierId: idSchema,
        points: z.array(z.string().max(1000)).max(20),
      }),
    )
    .max(20),
  weaknesses: z
    .array(
      z.object({
        supplierId: idSchema,
        points: z.array(z.string().max(1000)).max(20),
      }),
    )
    .max(20),
  risks: z.array(z.string().max(2000)).max(30),
  missingInformation: z.array(z.string().max(2000)).max(30),
  tradeOffs: z.array(z.string().max(2000)).max(30),
  supplierQuestions: z.array(z.string().max(2000)).max(30),
})

export type QuotationAiAnalysis = z.infer<
  typeof quotationAiAnalysisSchema
>

export const aiAnalysisMetaSchema = z.object({
  provider: z.string(),
  model: z.string(),
  analyzedAt: isoDateSchema,
  inputHash: z.string(),
  usage: z
    .object({
      inputTokens: z.number().int().nonnegative().nullable(),
      outputTokens: z.number().int().nonnegative().nullable(),
    })
    .nullable(),
})

export type AiAnalysisMeta = z.infer<typeof aiAnalysisMetaSchema>

export const humanReviewSchema = z.object({
  status: reviewStatusSchema,
  reviewedBy: idSchema.nullable(),
  reviewedAt: isoDateSchema.nullable(),
  note: z.string().max(4000).default(''),
})

export type HumanReview = z.infer<typeof humanReviewSchema>

export const comparisonSchema = z.object({
  id: idSchema,
  orgId: idSchema,
  requestId: idSchema,
  quotationIds: z.array(idSchema).min(1).max(20),
  criteria: evaluationCriteriaSchema,
  results: comparisonResultSchema,
  aiAnalysis: quotationAiAnalysisSchema.nullable(),
  aiMeta: aiAnalysisMetaSchema.nullable(),
  aiError: z.string().nullable(),
  humanReview: humanReviewSchema,
  createdAt: isoDateSchema,
  createdBy: idSchema,
  updatedAt: isoDateSchema,
})

export type Comparison = z.infer<typeof comparisonSchema>

export const tenderAnalysisSchema = z.object({
  title: z.string().trim().max(300).nullable(),
  summary: z.string().trim().min(1).max(8000),
  scope: z.array(z.string().max(4000)).max(100),
  eligibility: z.array(z.string().max(4000)).max(100),
  technicalSpecifications: z.array(z.string().max(4000)).max(200),
  submissionRequirements: z.array(z.string().max(4000)).max(100),
  deadlines: z
    .array(
      z.object({
        label: z.string().max(300),
        date: z.string().max(120).nullable(),
        source: z.string().max(300).nullable(),
      }),
    )
    .max(50),
  evaluationCriteria: z.array(z.string().max(4000)).max(100),
  supportingDocuments: z.array(z.string().max(4000)).max(100),
  contractTerms: z.array(z.string().max(4000)).max(100),
  complianceGaps: z.array(z.string().max(4000)).max(100),
  missingInformation: z.array(z.string().max(4000)).max(100),
  sourceReferences: z.array(z.string().max(1000)).max(200),
})

export type TenderAnalysis = z.infer<typeof tenderAnalysisSchema>

export const tenderRecordSchema = z.object({
  id: idSchema,
  orgId: idSchema,
  requestId: idSchema.nullable(),
  fileName: z.string(),
  storagePath: z.string(),
  contentType: z.string(),
  analysis: tenderAnalysisSchema,
  provider: z.string(),
  model: z.string(),
  createdBy: idSchema,
  createdAt: isoDateSchema,
})

export type TenderRecord = z.infer<typeof tenderRecordSchema>

export const assistantResponseSchema = z.object({
  answer: z.string().trim().min(1).max(12000),
  references: z.array(z.string().max(1000)).max(50),
  caveats: z.array(z.string().max(1000)).max(30),
  followUpQuestions: z.array(z.string().max(1000)).max(20),
})

export type AssistantResponse = z.infer<typeof assistantResponseSchema>

export const auditLogSchema = z.object({
  id: idSchema,
  orgId: idSchema,
  actorUid: idSchema,
  action: z.string().max(200),
  entityType: z.string().max(100),
  entityId: z.string().max(200).nullable(),
  summary: z.string().max(2000),
  createdAt: isoDateSchema,
})

export type AuditLog = z.infer<typeof auditLogSchema>

export const purchaseOrderStatuses = [
  'draft',
  'pending_approval',
  'approved',
  'sent',
  'received',
  'cancelled',
] as const

export type PurchaseOrderStatus = (typeof purchaseOrderStatuses)[number]

export const purchaseOrderSchema = z.object({
  id: idSchema,
  orgId: idSchema,
  requestId: idSchema.nullable(),
  supplierId: idSchema,
  items: z.array(
    z.object({
      description: z.string().max(4000),
      quantity: z.number().int().positive(),
      unitPriceMicros: z.number().int().safe().nonnegative(),
    }),
  ),
  currency: currencySchema,
  totalMicros: z.number().int().safe().nonnegative(),
  status: z.enum(purchaseOrderStatuses),
  createdBy: idSchema,
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
})

export type PurchaseOrder = z.infer<typeof purchaseOrderSchema>

export const inventoryItemSchema = z.object({
  id: idSchema,
  orgId: idSchema,
  name: z.string().max(300),
  sku: z.string().max(120),
  quantity: z.number().int().nonnegative(),
  reorderThreshold: z.number().int().nonnegative(),
  unitCostMicros: z.number().int().safe().nonnegative(),
  currency: currencySchema,
  updatedAt: isoDateSchema,
})

export type InventoryItem = z.infer<typeof inventoryItemSchema>

export const purchaseOrderInputSchema = z.object({
  requestId: idSchema.nullable().default(null),
  supplierId: idSchema,
  currency: currencySchema,
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(4000),
        quantity: z.number().int().positive(),
        unitPriceMicros: z.number().int().safe().nonnegative(),
      }),
    )
    .min(1),
})

export const inventoryMovementSchema = z.object({
  itemId: idSchema,
  quantityDelta: z.number().int(),
  reason: z.string().max(1000),
})

export function formatZodError(error: z.ZodError): string {
  return error.issues
    .slice(0, 6)
    .map((issue) => {
      const path = issue.path.join('.')
      return path ? `${path}: ${issue.message}` : issue.message
    })
    .join('; ')
}
