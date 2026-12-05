import { z } from 'zod'
import { getAdminDb } from '@/lib/server/firebase-admin'
import { requireOrgAccess, writeRoles } from '@/server/auth'
import {
  ApiError,
  badRequest,
  handleApi,
  notFound,
  parseWithSchema,
  readJsonBody,
} from '@/server/http'
import { downloadStagingDocument } from '@/server/storage'
import {
  extractDocumentText,
  parseCsvQuotation,
} from '@/lib/server/documents'
import {
  aiExtractionSchema,
  type AiExtraction,
} from '@/lib/procurement/schemas'
import { runAiJson } from '@/server/ai/run'
import {
  aiSafetyInstruction,
  buildQuotationExtractionPrompt,
} from '@/server/ai/prompts'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const bodySchema = z.object({
  orgId: z.string().min(1).max(160),
  requestId: z.string().min(1).max(160),
  stagingPath: z.string().min(1).max(1024),
  fileName: z.string().min(1).max(255),
  contentType: z.string().min(1).max(120),
})

export async function POST(request: Request): Promise<Response> {
  return handleApi(async () => {
    const body = parseWithSchema(bodySchema, await readJsonBody(request))
    const access = await requireOrgAccess(request, body.orgId, writeRoles)

    const requestSnapshot = await getAdminDb()
      .doc(`organizations/${body.orgId}/procurementRequests/${body.requestId}`)
      .get()
    if (!requestSnapshot.exists) {
      throw notFound('The procurement request was not found.')
    }

    const staged = await downloadStagingDocument({
      stagingPath: body.stagingPath,
      uid: access.requester.uid,
      fileName: body.fileName,
      contentTypeHint: body.contentType,
    })

    const suggestedCurrency =
      typeof requestSnapshot.get('budget')?.currency === 'string'
        ? (requestSnapshot.get('budget').currency as string)
        : null

    if (staged.contentType === 'text/csv' || staged.contentType === 'application/csv') {
      const text = new TextDecoder('utf-8', { fatal: false }).decode(
        staged.bytes,
      )
      let parsed: ReturnType<typeof parseCsvQuotation>
      try {
        parsed = parseCsvQuotation(text)
      } catch (error) {
        throw badRequest(
          error instanceof Error
            ? `Could not parse the CSV quotation: ${error.message}`
            : 'Could not parse the CSV quotation.',
        )
      }

      return Response.json({
        extraction: parsed.extraction,
        source: {
          stagingPath: staged.stagingPath,
          fileName: staged.fileName,
          contentType: staged.contentType,
          sizeBytes: staged.sizeBytes,
          textCharCount: text.length,
        },
        detected: 'csv',
        suggestedCurrency,
        provider: 'deterministic-csv-parser',
        model: null,
        warnings: parsed.extraction.uncertainties,
      })
    }

    const extracted = await extractDocumentText(staged.bytes, staged.contentType)
    if (extracted.text.length < 40) {
      throw new ApiError(
        422,
        'ocr_required',
        'This PDF does not contain enough extractable text. OCR is required for scanned documents, and no OCR provider is configured.',
      )
    }

    const result = await runAiJson({
      orgId: body.orgId,
      uid: access.requester.uid,
      action: 'quotation_extraction',
      monthlyLimit: access.organization.aiMonthlyLimit,
      system: aiSafetyInstruction,
      user: buildQuotationExtractionPrompt(extracted.text),
      schema: aiExtractionSchema,
      maxOutputTokens: 3000,
    })

    const extraction: AiExtraction = result.data

    return Response.json({
      extraction,
      source: {
        stagingPath: staged.stagingPath,
        fileName: staged.fileName,
        contentType: staged.contentType,
        sizeBytes: staged.sizeBytes,
        textCharCount: extracted.text.length,
      },
      detected: extracted.kind,
      suggestedCurrency,
      provider: result.provider,
      model: result.model,
      warnings: extraction.uncertainties,
    })
  })
}
