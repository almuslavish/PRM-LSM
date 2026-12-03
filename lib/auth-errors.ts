const authErrorMessages: Record<string, string> = {
  'auth/email-already-in-use':
    'An account with this email already exists. Try signing in instead.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/invalid-credential':
    'That email and password combination is not correct.',
  'auth/user-not-found': 'No account was found for that email address.',
  'auth/wrong-password': 'That password is not correct.',
  'auth/weak-password': 'Use a password with at least 6 characters.',
  'auth/missing-password': 'Enter your password.',
  'auth/too-many-requests':
    'Too many attempts. Please wait a moment and try again.',
  'auth/popup-closed-by-user': 'Sign-in was cancelled.',
  'auth/cancelled-popup-request': 'Sign-in was cancelled.',
  'auth/popup-blocked':
    'Your browser blocked the sign-in popup. Allow popups and try again.',
  'auth/account-exists-with-different-credential':
    'An account already exists with this email using a different sign-in method.',
  'auth/operation-not-allowed':
    'This sign-in method is not enabled for the project.',
  'auth/requires-recent-login':
    'Please sign in again to complete this action.',
  'auth/network-request-failed':
    'Network error. Check your connection and try again.',
}

export function getAuthErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code
    if (typeof code === 'string' && authErrorMessages[code]) {
      return authErrorMessages[code]
    }
  }

  return 'Something went wrong. Please try again.'
}
