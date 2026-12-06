import { createHash } from 'node:crypto'
import { z } from 'zod'
import { getAdminDb } from '@/lib/server/firebase-admin'
import { requireOrgAccess } from '@/server/auth'
import {
  ApiError,
  badRequest,
  conflict,
  handleApi,
  notFound,
  parseWithSchema,
  readJsonBody,
} from '@/server/http'
import {
  analysisRoles,
  comparisonSchema,
  evaluationCriteriaSchema,
  quotationAiAnalysisSchema,
  reviewStatusSchema,
  type ProcurementRequest,
  type Quotation,
  type Supplier,
} from '@/lib/procurement/schemas'
import { computeComparison } from '@/lib/procurement/comparison'
import { formatMicros } from '@/lib/procurement/money'
import { runAiJson } from '@/server/ai/run'
import { aiConfigAvailable } from '@/server/ai/run'
import {
  aiSafetyInstruction,
  buildQuotationAnalysisPrompt,
} from '@/server/ai/prompts'
import { AiResponseError } from '@/server/ai/provider'
import { writeAuditLog } from '@/server/audit'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const createSchema = z.object({
  orgId: z.string().min(1).max(160),
  requestId: z.string().min(1).max(160),
  quotationIds: z
    .array(z.string().min(1).max(160))
    .min(1)
    .max(20)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      'Quotation IDs must be unique.',
    ),
  criteria: evaluationCriteriaSchema,
})

const reviewSchema = z.object({
  orgId: z.string().min(1).max(160),
  comparisonId: z.string().min(1).max(160),
  status: reviewStatusSchema,
  note: z.string().max(4000).default(''),
})

const approvalRoles = ['admin', 'manager', 'finance'] as const

