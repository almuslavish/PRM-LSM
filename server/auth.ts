import type { DecodedIdToken } from 'firebase-admin/auth'
import { getAdminAuth, getAdminDb, getAdminApp } from '@/lib/server/firebase-admin'
import {
  adminRoles,
  analysisRoles,
  membershipRoleSchema,
  memberStatusSchema,
  writeRoles,
  type Membership,
  type MembershipRole,
  type Organization,
} from '@/lib/procurement/schemas'
import { forbidden, notFound, unauthorized } from './http'
import { getBearerToken } from './http'

export type Requester = {
  uid: string
  token: DecodedIdToken
}

export type OrgAccess = {
  requester: Requester
  membership: Membership
  organization: Organization
}

export async function requireRequester(request: Request): Promise<Requester> {
  const token = getBearerToken(request)
  if (!token) throw unauthorized('A Firebase ID token is required.')

  let decoded: DecodedIdToken
  try {
    decoded = await getAdminAuth().verifyIdToken(token, true)
  } catch {
    throw unauthorized('The authentication token is invalid or expired.')
  }

  return { uid: decoded.uid, token: decoded }
}

function isAdminSdkMissing(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.name === 'FirebaseAdminNotConfiguredError'
  )
}

export function readMembership(
  orgId: string,
  uid: string,
): Promise<Membership | null> {
  return (async () => {
    const snapshot = await getAdminDb()
      .doc(`organizations/${orgId}/members/${uid}`)
      .get()
    if (!snapshot.exists) return null
    const data = snapshot.data() as Record<string, unknown>
    const parsed = memberStatusSchema.safeParse(data.status)
    const role = membershipRoleSchema.safeParse(data.role)
    if (!parsed.success || !role.success) return null
    return {
      uid,
      orgId,
      email: typeof data.email === 'string' ? data.email : '',
      displayName:
        typeof data.displayName === 'string' ? data.displayName : '',
      role: role.data,
      status: parsed.data,
      createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
    }
  })()
}

export async function readOrganization(orgId: string): Promise<Organization | null> {
  const snapshot = await getAdminDb().doc(`organizations/${orgId}`).get()
  if (!snapshot.exists) return null
  const data = snapshot.data() as Record<string, unknown>
  return {
    id: orgId,
    name: typeof data.name === 'string' ? data.name : '',
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
    plan:
      data.plan === 'sourcing' || data.plan === 'enterprise'
        ? data.plan
        : 'free',
    aiMonthlyLimit:
      typeof data.aiMonthlyLimit === 'number' ? data.aiMonthlyLimit : 100,
  }
}

export async function requireOrgAccess(
  request: Request,
  orgId: string,
  allowedRoles?: MembershipRole[],
): Promise<OrgAccess> {
  const requester = await requireRequester(request)

  let membership: Membership | null
  try {
    membership = await readMembership(orgId, requester.uid)
  } catch (error) {
    if (isAdminSdkMissing(error)) throw error
    throw error
  }

  if (!membership) {
    throw forbidden('You are not a member of this organization.')
  }
  if (membership.status !== 'active') {
    throw forbidden('Your organization membership is not active.')
  }
  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    throw forbidden(
      'Your organization role does not permit this action.',
    )
  }

  const organization = await readOrganization(orgId)
  if (!organization) throw notFound('The organization was not found.')

  return { requester, membership, organization }
}

export async function listUserOrganizations(uid: string): Promise<
  Array<{ organization: Organization; membership: Membership }>
> {
  const snapshot = await getAdminDb()
    .collectionGroup('members')
    .where('uid', '==', uid)
    .limit(50)
    .get()

  const memberships = snapshot.docs
    .map((doc) => {
      const data = doc.data() as Record<string, unknown>
      const role = membershipRoleSchema.safeParse(data.role)
      const status = memberStatusSchema.safeParse(data.status)
      if (!role.success || !status.success) return null
      const orgId = doc.ref.parent.parent?.id
      if (!orgId) return null
      return {
        uid,
        orgId,
        email: typeof data.email === 'string' ? data.email : '',
        displayName:
          typeof data.displayName === 'string' ? data.displayName : '',
        role: role.data,
        status: status.data,
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
      } satisfies Membership
    })
    .filter((value): value is Membership => value !== null)
    .filter((membership) => membership.status === 'active')

  const organizations = await Promise.all(
    memberships.map(async (membership) => {
      const organization = await readOrganization(membership.orgId)
      return organization ? { organization, membership } : null
    }),
  )

  return organizations.filter(
    (
      value,
    ): value is { organization: Organization; membership: Membership } =>
      value !== null,
  )
}

export function canWriteProcurement(role: MembershipRole): boolean {
  return writeRoles.includes(role)
}

export function canRunAnalysis(role: MembershipRole): boolean {
  return analysisRoles.includes(role)
}

export function canManageOrg(role: MembershipRole): boolean {
  return adminRoles.includes(role)
}

export async function getAdminProjectId(): Promise<string> {
  return getAdminApp().options.projectId ?? ''
}

export { writeRoles } from '@/lib/procurement/schemas'
