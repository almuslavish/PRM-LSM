import { z } from 'zod'
import { getAdminAuth, getAdminDb } from '@/lib/server/firebase-admin'
import { requireOrgAccess } from '@/server/auth'
import { membershipIndexDocId } from '@/server/auth'
import {
  conflict,
  handleApi,
  notFound,
  parseWithSchema,
  readJsonBody,
} from '@/server/http'
import { writeAuditLog } from '@/server/audit'
import {
  membershipRoleSchema,
  memberStatusSchema,
  adminRoles,
} from '@/lib/procurement/schemas'

export const dynamic = 'force-dynamic'

const orgQuerySchema = z.object({
  orgId: z.string().min(1).max(160),
})

const addMemberSchema = z.object({
  orgId: z.string().min(1).max(160),
  email: z.string().email().max(320),
  role: membershipRoleSchema,
})

const updateMemberSchema = z.object({
  orgId: z.string().min(1).max(160),
  uid: z.string().min(1).max(160),
  role: membershipRoleSchema.optional(),
  status: memberStatusSchema.optional(),
})

export async function GET(request: Request): Promise<Response> {
  return handleApi(async () => {
    const url = new URL(request.url)
    const { orgId } = parseWithSchema(orgQuerySchema, {
      orgId: url.searchParams.get('orgId') ?? '',
    })
    await requireOrgAccess(request, orgId)

    const snapshot = await getAdminDb()
      .collection(`organizations/${orgId}/members`)
      .limit(200)
      .get()

    const members = snapshot.docs.map((doc) => {
      const data = doc.data() as Record<string, unknown>
      return {
        uid: doc.id,
        orgId,
        email: typeof data.email === 'string' ? data.email : '',
        displayName:
          typeof data.displayName === 'string' ? data.displayName : '',
        role: data.role,
        status: data.status,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      }
    })

    return Response.json({ members })
  })
}

export async function POST(request: Request): Promise<Response> {
  return handleApi(async () => {
    const body = parseWithSchema(addMemberSchema, await readJsonBody(request))
    const access = await requireOrgAccess(request, body.orgId, adminRoles)

    const auth = getAdminAuth()
    let userRecord
    try {
      userRecord = await auth.getUserByEmail(body.email.trim().toLowerCase())
    } catch {
      throw notFound(
        'No Firebase account exists for that email. The user must create an account before being added.',
      )
    }

    const db = getAdminDb()
    const memberRef = db.doc(
      `organizations/${body.orgId}/members/${userRecord.uid}`,
    )
    const existing = await memberRef.get()
    if (existing.exists && existing.get('status') === 'active') {
      throw conflict('That user is already an active member of this organization.')
    }

    const now = new Date().toISOString()
    const memberData = {
      uid: userRecord.uid,
      orgId: body.orgId,
      email: userRecord.email ?? body.email,
      displayName: userRecord.displayName ?? '',
      role: body.role,
      status: body.role === 'admin' ? 'active' : 'invited',
      createdAt: now,
      updatedAt: now,
    }

    await memberRef.set(memberData, { merge: true })

    await db
      .collection('memberships')
      .doc(membershipIndexDocId(body.orgId, userRecord.uid))
      .set(
        {
          uid: userRecord.uid,
          orgId: body.orgId,
          createdAt: now,
          updatedAt: now,
        },
        { merge: true },
      )

    await writeAuditLog({
      orgId: body.orgId,
      actorUid: access.requester.uid,
      action: 'member.added',
      entityType: 'membership',
      entityId: userRecord.uid,
      summary: `Added ${memberData.email} as ${body.role}.`,
    })

    return Response.json({ member: memberData }, { status: 201 })
  })
}

export async function PATCH(request: Request): Promise<Response> {
  return handleApi(async () => {
    const body = parseWithSchema(
      updateMemberSchema,
      await readJsonBody(request),
    )
    const access = await requireOrgAccess(request, body.orgId, adminRoles)

    if (!body.role && !body.status) {
      return Response.json(
        { error: 'Provide a role or status to update.' },
        { status: 400 },
      )
    }

    const db = getAdminDb()
    const memberRef = db.doc(
      `organizations/${body.orgId}/members/${body.uid}`,
    )
    const snapshot = await memberRef.get()
    if (!snapshot.exists) throw notFound('The member was not found.')

    const currentRole = snapshot.get('role')
    const currentStatus = snapshot.get('status')
    const nextRole = body.role ?? currentRole
    const nextStatus = body.status ?? currentStatus

    const removesAdmin =
      currentRole === 'admin' &&
      currentStatus === 'active' &&
      (nextRole !== 'admin' || nextStatus !== 'active')

    if (removesAdmin) {
      const adminSnapshot = await db
        .collection(`organizations/${body.orgId}/members`)
        .where('role', '==', 'admin')
        .limit(50)
        .get()
      const activeAdmins = adminSnapshot.docs.filter(
        (doc) => doc.get('status') === 'active',
      )
      if (activeAdmins.length <= 1) {
        throw conflict(
          'The organization must keep at least one active administrator.',
        )
      }
    }

    const updates = {
      ...(body.role ? { role: body.role } : {}),
      ...(body.status ? { status: body.status } : {}),
      updatedAt: new Date().toISOString(),
    }

    await memberRef.update(updates)

    await writeAuditLog({
      orgId: body.orgId,
      actorUid: access.requester.uid,
      action: 'member.updated',
      entityType: 'membership',
      entityId: body.uid,
      summary: `Updated member ${body.uid} (${Object.keys(updates)
        .filter((key) => key !== 'updatedAt')
        .join(', ')}).`,
    })

    return Response.json({ ok: true })
  })
}