export async function POST(request: Request): Promise<Response> {
  return handleApi(async () => {
    const body = parseWithSchema(createSchema, await readJsonBody(request))
    const access = await requireOrgAccess(request, body.orgId, analysisRoles)
    const db = getAdminDb()

    const requestRef = db.doc(
      `organizations/${body.orgId}/procurementRequests/${body.requestId}`,
    )
    const quotationRefs = body.quotationIds.map((id) =>
      db.doc(`organizations/${body.orgId}/quotations/${id}`),
    )

    const [requestSnapshot, quotationSnapshots] = await Promise.all([
      requestRef.get(),
      db.getAll(...quotationRefs),
    ])

    if (!requestSnapshot.exists) {
      throw notFound('The procurement request was not found.')
    }

    const requestRecord = {
      id: requestSnapshot.id,
      ...(requestSnapshot.data() as Omit<ProcurementRequest, 'id'>),
    }

    const quotations: Quotation[] = []
    for (const snapshot of quotationSnapshots) {
      if (!snapshot.exists) {
        throw notFound('One of the selected quotations no longer exists.')
      }
      const quotation = {
        id: snapshot.id,
        ...(snapshot.data() as Omit<Quotation, 'id'>),
      }
      if (quotation.orgId !== body.orgId) {
        throw notFound('One of the selected quotations was not found.')
      }
      if (quotation.requestId !== body.requestId) {
        throw badRequest(
          'All selected quotations must belong to the procurement request.',
        )
      }
      if (quotation.status === 'rejected') {
        throw conflict(
          `Quotation from ${quotation.supplierName} was marked rejected and cannot be included.`,
        )
      }
      quotations.push(quotation)
    }

    const supplierRefs = [...new Set(quotations.map((quote) => quote.supplierId))].map(
      (supplierId) =>
        db.doc(`organizations/${body.orgId}/suppliers/${supplierId}`),
    )
    const supplierSnapshots = await db.getAll(...supplierRefs)
    const suppliers: Supplier[] = supplierSnapshots
      .filter((snapshot) => snapshot.exists)
      .map((snapshot) => ({
        id: snapshot.id,
        ...(snapshot.data() as Omit<Supplier, 'id'>),
      }))

    let results
    try {
      results = computeComparison(quotations, body.criteria, suppliers)
    } catch (error) {
      throw badRequest(
        error instanceof Error
          ? error.message
          : 'The quotations could not be compared.',
      )
    }

    const inputHash = createHash('sha256')
      .update(
        JSON.stringify({
          request: {
            id: requestRecord.id,
            updatedAt: requestRecord.updatedAt,
          },
          quotations: quotations.map((quote) => ({
            id: quote.id,
            revision: quote.revision,
            updatedAt: quote.updatedAt,
            totalMicros: quote.totals.totalMicros,
            currency: quote.data.currency,
          })),
          criteria: body.criteria,
        }),
      )
      .digest('hex')

    // Use only the auto-indexed single-field equality query and sort in
    // memory, so no composite index is required.
    const existingSnapshot = await db
      .collection(`organizations/${body.orgId}/comparisons`)
      .where('requestId', '==', body.requestId)
      .limit(50)
      .get()

    const cached = existingSnapshot.docs
      .map((doc): Record<string, unknown> => {
        const data = doc.data() as Record<string, unknown>
        return { id: doc.id, ...data }
      })
      .sort((a, b) => {
        const aTime = typeof a.createdAt === 'string' ? a.createdAt : ''
        const bTime = typeof b.createdAt === 'string' ? b.createdAt : ''
        return aTime < bTime ? 1 : aTime > bTime ? -1 : 0
      })
      .find((item) => {
        const record = item as Record<string, unknown>
        return (
          record.inputHash === inputHash &&
          Boolean(record.aiAnalysis) &&
          !record.aiError
        )
      })

    if (cached) {
      return Response.json({
        comparison: cached,
        cached: true,
        aiConfigured: aiConfigAvailable(),
      })
    }

    const analysisInput = {
      request: {
        title: requestRecord.title,
        description: requestRecord.description,
        items: requestRecord.items,
        budget: requestRecord.budget
          ? {
              currency: requestRecord.budget.currency,
              amount: formatMicros(
                requestRecord.budget.amountMicros,
                requestRecord.budget.currency,
              ),
            }
          : null,
        requiredDeliveryDate: requestRecord.requiredDeliveryDate,
        evaluationCriteria: requestRecord.evaluationCriteria,
      },
      criteria: body.criteria,
      comparison: results,
      quotations: quotations.map((quote) => ({
        quotationId: quote.id,
        supplierId: quote.supplierId,
        supplierName: quote.supplierName,
        currency: quote.data.currency,
        total: formatMicros(quote.totals.totalMicros, quote.data.currency),
        deliveryTimeDays: quote.deliveryTimeDays,
        warrantyMonths: quote.warrantyMonths,
        paymentTerms: quote.paymentTerms,
        specifications: quote.specifications,
        warnings: quote.warnings,
        calculated: quote.totals,
      })),
      suppliers: suppliers.map((supplier) => ({
        id: supplier.id,
        name: supplier.name,
        country: supplier.country,
        performanceScore: supplier.performanceScore,
      })),
    }

    let aiAnalysis: z.infer<typeof quotationAiAnalysisSchema> | null = null
    let aiMeta: {
      provider: string
      model: string
      analyzedAt: string
      inputHash: string
      usage: { inputTokens: number | null; outputTokens: number | null } | null
    } | null = null
    let aiError: string | null = null

    if (!aiConfigAvailable()) {
      aiError =
        'AI is not configured on the server. The calculated comparison is available, but no recommendation was generated. Configure AI_API_KEY to enable analysis.'
    } else {
      try {
        const aiResult = await runAiJson({
          orgId: body.orgId,
          uid: access.requester.uid,
          action: 'quotation_analysis',
          monthlyLimit: access.organization.aiMonthlyLimit,
          system: aiSafetyInstruction,
          user: buildQuotationAnalysisPrompt(analysisInput),
          schema: quotationAiAnalysisSchema,
          maxOutputTokens: 3200,
        })

        const validSupplierIds = new Set(
          quotations.map((quote) => quote.supplierId),
        )
        if (
          aiResult.data.recommendedSupplierId &&
          !validSupplierIds.has(aiResult.data.recommendedSupplierId)
        ) {
          throw new AiResponseError(
            'The AI recommendation referenced a supplier that is not in the selected quotations.',
          )
        }

        aiAnalysis = {
          ...aiResult.data,
          strengths: aiResult.data.strengths.filter((item) =>
            validSupplierIds.has(item.supplierId),
          ),
          weaknesses: aiResult.data.weaknesses.filter((item) =>
            validSupplierIds.has(item.supplierId),
          ),
        }
        aiMeta = {
          provider: aiResult.provider,
          model: aiResult.model,
          analyzedAt: new Date().toISOString(),
          inputHash,
          usage: aiResult.usage,
        }
      } catch (error) {
        if (error instanceof AiResponseError) {
          aiError =
            'The AI response could not be validated. The calculated comparison was saved without an AI recommendation.'
        } else if (error instanceof ApiError) {
          aiError = error.message
        } else {
          aiError =
            'The AI analysis failed unexpectedly. The calculated comparison was saved without an AI recommendation.'
        }
      }
    }

    const now = new Date().toISOString()
    const ref = db.collection(`organizations/${body.orgId}/comparisons`).doc()
    const record = {
      orgId: body.orgId,
      requestId: body.requestId,
      quotationIds: body.quotationIds,
      criteria: body.criteria,
      results,
      aiAnalysis,
      aiMeta,
      aiError,
      humanReview: {
        status: 'pending',
        reviewedBy: null,
        reviewedAt: null,
        note: '',
      },
      inputHash,
      createdAt: now,
      createdBy: access.requester.uid,
      updatedAt: now,
    }

    await ref.set(record)

    await writeAuditLog({
      orgId: body.orgId,
      actorUid: access.requester.uid,
      action: 'comparison.created',
      entityType: 'comparison',
      entityId: ref.id,
      summary: `Created comparison for request ${body.requestId} with ${body.quotationIds.length} quotation(s).`,
    })

    const comparison = comparisonSchema.parse({ id: ref.id, ...record })

    return Response.json(
      {
        comparison,
        cached: false,
        aiConfigured: aiConfigAvailable(),
      },
      { status: 201 },
    )
  })
}

export async function PATCH(request: Request): Promise<Response> {
  return handleApi(async () => {
    const body = parseWithSchema(reviewSchema, await readJsonBody(request))
    const access = await requireOrgAccess(request, body.orgId, [
      ...approvalRoles,
    ])

    const db = getAdminDb()
    const ref = db.doc(
      `organizations/${body.orgId}/comparisons/${body.comparisonId}`,
    )
    const snapshot = await ref.get()
    if (!snapshot.exists) throw notFound('The comparison was not found.')

    const now = new Date().toISOString()
    const humanReview = {
      status: body.status,
      reviewedBy: access.requester.uid,
      reviewedAt: now,
      note: body.note,
    }

    await ref.update({
      humanReview,
      updatedAt: now,
    })

    await writeAuditLog({
      orgId: body.orgId,
      actorUid: access.requester.uid,
      action: 'comparison.reviewed',
      entityType: 'comparison',
      entityId: body.comparisonId,
      summary: `Marked comparison review status as ${body.status}.`,
    })

    return Response.json({ humanReview })
  })
}
