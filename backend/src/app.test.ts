import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import bcrypt from 'bcryptjs'
import express, { type Express } from 'express'
import { after, test } from 'node:test'
import { z } from 'zod'
import app from './app.ts'
import { prisma } from './config/database.ts'
import { errorHandler } from './middleware/error-handler.ts'
import { createApiRateLimiter } from './middleware/rate-limit.ts'
import { validateRequest } from './middleware/validate-request.ts'
import { createSessionToken } from './auth/session-token.ts'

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

test(
  'registration, login, logout, and role-protected routes use secure account responses',
  { skip: !prisma && 'DATABASE_URL is not configured' },
  async () => {
    if (!prisma) {
      return
    }

    const email = `auth-test-${randomUUID()}@example.invalid`
    const targetEmail = `activation-test-${randomUUID()}@example.invalid`
    const password = 'secure-test-password-2026'
    const targetPassword = 'unused-test-password'
    let targetUserId: string | undefined

    try {
      const registrationResponse = await fetch(`${apiUrl}/auth/register`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ fullName: 'Authentication Test', email, password }),
      })
      const registrationBody = await registrationResponse.json()
      const sessionCookie = registrationResponse.headers
        .get('set-cookie')
        ?.split(';', 1)[0]

      assert.equal(registrationResponse.status, 201)
      assert.ok(sessionCookie?.startsWith('dvp_session='))
      assert.match(registrationResponse.headers.get('set-cookie') ?? '', /HttpOnly/i)
      assert.equal('passwordHash' in registrationBody.data.user, false)
      assert.equal('password' in registrationBody.data.user, false)
      assert.deepEqual(registrationBody.data.user.roles, ['OWNER'])

      const userId = registrationBody.data.user.id as string
      const currentUserResponse = await fetch(`${apiUrl}/auth/me`, {
        headers: { Cookie: sessionCookie ?? '' },
      })
      const currentUserBody = await currentUserResponse.json()
      assert.equal(currentUserResponse.status, 200)
      assert.equal(currentUserBody.data.user.id, userId)

      const profileResponse = await fetch(`${apiUrl}/auth/me`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          Cookie: sessionCookie ?? '',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          fullName: 'Updated Authentication Test',
          phone: '+12025550123',
        }),
      })
      const profileBody = await profileResponse.json()
      assert.equal(profileResponse.status, 200)
      assert.equal(profileBody.data.user.fullName, 'Updated Authentication Test')
      assert.equal(profileBody.data.user.phone, '+12025550123')
      assert.deepEqual(profileBody.data.user.roles, ['OWNER'])

      const forbiddenResponse = await fetch(
        `${apiUrl}/auth/users/${userId}/activation`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: sessionCookie ?? '',
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({ isActive: false }),
        },
      )
      assert.equal(forbiddenResponse.status, 403)

      const adminRole = await prisma.role.findUnique({
        where: { name: 'ADMIN' },
        select: { id: true },
      })
      assert.ok(adminRole, 'System roles must be seeded before testing activation.')
      await prisma.userRole.create({
        data: { userId, roleId: adminRole.id },
      })

      const targetUser = await prisma.user.create({
        data: {
          fullName: 'Activation Test User',
          email: targetEmail,
          passwordHash: await bcrypt.hash(targetPassword, 4),
        },
        select: { id: true, isActive: true },
      })
      targetUserId = targetUser.id

      const deactivateResponse = await fetch(
        `${apiUrl}/auth/users/${targetUser.id}/activation`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: sessionCookie ?? '',
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({ isActive: false }),
        },
      )
      assert.equal(deactivateResponse.status, 200)
      assert.deepEqual((await deactivateResponse.json()).data.user, {
        id: targetUser.id,
        isActive: false,
      })

      const inactiveLoginResponse = await fetch(`${apiUrl}/auth/login`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      })
      assert.equal(inactiveLoginResponse.status, 401)

      const activateResponse = await fetch(
        `${apiUrl}/auth/users/${targetUser.id}/activation`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: sessionCookie ?? '',
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({ isActive: true }),
        },
      )
      assert.equal(activateResponse.status, 200)
      assert.equal((await activateResponse.json()).data.user.isActive, true)

      const selfDeactivationResponse = await fetch(
        `${apiUrl}/auth/users/${userId}/activation`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: sessionCookie ?? '',
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({ isActive: false }),
        },
      )
      assert.equal(selfDeactivationResponse.status, 409)

      const auditEntries = await prisma.auditLog.findMany({
        where: { entityType: 'USER', entityId: targetUser.id },
        orderBy: { createdAt: 'asc' },
        select: { action: true, actorUserId: true },
      })
      assert.deepEqual(auditEntries, [
        { action: 'USER_DEACTIVATED', actorUserId: userId },
        { action: 'USER_ACTIVATED', actorUserId: userId },
      ])

      const duplicateResponse = await fetch(`${apiUrl}/auth/register`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ fullName: 'Authentication Test', email, password }),
      })
      assert.equal(duplicateResponse.status, 409)

      const invalidLoginResponse = await fetch(`${apiUrl}/auth/login`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ email, password: 'wrong-password-2026' }),
      })
      assert.equal(invalidLoginResponse.status, 401)

      const loginResponse = await fetch(`${apiUrl}/auth/login`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ email, password }),
      })
      assert.equal(loginResponse.status, 200)
      assert.match(loginResponse.headers.get('set-cookie') ?? '', /HttpOnly/i)

      const logoutResponse = await fetch(`${apiUrl}/auth/logout`, {
        method: 'POST',
        headers: {
          Cookie: sessionCookie ?? '',
          Origin: 'http://localhost:5173',
        },
      })
      assert.equal(logoutResponse.status, 200)
      assert.match(
        logoutResponse.headers.get('set-cookie') ?? '',
        /Expires=Thu, 01 Jan 1970/i,
      )

      const unauthenticatedResponse = await fetch(`${apiUrl}/auth/me`)
      assert.equal(unauthenticatedResponse.status, 401)
    } finally {
      if (targetUserId) {
        await prisma.auditLog.deleteMany({
          where: { entityType: 'USER', entityId: targetUserId },
        })
      }
      await prisma.user.deleteMany({
        where: { email: { in: [email, targetEmail] } },
      })
    }
  },
)

