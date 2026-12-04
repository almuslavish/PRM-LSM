import { getAdminDb } from '@/lib/server/firebase-admin'

type AuditInput = {
  orgId: string
  actorUid: string
  action: string
  entityType: string
  entityId: string | null
  summary: string
}

export async function writeAuditLog(input: AuditInput): Promise<void> {
  const db = getAdminDb()
  await db.collection(`organizations/${input.orgId}/auditLogs`).add({
    orgId: input.orgId,
    actorUid: input.actorUid,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    summary: input.summary,
    createdAt: new Date().toISOString(),
  })
}
