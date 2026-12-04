import { z } from 'zod'
import { getAdminDb } from '@/lib/server/firebase-admin'
import { requireOrgAccess } from '@/server/auth'
import {
  handleApi,
  notFound,
  parseWithSchema,
} from '@/server/http'
import { downloadOrganizationDocument } from '@/server/storage'

export const dynamic = 'force-dynamic'

const querySchema = z.object({
  orgId: z.string().min(1).max(160),
  quotationId: z.string().min(1).max(160),
})

function safeFileName(value: string): string {
  return (
    value
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 180) || 'quotation'
  )
}

export async function GET(request: Request): Promise<Response> {
  return handleApi(async () => {
    const url = new URL(request.url)
    const query = parseWithSchema(querySchema, {
      orgId: url.searchParams.get('orgId') ?? '',
      quotationId: url.searchParams.get('quotationId') ?? '',
    })

    await requireOrgAccess(request, query.orgId)

    const snapshot = await getAdminDb()
      .doc(
        `organizations/${query.orgId}/quotations/${query.quotationId}`,
      )
      .get()
    if (!snapshot.exists) throw notFound('The quotation was not found.')

    const source = snapshot.get('source') as
      | { storagePath?: string; fileName?: string; contentType?: string }
      | undefined
    if (!source?.storagePath) {
      throw notFound('The quotation document is not available.')
    }

    const document = await downloadOrganizationDocument(source.storagePath)
    const body = new Blob([Uint8Array.from(document.bytes)], {
      type: document.contentType,
    })

    return new Response(body, {
      headers: {
        'content-type': document.contentType,
        'content-disposition': `inline; filename="${safeFileName(
          source.fileName ?? 'quotation',
        )}"`,
        'cache-control': 'private, no-store',
        'x-content-type-options': 'nosniff',
      },
    })
  })
}