test(
  'contributor applications enforce review transitions, permissions, and audit history',
  { skip: !prisma && 'DATABASE_URL is not configured' },
  async () => {
    if (!prisma) {
      return
    }

    const suffix = randomUUID()
    const adminEmail = `contributor-admin-${suffix}@example.invalid`
    const applicantEmail = `contributor-applicant-${suffix}@example.invalid`
    const rejectedEmail = `contributor-rejected-${suffix}@example.invalid`
    const applicationIds: string[] = []
    let userIds: string[] = []

    try {
      const [adminRole, ownerRole] = await Promise.all([
        prisma.role.findUnique({ where: { name: 'ADMIN' }, select: { id: true } }),
        prisma.role.findUnique({ where: { name: 'OWNER' }, select: { id: true } }),
      ])
      assert.ok(adminRole, 'System roles must be seeded before testing contributor review.')
      assert.ok(ownerRole, 'System roles must be seeded before testing contributor review.')

      const [admin, applicant, rejectedApplicant] = await Promise.all([
        prisma.user.create({
          data: {
            fullName: 'Contributor Test Admin',
            email: adminEmail,
            passwordHash: await bcrypt.hash('test-password-unused', 4),
            userRoles: { create: { roleId: adminRole.id } },
          },
          select: { id: true },
        }),
        prisma.user.create({
          data: {
            fullName: 'Contributor Test Applicant',
            email: applicantEmail,
            passwordHash: await bcrypt.hash('test-password-unused', 4),
            userRoles: { create: { roleId: ownerRole.id } },
          },
          select: { id: true },
        }),
        prisma.user.create({
          data: {
            fullName: 'Rejected Contributor Applicant',
            email: rejectedEmail,
            passwordHash: await bcrypt.hash('test-password-unused', 4),
            userRoles: { create: { roleId: ownerRole.id } },
          },
          select: { id: true },
        }),
      ])
      userIds = [admin.id, applicant.id, rejectedApplicant.id]

      const [adminToken, applicantToken, rejectedToken] = await Promise.all([
        createSessionToken(admin.id),
        createSessionToken(applicant.id),
        createSessionToken(rejectedApplicant.id),
      ])
      const adminCookie = `dvp_session=${adminToken}`
      const applicantCookie = `dvp_session=${applicantToken}`
      const rejectedCookie = `dvp_session=${rejectedToken}`

      const forbiddenList = await fetch(`${apiUrl}/contributors/applications`, {
        headers: { Cookie: applicantCookie },
      })
      assert.equal(forbiddenList.status, 403)

      const applicationResponse = await fetch(`${apiUrl}/contributors/applications`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Cookie: applicantCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          organizationName: 'Northstar Service Center',
          contributorType: 'SERVICE_CENTER',
        }),
      })
      const applicationBody = await applicationResponse.json()
      assert.equal(applicationResponse.status, 201)
      assert.equal(applicationBody.data.application.applicationStatus, 'PENDING')
      assert.deepEqual(applicationBody.data.application.eventPermissions, [])
      const applicationId = applicationBody.data.application.id as string
      applicationIds.push(applicationId)

      const currentApplication = await fetch(`${apiUrl}/contributors/me`, {
        headers: { Cookie: applicantCookie },
      })
      assert.equal(
        (await currentApplication.json()).data.application.id,
        applicationId,
      )

      const duplicateApplication = await fetch(
        `${apiUrl}/contributors/applications`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            Cookie: applicantCookie,
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({
            organizationName: 'Northstar Service Center',
            contributorType: 'SERVICE_CENTER',
          }),
        },
      )
      assert.equal(duplicateApplication.status, 409)

      const adminApplicationResponse = await fetch(
        `${apiUrl}/contributors/applications`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            Cookie: adminCookie,
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({
            organizationName: 'Admin Applicant Organization',
            contributorType: 'OTHER',
          }),
        },
      )
      const adminApplication = (await adminApplicationResponse.json()).data.application
      applicationIds.push(adminApplication.id)

      const selfReview = await fetch(
        `${apiUrl}/contributors/applications/${adminApplication.id}`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: adminCookie,
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({
            status: 'REJECTED',
            reviewNote: 'Self-review should not be allowed.',
          }),
        },
      )
      assert.equal(selfReview.status, 409)
      assert.equal(
        (await prisma.contributorProfile.findUnique({
          where: { id: adminApplication.id },
          select: { applicationStatus: true },
        }))?.applicationStatus,
        'PENDING',
      )

      const adminList = await fetch(
        `${apiUrl}/contributors/applications?status=PENDING`,
        { headers: { Cookie: adminCookie } },
      )
      assert.equal(adminList.status, 200)
      assert.ok(
        (await adminList.json()).data.applications.some(
          (entry: { id: string }) => entry.id === applicationId,
        ),
      )

      const missingPermissions = await fetch(
        `${apiUrl}/contributors/applications/${applicationId}`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: adminCookie,
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({ status: 'APPROVED' }),
        },
      )
      assert.equal(missingPermissions.status, 400)

      const approve = await fetch(
        `${apiUrl}/contributors/applications/${applicationId}`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: adminCookie,
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({
            status: 'APPROVED',
            eventPermissions: ['MAINTENANCE', 'INSPECTION'],
            reviewNote: 'Credentials checked.',
          }),
        },
      )
      const approved = (await approve.json()).data.application
      assert.equal(approve.status, 200)
      assert.equal(approved.applicationStatus, 'APPROVED')
      assert.deepEqual(approved.eventPermissions, ['MAINTENANCE', 'INSPECTION'])
      assert.equal(approved.user.id, applicant.id)
      const approvalRecord = await prisma.contributorProfile.findUnique({
        where: { id: applicationId },
        select: { approvedById: true, approvedAt: true },
      })
      assert.equal(approvalRecord?.approvedById, admin.id)
      assert.ok(approvalRecord?.approvedAt instanceof Date)

      const applicantRoles = await prisma.userRole.findMany({
        where: { userId: applicant.id },
        select: { role: { select: { name: true } } },
      })
      assert.ok(applicantRoles.some(({ role }) => role.name === 'CONTRIBUTOR'))

      const suspend = await fetch(
        `${apiUrl}/contributors/applications/${applicationId}`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: adminCookie,
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({ status: 'SUSPENDED', reviewNote: 'Under review.' }),
        },
      )
      const suspendedApplication = (await suspend.json()).data.application
      assert.equal(suspendedApplication.applicationStatus, 'SUSPENDED')
      assert.deepEqual(
        suspendedApplication.eventPermissions,
        ['MAINTENANCE', 'INSPECTION'],
      )
      const suspendedRole = await prisma.userRole.findFirst({
        where: { userId: applicant.id, role: { name: 'CONTRIBUTOR' } },
      })
      assert.equal(suspendedRole, null)

      const reinstate = await fetch(
        `${apiUrl}/contributors/applications/${applicationId}`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: adminCookie,
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({ status: 'APPROVED' }),
        },
      )
      const reinstated = (await reinstate.json()).data.application
      assert.equal(reinstate.status, 200)
      assert.equal(reinstated.applicationStatus, 'APPROVED')
      assert.deepEqual(reinstated.eventPermissions, ['MAINTENANCE', 'INSPECTION'])
      assert.ok(
        await prisma.userRole.findFirst({
          where: { userId: applicant.id, role: { name: 'CONTRIBUTOR' } },
        }),
      )

      const rejectedResponse = await fetch(`${apiUrl}/contributors/applications`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Cookie: rejectedCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          organizationName: 'Retry Service Center',
          contributorType: 'SERVICE_CENTER',
        }),
      })
      const rejectedApplication = (await rejectedResponse.json()).data.application
      applicationIds.push(rejectedApplication.id)

      const reject = await fetch(
        `${apiUrl}/contributors/applications/${rejectedApplication.id}`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: adminCookie,
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({ status: 'REJECTED' }),
        },
      )
      assert.equal((await reject.json()).data.application.applicationStatus, 'REJECTED')

      const resubmit = await fetch(`${apiUrl}/contributors/applications`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Cookie: rejectedCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          organizationName: 'Retry Service Center Updated',
          contributorType: 'SERVICE_CENTER',
        }),
      })
      assert.equal(resubmit.status, 200)
      assert.equal(
        (await resubmit.json()).data.application.applicationStatus,
        'PENDING',
      )

      const auditActions = await prisma.auditLog.findMany({
        where: {
          entityType: 'CONTRIBUTOR_APPLICATION',
          entityId: applicationId,
        },
        orderBy: { createdAt: 'asc' },
        select: { action: true, actorUserId: true },
      })
      assert.deepEqual(
        auditActions.map(({ action }) => action),
        [
          'CONTRIBUTOR_APPLICATION_SUBMITTED',
          'CONTRIBUTOR_APPROVED',
          'CONTRIBUTOR_SUSPENDED',
          'CONTRIBUTOR_APPROVED',
        ],
      )
      assert.ok(auditActions.slice(1).every(({ actorUserId }) => actorUserId === admin.id))
    } finally {
      if (applicationIds.length > 0) {
        await prisma.auditLog.deleteMany({
          where: {
            entityType: 'CONTRIBUTOR_APPLICATION',
            entityId: { in: applicationIds },
          },
        })
      }
      if (userIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: userIds } } })
      }
    }
  },
)

