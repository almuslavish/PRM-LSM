import { z } from 'zod'
import { getAdminDb } from '@/lib/server/firebase-admin'
import { getAdminAuth } from '@/lib/server/firebase-admin'
import {
  listUserOrganizations,
  membershipIndexDocId,
  requireRequester,
} from '@/server/auth'
import {
  handleApi,
  parseWithSchema,
  readJsonBody,
} from '@/server/http'
import { writeAuditLog } from '@/server/audit'
import { forbidden } from '@/server/http'

export const dynamic = 'force-dynamic'

const createOrgSchema = z.object({
  name: z.string().trim().min(2).max(120),
})

export async function GET(request: Request): Promise<Response> {
  return handleApi(async () => {
    const requester = await requireRequester(request)
    const organizations = await listUserOrganizations(requester.uid)
    return Response.json({ organizations })
  })
}

export async function POST(request: Request): Promise<Response> {
  return handleApi(async () => {
    const requester = await requireRequester(request)
    const body = parseWithSchema(createOrgSchema, await readJsonBody(request))

    const auth = getAdminAuth()
    const userRecord = await auth.getUser(requester.uid)
    const db = getAdminDb()
    const now = new Date().toISOString()

    const orgRef = db.collection('organizations').doc()
    const memberRef = orgRef.collection('members').doc(requester.uid)
    const membershipIndexRef = db
      .collection('memberships')
      .doc(membershipIndexDocId(orgRef.id, requester.uid))

    if (userRecord.disabled) {
      throw forbidden('This account is disabled.')
    }

    const orgData = {
      name: body.name,
      createdBy: requester.uid,
      createdAt: now,
      updatedAt: now,
      plan: 'free',
      aiMonthlyLimit: 50,
    }

    const memberData = {
      uid: requester.uid,
      orgId: orgRef.id,
      email: requester.token.email ?? userRecord.email ?? '',
      displayName:
        userRecord.displayName ?? requester.token.name ?? '',
      role: 'admin',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    }

    await db.runTransaction(async (transaction) => {
      transaction.set(orgRef, orgData)
      transaction.set(memberRef, memberData)
      transaction.set(membershipIndexRef, {
        uid: requester.uid,
        orgId: orgRef.id,
        createdAt: now,
        updatedAt: now,
      })
    })

    await writeAuditLog({
      orgId: orgRef.id,
      actorUid: requester.uid,
      action: 'organization.created',
      entityType: 'organization',
      entityId: orgRef.id,
      summary: `Created organization ${body.name}.`,
    })

    return Response.json(
      {
        organization: { id: orgRef.id, ...orgData },
        membership: memberData,
      },
      { status: 201 },
    )
  })
}
