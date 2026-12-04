import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb } from '@/lib/server/firebase-admin'
import { ApiError } from '../http'

export type AiUsageContext = {
  orgId: string
  uid: string
  action: string
  inputTokens: number | null
  outputTokens: number | null
  model: string
  provider: string
}

function monthlyKey(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(
    2,
    '0',
  )}`
}

export async function assertAiQuota(
  orgId: string,
  monthlyLimit: number,
): Promise<void> {
  if (monthlyLimit <= 0) {
    throw new ApiError(
      429,
      'ai_quota_exhausted',
      'AI usage is disabled for this organization plan. An organization administrator can raise the limit.',
    )
  }

  const db = getAdminDb()
  const usageRef = db.doc(`organizations/${orgId}/aiUsage/${monthlyKey()}`)
  const snapshot = await usageRef.get()
  const requests = snapshot.get('requests')
  if (typeof requests === 'number' && requests >= monthlyLimit) {
    throw new ApiError(
      429,
      'ai_quota_exhausted',
      'The organization AI request limit for this month has been reached.',
    )
  }
}

export async function recordAiUsage(context: AiUsageContext): Promise<void> {
  const db = getAdminDb()
  const usageRef = db.doc(
    `organizations/${context.orgId}/aiUsage/${monthlyKey()}`,
  )

  await usageRef.set(
    {
      month: monthlyKey(),
      requests: FieldValue.increment(1),
      inputTokens: FieldValue.increment(context.inputTokens ?? 0),
      outputTokens: FieldValue.increment(context.outputTokens ?? 0),
      lastAction: context.action,
      lastModel: context.model,
      lastProvider: context.provider,
      lastUsedBy: context.uid,
      lastUsedAt: new Date().toISOString(),
      byUser: {
        [context.uid]: FieldValue.increment(1),
      },
    },
    { merge: true },
  )
}

export function usageMonth(): string {
  return monthlyKey()
}
