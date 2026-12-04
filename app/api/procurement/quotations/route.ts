import { z } from 'zod'
import { getAdminDb } from '@/lib/server/firebase-admin'
import { requireOrgAccess, writeRoles } from '@/server/auth'
import {
  badRequest,
  handleApi,
  notFound,
  parseWithSchema,
  readJsonBody,
} from '@/server/http'
import {
  downloadStagingDocument,
  extensionFor,
  moveStagingDocument,
} from '@/server/storage'
import { calculateFromExtraction, QuoteDataError } from '@/lib/procurement/normalize'
import {
  aiExtractionSchema,
  type Quotation,
} from '@/lib/procurement/schemas'
import { writeAuditLog } from '@/server/audit'
import { getAdminStorage } from '@/lib/server/firebase-admin'

export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  orgId: z.string().min(1).max(160),
  requestId: z.string().min(1).max(160),
  supplierId: z.string().min(1).max(160),
  stagingPath: z.string().min(1).max(1024),
  fileName: z.string().min(1).max(255),
  contentType: z.string().min(1).max(120),
  extraction: aiExtractionSchema,
})

export async function POST(request: Request): Promise<Response> {
  return handleApi(async () => {
    const body = parseWithSchema(bodySchema, await readJsonBody(request))
    const access = await requireOrgAccess(request, body.orgId, writeRoles)
    const db = getAdminDb()

    const requestRef = db.doc(
      `organizations/${body.orgId}/procurementRequests/${body.requestId}`,
    )
    const supplierRef = db.doc(
      `organizations/${body.orgId}/suppliers/${body.supplierId}`,
    )

    const [requestSnapshot, supplierSnapshot] = await Promise.all([
      requestRef.get(),
      supplierRef.get(),
    ])

    if (!requestSnapshot.exists) {
      throw notFound('The procurement request was not found.')
    }
    if (!supplierSnapshot.exists) {
      throw notFound('The supplier was not found in this organization.')
    }

    const supplierName =
      typeof supplierSnapshot.get('name') === 'string'
        ? (supplierSnapshot.get('name') as string)
        : ''
    const budget = requestSnapshot.get('budget') as
      | { currency?: string }
      | null
      | undefined
    const fallbackCurrency =
      budget && typeof budget.currency === 'string'
        ? budget.currency
        : undefined

    const staged = await downloadStagingDocument({
      stagingPath: body.stagingPath,
      uid: access.requester.uid,
      fileName: body.fileName,
      contentTypeHint: body.contentType,
    })

    let calculated: ReturnType<typeof calculateFromExtraction>
    try {
      calculated = calculateFromExtraction(body.extraction, {
        fallbackCurrency,
        fallbackSupplierName: supplierName,
      })
    } catch (error) {
      if (error instanceof QuoteDataError) {
        throw badRequest(error.message, { missing: error.missing })
      }
      throw badRequest(
        error instanceof Error
          ? error.message
          : 'The quotation data could not be calculated.',
      )
    }

    const warnings = [...calculated.normalized.warnings]
    if (!body.extraction.currency && fallbackCurrency) {
      warnings.push(
        'The quotation currency was taken from the request budget. Confirm it matches the document.',
      )
    }
    if (
      body.extraction.supplierName &&
      supplierName &&
      body.extraction.supplierName.trim().toLowerCase() !==
        supplierName.toLowerCase()
    ) {
      warnings.push(
        `The document names "${body.extraction.supplierName}" but is linked to the supplier record "${supplierName}".`,
      )
    }

    const quotationRef = db.collection(
      `organizations/${body.orgId}/quotations`,
    ).doc()
    const extension = extensionFor(staged.contentType)
    const destinationPath = `organizations/${body.orgId}/quotations/${body.requestId}/${quotationRef.id}.${extension}`

    await moveStagingDocument({
      stagingPath: staged.stagingPath,
      destinationPath,
      contentType: staged.contentType,
      metadata: {
        orgId: body.orgId,
        requestId: body.requestId,
        quotationId: quotationRef.id,
        uploadedBy: access.requester.uid,
      },
    })

    const now = new Date().toISOString()
    const record: Omit<Quotation, 'id'> = {
      orgId: body.orgId,
      requestId: body.requestId,
      supplierId: body.supplierId,
      supplierName,
      data: calculated.normalized.data,
      totals: calculated.totals,
      source: {
        storagePath: destinationPath,
        fileName: staged.fileName,
        contentType: staged.contentType,
        sizeBytes: staged.sizeBytes,
        textCharCount: 0,
        uploadedBy: access.requester.uid,
        uploadedAt: now,
      },
      extraction: body.extraction,
      originalExtraction: body.extraction,
      deliveryTimeDays: calculated.normalized.deliveryTimeDays,
      paymentTerms: calculated.normalized.paymentTerms,
      warrantyText: calculated.normalized.warrantyText,
      warrantyMonths: calculated.normalized.warrantyMonths,
      validityDate: calculated.normalized.validityDate,
      specifications: calculated.normalized.specifications,
      warnings: [...new Set(warnings)],
      status: 'extracted',
      revision: 1,
      createdBy: access.requester.uid,
      createdAt: now,
      updatedAt: now,
      correctedBy: null,
      correctedAt: null,
    }

    try {
      await quotationRef.set(record)
    } catch (error) {
      await getAdminStorage()
        .bucket()
        .file(destinationPath)
        .delete()
        .catch(() => undefined)
      throw error
    }

    await writeAuditLog({
      orgId: body.orgId,
      actorUid: access.requester.uid,
      action: 'quotation.created',
      entityType: 'quotation',
      entityId: quotationRef.id,
      summary: `Saved quotation from ${supplierName} for request ${body.requestId}.`,
    })

    return Response.json(
      { quotation: { id: quotationRef.id, ...record } },
      { status: 201 },
    )
  })
}