test('request validation returns safe field details and stores parsed input', async () => {
  const validationApp = express()
  validationApp.use(express.json())
  validationApp.post(
    '/probe',
    validateRequest({
      body: z.object({ fullName: z.string().trim().min(2) }),
      query: z.object({ page: z.coerce.number().int().positive() }),
    }),
    (_request, response) => {
      response.json({ success: true, data: response.locals.validated })
    },
  )
  validationApp.use(errorHandler)

  await withServer(validationApp, async (url) => {
    const invalidResponse = await fetch(`${url}/probe?page=0`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ fullName: ' ' }),
    })
    const invalidBody = await invalidResponse.json()

    assert.equal(invalidResponse.status, 400)
    assert.equal(invalidBody.error.code, 'VALIDATION_ERROR')
    assert.deepEqual(
      invalidBody.error.details.map(({ path }: { path: string }) => path).sort(),
      ['body.fullName', 'query.page'],
    )
    assert.equal(JSON.stringify(invalidBody).includes('"fullName":" "'), false)

    const validResponse = await fetch(`${url}/probe?page=2`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ fullName: '  Ada Lovelace  ' }),
    })
    const validBody = await validResponse.json()

    assert.equal(validResponse.status, 200)
    assert.deepEqual(validBody.data, {
      body: { fullName: 'Ada Lovelace' },
      query: { page: 2 },
    })
  })
})

