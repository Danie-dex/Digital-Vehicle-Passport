import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shouldInvalidateAuthentication } from '../src/auth/authentication-error.ts'

test('a protected endpoint 401 invalidates the session', () => {
  assert.equal(shouldInvalidateAuthentication(401, false), true)
})

test('a public endpoint 401 does not invalidate an authenticated session', () => {
  assert.equal(shouldInvalidateAuthentication(401, true), false)
})

test('non-401 responses do not invalidate the session', () => {
  assert.equal(shouldInvalidateAuthentication(404, false), false)
  assert.equal(shouldInvalidateAuthentication(403, false), false)
})
