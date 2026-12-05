import { z } from 'zod'
import { getAdminDb } from '@/lib/server/firebase-admin'
import { requireOrgAccess } from '@/server/auth'
import {
  handleApi,
  notFound,
  parseWithSchema,
  readJsonBody,
} from '@/server/http'
import {
  assistantResponseSchema,
  type ProcurementRequest,
  type Quotation,
} from '@/lib/procurement/schemas'
import { runAiJson } from '@/server/ai/run'
import {
  aiSafetyInstruction,
  buildAssistantPrompt,
} from '@/server/ai/prompts'
import { formatMicros } from '@/lib/procurement/money'
import { writeAuditLog } from '@/server/audit'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const bodySchema = z.object({
  orgId: z.string().min(1).max(160),
  question: z.string().trim().min(3).max(2000),
  requestId: z.string().min(1).max(160).nullable().default(null),
})

export async function POST(request: Request): Promise<Response> {
  return handleApi(async () => {
    const body = parseWithSchema(bodySchema, await readJsonBody(request))
    const access = await requireOrgAccess(request, body.orgId)

    const context: Record<string, unknown> = {
      organization: {
        id: access.organization.id,
        name: access.organization.name,
      },
      user: {
        role: access.membership.role,
        displayName: access.membership.displayName,
      },
    }

    if (body.requestId) {
      const db = getAdminDb()
      const requestSnapshot = await db
        .doc(
          `organizations/${body.orgId}/procurementRequests/${body.requestId}`,
        )
        .get()
      if (!requestSnapshot.exists) {
        throw notFound('The procurement request was not found.')
      }

      const requestRecord = {
        id: requestSnapshot.id,
        ...(requestSnapshot.data() as Omit<ProcurementRequest, 'id'>),
      }

      const quotationsSnapshot = await db
        .collection(`organizations/${body.orgId}/quotations`)
        .where('requestId', '==', body.requestId)
        .limit(20)
        .get()

      const quotations = quotationsSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<Quotation, 'id'>),
      }))

      context.request = {
        ...requestRecord,
        budget: requestRecord.budget
          ? {
              currency: requestRecord.budget.currency,
              amount: formatMicros(
                requestRecord.budget.amountMicros,
                requestRecord.budget.currency,
              ),
            }
          : null,
      }
      context.quotations = quotations.map((quote) => ({
        id: quote.id,
        supplierName: quote.supplierName,
        status: quote.status,
        currency: quote.data.currency,
        calculatedTotal: formatMicros(
          quote.totals.totalMicros,
          quote.data.currency,
        ),
        deliveryTimeDays: quote.deliveryTimeDays,
        warrantyMonths: quote.warrantyMonths,
        paymentTerms: quote.paymentTerms,
        specifications: quote.specifications,
        warnings: quote.warnings,
      }))
      context.comparisons = []
    }

    const result = await runAiJson({
      orgId: body.orgId,
      uid: access.requester.uid,
      action: 'assistant',
      monthlyLimit: access.organization.aiMonthlyLimit,
      system: aiSafetyInstruction,
      user: buildAssistantPrompt({
        question: body.question,
        organizationName: access.organization.name,
        role: access.membership.role,
        context,
      }),
      schema: assistantResponseSchema,
      maxOutputTokens: 2200,
    })

    await writeAuditLog({
      orgId: body.orgId,
      actorUid: access.requester.uid,
      action: 'assistant.used',
      entityType: body.requestId ? 'procurementRequest' : 'assistant',
      entityId: body.requestId,
      summary: body.requestId
        ? `Used the procurement assistant for request ${body.requestId}.`
        : 'Used the procurement assistant.',
    })

    return Response.json({
      response: result.data,
      provider: result.provider,
      model: result.model,
    })
  })
}
