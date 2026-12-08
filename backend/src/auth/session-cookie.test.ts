import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getSessionCookieOptions } from './session-cookie.ts'

test('production session cookies support credentialed cross-site requests securely', () => {
  assert.deepEqual(getSessionCookieOptions(true), {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/api',
  })
})

test('development session cookies remain compatible with local HTTP', () => {
  assert.deepEqual(getSessionCookieOptions(false), {
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
    path: '/api',
  })
})
