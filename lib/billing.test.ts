import { describe, expect, it } from 'vitest'
import { isActiveSubscriptionStatus } from './billing'

describe('isActiveSubscriptionStatus', () => {
  it('treats active and trialing subscriptions as premium', () => {
    expect(isActiveSubscriptionStatus('active')).toBe(true)
    expect(isActiveSubscriptionStatus('trialing')).toBe(true)
  })

  it('treats other or malformed statuses as inactive', () => {
    expect(isActiveSubscriptionStatus('canceled')).toBe(false)
    expect(isActiveSubscriptionStatus('past_due')).toBe(false)
    expect(isActiveSubscriptionStatus('incomplete')).toBe(false)
    expect(isActiveSubscriptionStatus(undefined)).toBe(false)
    expect(isActiveSubscriptionStatus(null)).toBe(false)
    expect(isActiveSubscriptionStatus(42)).toBe(false)
  })
})
