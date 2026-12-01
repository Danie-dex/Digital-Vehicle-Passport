import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, test } from 'node:test'
import app from './app.ts'

const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')

const address = server.address()
if (!address || typeof address === 'string') {
  throw new Error('The test server did not bind to a TCP port.')
}

const apiUrl = `http://127.0.0.1:${address.port}/api`

after(async () => {
  const closed = once(server, 'close')
  server.close()
  await closed
})

test('health endpoint reports API and database state without claiming an unconnected database is healthy', async () => {
  const response = await fetch(`${apiUrl}/health`, {
    headers: { Origin: 'http://localhost:5173' },
  })
  const body: unknown = await response.json()

  assert.ok(isHealthResponse(body))
  assert.equal(response.status, 200)
  assert.equal(
    response.headers.get('access-control-allow-origin'),
    'http://localhost:5173',
  )
  assert.equal(
    body.data.status === 'ok',
    body.data.database.status === 'connected' &&
      body.data.storage.status === 'connected',
  )
  assert.ok(Number.isFinite(Date.parse(body.data.timestamp)))
})

test('unknown API routes use the standard not-found error response', async () => {
  const response = await fetch(`${apiUrl}/not-a-route`)
  const body = await response.json()

  assert.equal(response.status, 404)
  assert.equal(body.success, false)
  assert.equal(body.error.code, 'NOT_FOUND')
})

function isHealthResponse(value: unknown): value is {
  success: true
  data: {
    status: 'ok' | 'degraded'
    database: {
      status: 'connected' | 'not_configured' | 'unavailable'
    }
    storage: {
      status: 'connected' | 'not_configured' | 'unavailable' | 'misconfigured'
    }
    timestamp: string
  }
} {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('success' in value) ||
    value.success !== true ||
    !('data' in value)
  ) {
    return false
  }

  const data = value.data
  if (
    typeof data !== 'object' ||
    data === null ||
    !('status' in data) ||
    !('database' in data) ||
    !('storage' in data) ||
    !('timestamp' in data)
  ) {
    return false
  }

  const database = data.database
  const storage = data.storage
  return (
    (data.status === 'ok' || data.status === 'degraded') &&
    typeof data.timestamp === 'string' &&
    typeof database === 'object' &&
    database !== null &&
    'status' in database &&
    (database.status === 'connected' ||
      database.status === 'not_configured' ||
      database.status === 'unavailable') &&
    typeof storage === 'object' &&
    storage !== null &&
    'status' in storage &&
    (storage.status === 'connected' ||
    storage.status === 'not_configured' ||
    storage.status === 'unavailable' ||
    storage.status === 'misconfigured')
  )
}
