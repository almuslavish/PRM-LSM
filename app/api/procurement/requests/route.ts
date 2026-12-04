import { z } from 'zod'
import { getAdminDb } from '@/lib/server/firebase-admin'
import { requireOrgAccess, writeRoles } from '@/server/auth'
import {
  badRequest,
  handleApi,
  notFound,
  parseWithSchema,
  readJsonBody,
  forbidden,
} from '@/server/http'
import { writeAuditLog } from '@/server/audit'
import {
  procurementRequestInputSchema,
  requestStatusSchema,
} from '@/lib/procurement/schemas'

export const dynamic = 'force-dynamic'

const createSchema = procurementRequestInputSchema.extend({
  orgId: z.string().min(1).max(160),
})

const updateSchema = z.object({
  orgId: z.string().min(1).max(160),
  requestId: z.string().min(1).max(160),
  status: requestStatusSchema,
})

export async function POST(request: Request): Promise<Response> {
  return handleApi(async () => {
    const body = parseWithSchema(createSchema, await readJsonBody(request))
    const access = await requireOrgAccess(request, body.orgId, writeRoles)
    if (!access.organization) throw notFound('Organization not found.')

    const db = getAdminDb()
    const now = new Date().toISOString()
    const ref = db.collection(`organizations/${body.orgId}/procurementRequests`).doc()

    const record = {
      orgId: body.orgId,
      title: body.title,
      description: body.description,
      items: body.items,
      budget: body.budget,
      requiredDeliveryDate: body.requiredDeliveryDate,
      evaluationCriteria: body.evaluationCriteria,
      status: 'open',
      createdBy: access.requester.uid,
      createdAt: now,
      updatedAt: now,
    }

    await ref.set(record)

    await writeAuditLog({
      orgId: body.orgId,
      actorUid: access.requester.uid,
      action: 'procurement_request.created',
      entityType: 'procurementRequest',
      entityId: ref.id,
      summary: `Created procurement request "${body.title}".`,
    })

    return Response.json(
      { request: { id: ref.id, ...record } },
      { status: 201 },
    )
  })
}

export async function PATCH(request: Request): Promise<Response> {
  return handleApi(async () => {
    const body = parseWithSchema(updateSchema, await readJsonBody(request))
    const access = await requireOrgAccess(request, body.orgId, writeRoles)

    if (access.membership.role === 'officer' && body.status !== 'open') {
      throw forbidden(
        'Procurement officers can submit requests but cannot close or cancel them.',
      )
    }

    const db = getAdminDb()
    const ref = db.doc(
      `organizations/${body.orgId}/procurementRequests/${body.requestId}`,
    )
    const snapshot = await ref.get()
    if (!snapshot.exists) throw notFound('The procurement request was not found.')

    await ref.update({
      status: body.status,
      updatedAt: new Date().toISOString(),
    })

    await writeAuditLog({
      orgId: body.orgId,
      actorUid: access.requester.uid,
      action: 'procurement_request.status_changed',
      entityType: 'procurementRequest',
      entityId: body.requestId,
      summary: `Changed procurement request status to ${body.status}.`,
    })

    return Response.json({ ok: true })
  })
}
