import { absoluteUrl } from './site'

const activeStatuses = ['active', 'trialing'] as const

export function isActiveSubscriptionStatus(status: unknown): boolean {
  return (
    typeof status === 'string' &&
    (activeStatuses as readonly string[]).includes(status)
  )
}

export function getStripePriceId(): string {
  return process.env.NEXT_PUBLIC_STRIPE_PRICE_ID?.trim() ?? ''
}

export function isBillingConfigured(): boolean {
  return Boolean(getStripePriceId())
}

export function getBillingReturnUrls() {
  return {
    success: absoluteUrl('/account?checkout=success'),
    cancel: absoluteUrl('/#pricing'),
    portalReturn: absoluteUrl('/account'),
  }
}
