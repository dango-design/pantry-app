import { describe, expect, it } from 'vitest'
import { looksLikeEmail, plainAuthError } from './authErrors'

describe('plainAuthError', () => {
  it('gives a fallback when there is no message', () => {
    expect(plainAuthError(null)).toBe('Something went wrong. Try again.')
    expect(plainAuthError(undefined)).toBe('Something went wrong. Try again.')
    expect(plainAuthError({ message: '   ' })).toBe('Something went wrong. Try again.')
  })

  it.each([
    ['Invalid login credentials', "That email and password don't match an account. Check them and try again."],
    ['Email not confirmed', 'Confirm your email first. Open the link we sent when you signed up, then sign in.'],
    ['Network request failed', "Couldn't reach the server. Check your connection and try again."],
    ['TypeError: Failed to fetch', "Couldn't reach the server. Check your connection and try again."],
    ['fetch failed', "Couldn't reach the server. Check your connection and try again."],
    ['Email rate limit exceeded', 'Too many tries in a short time. Wait a minute, then try again.'],
    ['Too many requests', 'Too many tries in a short time. Wait a minute, then try again.'],
    ['For security purposes, you can only request this after 60 seconds.', 'Too many tries in a short time. Wait a minute, then try again.'],
    ['Password should be at least 6 characters.', 'Choose a longer password: at least 6 characters.'],
    ['weak password', 'Choose a longer password: at least 6 characters.'],
    ['Unable to validate email address: invalid format', "That email address doesn't look right."],
    ['Sign-in needs Supabase settings', 'Sign-in is not set up in this copy of the app. Use the demo instead.'],
  ])('turns "%s" into plain words', (message, expected) => {
    expect(plainAuthError(new Error(message))).toBe(expected)
  })

  it('passes other messages through, trimmed', () => {
    expect(plainAuthError({ message: '  An account with this email already exists.  ' })).toBe(
      'An account with this email already exists.'
    )
  })
})

describe('looksLikeEmail', () => {
  it('accepts ordinary addresses, ignoring spaces around them', () => {
    expect(looksLikeEmail('sam@example.com')).toBe(true)
    expect(looksLikeEmail('  sam.lee+pantry@mail.example.co.uk ')).toBe(true)
  })

  it.each(['', 'sam', 'sam@', 'sam@example', '@example.com', 'sam lee@example.com', 'sam@exa mple.com'])(
    'rejects "%s"',
    (value) => {
      expect(looksLikeEmail(value)).toBe(false)
    }
  )
})
