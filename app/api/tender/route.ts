import { z } from 'zod'
import { getAdminDb, getAdminStorage } from '@/lib/server/firebase-admin'
import { requireOrgAccess, writeRoles } from '@/server/auth'
import {
  ApiError,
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
import {
  extractDocumentText,
} from '@/lib/server/documents'
import {
  tenderAnalysisSchema,
  tenderRecordSchema,
} from '@/lib/procurement/schemas'
import { runAiJson } from '@/server/ai/run'
import {
  aiSafetyInstruction,
  buildTenderAnalysisPrompt,
} from '@/server/ai/prompts'
import { writeAuditLog } from '@/server/audit'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const bodySchema = z.object({
  orgId: z.string().min(1).max(160),
  requestId: z.string().min(1).max(160).nullable().default(null),
  stagingPath: z.string().min(1).max(1024),
  fileName: z.string().min(1).max(255),
  contentType: z.string().min(1).max(120),
})

export async function POST(request: Request): Promise<Response> {
  return handleApi(async () => {
    const body = parseWithSchema(bodySchema, await readJsonBody(request))
    const access = await requireOrgAccess(request, body.orgId, writeRoles)
    const db = getAdminDb()

    if (body.requestId) {
      const requestSnapshot = await db
        .doc(
          `organizations/${body.orgId}/procurementRequests/${body.requestId}`,
        )
        .get()
      if (!requestSnapshot.exists) {
        throw notFound('The procurement request was not found.')
      }
    }

    const staged = await downloadStagingDocument({
      stagingPath: body.stagingPath,
      uid: access.requester.uid,
      fileName: body.fileName,
      contentTypeHint: body.contentType,
    })

    if (staged.contentType === 'text/csv' || staged.contentType === 'application/csv') {
      throw badRequest(
        'Tender analysis expects a PDF or plain text document, not a CSV.',
      )
    }

    const extracted = await extractDocumentText(staged.bytes, staged.contentType)
    if (extracted.text.length < 40) {
      throw new ApiError(
        422,
        'ocr_required',
        'This document does not contain enough extractable text. OCR is required, and no OCR provider is configured.',
      )
    }

    const result = await runAiJson({
      orgId: body.orgId,
      uid: access.requester.uid,
      action: 'tender_analysis',
      monthlyLimit: access.organization.aiMonthlyLimit,
      system: aiSafetyInstruction,
      user: buildTenderAnalysisPrompt({
        fileName: staged.fileName,
        text: extracted.text,
      }),
      schema: tenderAnalysisSchema,
      maxOutputTokens: 3600,
    })

    const tenderRef = db.collection(`organizations/${body.orgId}/tenders`).doc()
    const extension = extensionFor(staged.contentType)
    const destinationPath = `organizations/${body.orgId}/tenders/${tenderRef.id}.${extension}`

    await moveStagingDocument({
      stagingPath: staged.stagingPath,
      destinationPath,
      contentType: staged.contentType,
      metadata: {
        orgId: body.orgId,
        tenderId: tenderRef.id,
        uploadedBy: access.requester.uid,
      },
    })

    const record = {
      orgId: body.orgId,
      requestId: body.requestId,
      fileName: staged.fileName,
      storagePath: destinationPath,
      contentType: staged.contentType,
      analysis: result.data,
      provider: result.provider,
      model: result.model,
      createdBy: access.requester.uid,
      createdAt: new Date().toISOString(),
    }

    try {
      await tenderRef.set(record)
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
      action: 'tender.analyzed',
      entityType: 'tender',
      entityId: tenderRef.id,
      summary: `Analyzed tender document "${staged.fileName}".`,
    })

    return Response.json(
      {
        tender: tenderRecordSchema.parse({ id: tenderRef.id, ...record }),
      },
      { status: 201 },
    )
  })
}
