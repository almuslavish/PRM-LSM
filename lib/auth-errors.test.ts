import { describe, expect, it } from 'vitest'
import { getAuthErrorMessage } from './auth-errors'

describe('getAuthErrorMessage', () => {
  it('maps known Firebase error codes to friendly messages', () => {
    expect(getAuthErrorMessage({ code: 'auth/invalid-credential' })).toBe(
      'That email and password combination is not correct.',
    )
    expect(getAuthErrorMessage({ code: 'auth/weak-password' })).toBe(
      'Use a password with at least 6 characters.',
    )
  })

  it('falls back for unknown or malformed errors', () => {
    const fallback = 'Something went wrong. Please try again.'
    expect(getAuthErrorMessage({ code: 'auth/unknown' })).toBe(fallback)
    expect(getAuthErrorMessage(new Error('boom'))).toBe(fallback)
    expect(getAuthErrorMessage(null)).toBe(fallback)
    expect(getAuthErrorMessage('nope')).toBe(fallback)
  })
})
