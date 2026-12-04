import { z } from 'zod'
import { getAdminDb } from '@/lib/server/firebase-admin'
import { requireOrgAccess, writeRoles } from '@/server/auth'
import {
  handleApi,
  notFound,
  parseWithSchema,
  readJsonBody,
} from '@/server/http'
import { writeAuditLog } from '@/server/audit'
import { supplierInputSchema } from '@/lib/procurement/schemas'

export const dynamic = 'force-dynamic'

const createSchema = supplierInputSchema.extend({
  orgId: z.string().min(1).max(160),
})

export async function POST(request: Request): Promise<Response> {
  return handleApi(async () => {
    const body = parseWithSchema(createSchema, await readJsonBody(request))
    const access = await requireOrgAccess(request, body.orgId, writeRoles)
    if (!access.organization) throw notFound('Organization not found.')

    const db = getAdminDb()
    const now = new Date().toISOString()
    const ref = db.collection(`organizations/${body.orgId}/suppliers`).doc()

    const record = {
      orgId: body.orgId,
      name: body.name,
      contactName: body.contactName,
      email: body.email,
      phone: body.phone,
      country: body.country,
      website: body.website,
      notes: body.notes,
      performanceScore: body.performanceScore,
      createdBy: access.requester.uid,
      createdAt: now,
      updatedAt: now,
    }

    await ref.set(record)

    await writeAuditLog({
      orgId: body.orgId,
      actorUid: access.requester.uid,
      action: 'supplier.created',
      entityType: 'supplier',
      entityId: ref.id,
      summary: `Added supplier "${body.name}".`,
    })

    return Response.json(
      { supplier: { id: ref.id, ...record } },
      { status: 201 },
    )
  })
}
