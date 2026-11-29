// Turns sign-in errors from Supabase into sentences people can act on.

export function plainAuthError(error: Error | { message?: string } | null | undefined): string {
  const raw = (error?.message ?? '').trim()
  const text = raw.toLowerCase()
  if (!raw) return 'Something went wrong. Try again.'
  if (text.includes('invalid login credentials')) return "That email and password don't match an account. Check them and try again."
  if (text.includes('email not confirmed')) return 'Confirm your email first. Open the link we sent when you signed up, then sign in.'
  if (text.includes('network request failed') || text.includes('failed to fetch') || text.includes('fetch failed')) {
    return "Couldn't reach the server. Check your connection and try again."
  }
  if (text.includes('rate limit') || text.includes('too many') || text.includes('security purposes')) {
    return 'Too many tries in a short time. Wait a minute, then try again.'
  }
  if (text.includes('password should be') || text.includes('weak password')) return 'Choose a longer password: at least 6 characters.'
  if (text.includes('unable to validate email') || text.includes('invalid email')) return "That email address doesn't look right."
  if (text.includes('sign-in needs supabase')) return 'Sign-in is not set up in this copy of the app. Use the demo instead.'
  // Messages the data layer already wrote in plain words (for example the existing-account message)
  return raw
}

/** A rough check that catches typos before asking the server. */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}