test('malformed JSON uses the standard client-error envelope', async () => {
  const jsonApp = express()
  jsonApp.use(express.json())
  jsonApp.post('/probe', (_request, response) => response.json({ success: true }))
  jsonApp.use(errorHandler)

  await withServer(jsonApp, async (url) => {
    const response = await fetch(`${url}/probe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{invalid',
    })
    const body = await response.json()

    assert.equal(response.status, 400)
    assert.deepEqual(body, {
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'The request body must contain valid JSON.',
      },
    })
  })
})

test('unexpected errors return a generic response without exposing internal details', async () => {
  const failingApp = express()
  failingApp.get('/probe', () => {
    throw new Error('private database connection detail')
  })
  failingApp.use(errorHandler)

  await withServer(failingApp, async (url) => {
    const response = await fetch(`${url}/probe`)
    const body = await response.json()

    assert.equal(response.status, 500)
    assert.equal(body.error.code, 'INTERNAL_SERVER_ERROR')
    assert.equal(
      JSON.stringify(body).includes('private database connection detail'),
      false,
    )
  })
})

test('API rate limiting returns the standard 429 response', async () => {
  const limitedApp = express()
  limitedApp.use('/api', createApiRateLimiter({ limit: 1, windowMs: 60_000 }))
  limitedApp.get('/api/probe', (_request, response) => {
    response.json({ success: true })
  })

  await withServer(limitedApp, async (url) => {
    assert.equal((await fetch(`${url}/api/probe`)).status, 200)

    const response = await fetch(`${url}/api/probe`)
    const body = await response.json()

    assert.equal(response.status, 429)
    assert.equal(body.success, false)
    assert.equal(body.error.code, 'RATE_LIMIT_EXCEEDED')
  })
})

async function withServer(
  testApp: Express,
  run: (url: string) => Promise<void>,
): Promise<void> {
  const testServer = testApp.listen(0, '127.0.0.1')
  await once(testServer, 'listening')

  const testAddress = testServer.address()
  if (!testAddress || typeof testAddress === 'string') {
    throw new Error('The test server did not bind to a TCP port.')
  }

  try {
    await run(`http://127.0.0.1:${testAddress.port}`)
  } finally {
    const closed = once(testServer, 'close')
    testServer.close()
    await closed
  }
}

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