const correctionSchema = z.object({
  orgId: z.string().min(1).max(160),
  quotationId: z.string().min(1).max(160),
  extraction: aiExtractionSchema,
})

export async function PATCH(request: Request): Promise<Response> {
  return handleApi(async () => {
    const body = parseWithSchema(correctionSchema, await readJsonBody(request))
    const access = await requireOrgAccess(request, body.orgId, writeRoles)
    const db = getAdminDb()
    const ref = db.doc(
      `organizations/${body.orgId}/quotations/${body.quotationId}`,
    )
    const snapshot = await ref.get()
    if (!snapshot.exists) throw notFound('The quotation was not found.')

    const existing = snapshot.data() as Omit<Quotation, 'id'>
    if (existing.orgId !== body.orgId) {
      throw notFound('The quotation was not found.')
    }

    let calculated: ReturnType<typeof calculateFromExtraction>
    try {
      calculated = calculateFromExtraction(body.extraction, {
        fallbackCurrency: existing.data.currency,
        fallbackSupplierName: existing.supplierName,
      })
    } catch (error) {
      if (error instanceof QuoteDataError) {
        throw badRequest(error.message, { missing: error.missing })
      }
      throw badRequest(
        error instanceof Error
          ? error.message
          : 'The corrected quotation data could not be calculated.',
      )
    }

    const now = new Date().toISOString()
    const warnings = [...new Set(calculated.normalized.warnings)]

    const updates = {
      data: calculated.normalized.data,
      totals: calculated.totals,
      extraction: body.extraction,
      deliveryTimeDays: calculated.normalized.deliveryTimeDays,
      paymentTerms: calculated.normalized.paymentTerms,
      warrantyText: calculated.normalized.warrantyText,
      warrantyMonths: calculated.normalized.warrantyMonths,
      validityDate: calculated.normalized.validityDate,
      specifications: calculated.normalized.specifications,
      warnings,
      status: 'reviewed' as const,
      revision: (existing.revision ?? 1) + 1,
      updatedAt: now,
      correctedBy: access.requester.uid,
      correctedAt: now,
    }

    await ref.update(updates)

    await writeAuditLog({
      orgId: body.orgId,
      actorUid: access.requester.uid,
      action: 'quotation.corrected',
      entityType: 'quotation',
      entityId: body.quotationId,
      summary: `Saved corrected quotation data (revision ${updates.revision}).`,
    })

    return Response.json({
      quotation: { ...existing, id: body.quotationId, ...updates },
    })
  })
}
