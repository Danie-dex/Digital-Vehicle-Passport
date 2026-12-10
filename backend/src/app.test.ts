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
import { createSupabaseStorageService } from './services/supabase-storage.service.ts'
import { env } from './config/env.ts'

const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const eventTestStorage = createSupabaseStorageService()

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
  assert.equal(response.headers.get('access-control-allow-credentials'), 'true')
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

test('dashboard and administrator APIs require authentication and authorization', async () => {
  for (const path of [
    '/dashboard/statistics',
    '/admin/overview',
    '/admin/users',
    '/admin/audit',
  ]) {
    const response = await fetch(`${apiUrl}${path}`, {
      headers: { Origin: 'http://localhost:5173' },
    })
    const body = await response.json()
    assert.equal(response.status, 401)
    assert.equal(body.success, false)
    assert.equal(body.error.code, 'UNAUTHENTICATED')
  }
})

test('public passport verification remains accessible without a session', async () => {
  const response = await fetch(
    `${apiUrl}/verify/vin/NOT-A-REAL-VIN-000000`,
  )
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.success, false)
  assert.equal(body.error.code, 'VALIDATION_ERROR')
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

      const dashboardResponse = await fetch(`${apiUrl}/dashboard/statistics`, {
        headers: { Cookie: sessionCookie ?? '' },
      })
      const dashboardBody = await dashboardResponse.json()
      assert.equal(dashboardResponse.status, 200)
      assert.equal(dashboardBody.success, true)
      assert.equal(typeof dashboardBody.data.statistics.totalVehicles, 'number')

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
      assert.equal(loginResponse.status, 403)
      assert.equal(
        (await loginResponse.json()).error.code,
        'ADMIN_SIGN_IN_REQUIRED',
      )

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
      const unauthenticatedDashboardResponse = await fetch(
        `${apiUrl}/dashboard/statistics`,
      )
      assert.equal(unauthenticatedDashboardResponse.status, 401)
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
  'administrator login is restricted to separate administrator accounts',
  { skip: !prisma && 'DATABASE_URL is not configured' },
  async () => {
    if (!prisma) {
      return
    }

    const suffix = randomUUID()
    const ownerEmail = `admin-login-owner-${suffix}@example.invalid`
    const administratorEmail = `admin-login-admin-${suffix}@example.invalid`
    const password = 'secure-admin-test-password'
    let userIds: string[] = []

    try {
      const [ownerRole, administratorRole] = await Promise.all([
        prisma.role.findUnique({
          where: { name: 'OWNER' },
          select: { id: true },
        }),
        prisma.role.findUnique({
          where: { name: 'ADMIN' },
          select: { id: true },
        }),
      ])
      assert.ok(ownerRole)
      assert.ok(administratorRole)

      const [owner, administrator] = await Promise.all([
        prisma.user.create({
          data: {
            fullName: 'Admin Login Owner',
            email: ownerEmail,
            passwordHash: await bcrypt.hash(password, 4),
            userRoles: { create: { roleId: ownerRole.id } },
          },
          select: { id: true },
        }),
        prisma.user.create({
          data: {
            fullName: 'Dedicated Administrator',
            email: administratorEmail,
            passwordHash: await bcrypt.hash(password, 4),
            userRoles: { create: { roleId: administratorRole.id } },
          },
          select: { id: true },
        }),
      ])
      userIds = [owner.id, administrator.id]

      const ownerLogin = await fetch(`${apiUrl}/auth/admin/login`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ email: ownerEmail, password }),
      })
      assert.equal(ownerLogin.status, 403)
      assert.equal((await ownerLogin.json()).error.code, 'ADMIN_ACCESS_REQUIRED')
      assert.equal(ownerLogin.headers.get('set-cookie'), null)

      const invalidLogin = await fetch(`${apiUrl}/auth/admin/login`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ email: administratorEmail, password: 'incorrect-password' }),
      })
      assert.equal(invalidLogin.status, 401)

      const administratorLogin = await fetch(`${apiUrl}/auth/admin/login`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ email: administratorEmail, password }),
      })
      const administratorBody = await administratorLogin.json()
      const administratorCookie = administratorLogin.headers
        .get('set-cookie')
        ?.split(';', 1)[0]
      assert.equal(administratorLogin.status, 200)
      assert.deepEqual(administratorBody.data.user.roles, ['ADMIN'])
      assert.ok(administratorCookie?.startsWith('dvp_session='))

      const normalAdministratorLogin = await fetch(`${apiUrl}/auth/login`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ email: administratorEmail, password }),
      })
      assert.equal(normalAdministratorLogin.status, 403)
      assert.equal(
        (await normalAdministratorLogin.json()).error.code,
        'ADMIN_SIGN_IN_REQUIRED',
      )

      const ownerCookie = `dvp_session=${await createSessionToken(owner.id)}`
      const forbiddenAdminApi = await fetch(`${apiUrl}/admin/overview`, {
        headers: { Cookie: ownerCookie },
      })
      assert.equal(forbiddenAdminApi.status, 403)

      const authorizedAdminApi = await fetch(`${apiUrl}/admin/overview`, {
        headers: { Cookie: administratorCookie ?? '' },
      })
      assert.equal(authorizedAdminApi.status, 200)
    } finally {
      if (userIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: userIds } } })
      }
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
      assert.equal(approved.decisionHistory.length, 1)
      assert.equal(approved.decisionHistory[0].status, 'APPROVED')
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

      const rejectWithoutReason = await fetch(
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
      assert.equal(rejectWithoutReason.status, 400)

      const reject = await fetch(
        `${apiUrl}/contributors/applications/${rejectedApplication.id}`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: adminCookie,
            Origin: 'http://localhost:5173',
          },
          body: JSON.stringify({
            status: 'REJECTED',
            reviewNote: 'The organization documents require additional verification.',
          }),
        },
      )
      const rejected = (await reject.json()).data.application
      assert.equal(rejected.applicationStatus, 'REJECTED')
      assert.equal(
        rejected.rejectionReason,
        'The organization documents require additional verification.',
      )
      assert.equal(rejected.decisionHistory[0].decisionReason, rejected.rejectionReason)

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

test(
  'vehicle registration enforces ownership, normalizes VIN, and filters public lookup fields',
  { skip: !prisma && 'DATABASE_URL is not configured' },
  async () => {
    if (!prisma) {
      return
    }

    const suffix = randomUUID()
    const ownerEmail = `vehicle-owner-${suffix}@example.invalid`
    const otherEmail = `vehicle-other-${suffix}@example.invalid`
    const vin = `1HGCM82633A${suffix
      .replace(/-/g, '')
      .toUpperCase()
      .replace(/[IOQ]/g, 'X')
      .slice(0, 6)}`
    let userIds: string[] = []
    let vehicleId: string | undefined

    try {
      const ownerRole = await prisma.role.findUnique({
        where: { name: 'OWNER' },
        select: { id: true },
      })
      assert.ok(ownerRole, 'System roles must be seeded before testing vehicles.')

      const [owner, other] = await Promise.all([
        prisma.user.create({
          data: {
            fullName: 'Vehicle Test Owner',
            email: ownerEmail,
            passwordHash: await bcrypt.hash('unused-test-password', 4),
            userRoles: { create: { roleId: ownerRole.id } },
          },
          select: { id: true },
        }),
        prisma.user.create({
          data: {
            fullName: 'Vehicle Test Non-owner',
            email: otherEmail,
            passwordHash: await bcrypt.hash('unused-test-password', 4),
            userRoles: { create: { roleId: ownerRole.id } },
          },
          select: { id: true },
        }),
      ])
      userIds = [owner.id, other.id]

      const [ownerToken, otherToken] = await Promise.all([
        createSessionToken(owner.id),
        createSessionToken(other.id),
      ])
      const ownerCookie = `dvp_session=${ownerToken}`
      const otherCookie = `dvp_session=${otherToken}`
      const createHeaders = {
        'content-type': 'application/json',
        Cookie: ownerCookie,
        Origin: 'http://localhost:5173',
      }

      const invalidVin = await fetch(`${apiUrl}/vehicles`, {
        method: 'POST',
        headers: createHeaders,
        body: JSON.stringify({ vin: 'NOT-A-VIN', make: 'Acura', model: 'MDX' }),
      })
      assert.equal(invalidVin.status, 400)

      const createResponse = await fetch(`${apiUrl}/vehicles`, {
        method: 'POST',
        headers: createHeaders,
        body: JSON.stringify({
          vin: vin.toLowerCase(),
          make: 'Acura',
          model: 'MDX',
          modelYear: 2024,
          bodyType: 'SUV',
          color: 'Gray',
          registrationNumber: `TEST-${suffix.slice(0, 6)}`,
          engineNumber: `ENGINE-${suffix.slice(0, 6)}`,
        }),
      })
      const createBody = await createResponse.json()
      assert.equal(createResponse.status, 201)
      const createdVehicleId: unknown = createBody.data.vehicle.id
      if (typeof createdVehicleId !== 'string') {
        throw new Error('Vehicle creation did not return an ID.')
      }
      vehicleId = createdVehicleId
      assert.equal(createBody.data.vehicle.vin, vin)
      assert.equal(createBody.data.vehicle.owners.length, 1)
      assert.equal(createBody.data.vehicle.owners[0].userId, owner.id)
      assert.equal(createBody.data.vehicle.owners[0].relationshipType, 'OWNER')

      const duplicateResponse = await fetch(`${apiUrl}/vehicles`, {
        method: 'POST',
        headers: createHeaders,
        body: JSON.stringify({
          vin,
          make: 'Acura',
          model: 'Duplicate',
        }),
      })
      assert.equal(duplicateResponse.status, 409)
      assert.equal((await duplicateResponse.json()).error.code, 'DUPLICATE_VIN')

      const listResponse = await fetch(`${apiUrl}/vehicles`, {
        headers: { Cookie: ownerCookie },
      })
      const listBody = await listResponse.json()
      assert.equal(listResponse.status, 200)
      assert.ok(
        listBody.data.vehicles.some(
          (vehicle: { id: string }) => vehicle.id === createdVehicleId,
        ),
      )

      const detailResponse = await fetch(`${apiUrl}/vehicles/${createdVehicleId}`, {
        headers: { Cookie: ownerCookie },
      })
      const detailBody = await detailResponse.json()
      assert.equal(detailResponse.status, 200)
      assert.equal(detailBody.data.vehicle.registrationNumber, `TEST-${suffix.slice(0, 6)}`)
      assert.equal(detailBody.data.vehicle.engineNumber, `ENGINE-${suffix.slice(0, 6)}`)
      assert.match(detailBody.data.vehicle.passportToken, /^[0-9a-f-]{36}$/i)

      const deniedDetail = await fetch(`${apiUrl}/vehicles/${createdVehicleId}`, {
        headers: { Cookie: otherCookie },
      })
      assert.equal(deniedDetail.status, 403)
      assert.equal((await fetch(`${apiUrl}/vehicles`)).status, 401)

      const updateResponse = await fetch(`${apiUrl}/vehicles/${createdVehicleId}`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          Cookie: ownerCookie,
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ color: 'Blue' }),
      })
      assert.equal(updateResponse.status, 200)
      assert.equal((await updateResponse.json()).data.vehicle.color, 'Blue')

      const publicVinResponse = await fetch(
        `${apiUrl}/verify/vin/${vin.toLowerCase()}`,
      )
      const publicVinBody = await publicVinResponse.json()
      assert.equal(publicVinResponse.status, 200)
      assert.equal(publicVinBody.data.vehicle.vin, vin)
      assert.equal(publicVinBody.data.vehicle.color, 'Blue')
      for (const privateField of [
        'id',
        'passportToken',
        'registrationNumber',
        'engineNumber',
        'owners',
        'createdById',
      ]) {
        assert.equal(privateField in publicVinBody.data.vehicle, false)
      }

      const publicTokenResponse = await fetch(
        `${apiUrl}/verify/passport/${detailBody.data.vehicle.passportToken}`,
      )
      assert.equal(publicTokenResponse.status, 200)
      assert.equal(
        (await publicTokenResponse.json()).data.vehicle.vin,
        vin,
      )

      const auditEntry = await prisma.auditLog.findFirst({
        where: {
          entityType: 'VEHICLE',
          entityId: createdVehicleId,
          action: 'VEHICLE_REGISTERED',
        },
        select: { actorUserId: true },
      })
      assert.equal(auditEntry?.actorUserId, owner.id)
    } finally {
      if (vehicleId) {
        await prisma.auditLog.deleteMany({
          where: { entityType: 'VEHICLE', entityId: vehicleId },
        })
        await prisma.vehicleOwner.deleteMany({ where: { vehicleId } })
        await prisma.vehicle.deleteMany({ where: { id: vehicleId } })
      }
      if (userIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: userIds } } })
      }
    }
  },
)

test(
  'vehicle events enforce contributor scope, private evidence, review, correction, and mileage alerts',
  {
    skip: !prisma
      ? 'DATABASE_URL is not configured'
      : !eventTestStorage
        ? 'Supabase Storage is not configured'
        : false,
  },
  async () => {
    if (!prisma || !eventTestStorage) return
    const storage = eventTestStorage
    assert.equal(await storage.getStatus(), 'connected')

    const suffix = randomUUID()
    const ownerEmail = `event-owner-${suffix}@example.invalid`
    const contributorEmail = `event-contributor-${suffix}@example.invalid`
    const reviewerEmail = `event-reviewer-${suffix}@example.invalid`
    const vin = `1HGCM82633A${suffix.replace(/-/g, '').toUpperCase().replace(/[IOQ]/g, 'X').slice(0, 6)}`
    const pdf = new Blob(['%PDF-1.4\nTemporary lifecycle evidence'], {
      type: 'application/pdf',
    })
    let vehicleId: string | undefined

    try {
      const roles = await prisma.role.findMany({
        where: { name: { in: ['OWNER', 'CONTRIBUTOR', 'REVIEWER'] } },
        select: { id: true, name: true },
      })
      const roleIds = new Map(roles.map((role) => [role.name, role.id]))
      assert.ok(roleIds.get('OWNER'))
      assert.ok(roleIds.get('CONTRIBUTOR'))
      assert.ok(roleIds.get('REVIEWER'))

      const owner = await prisma.user.create({
        data: {
          fullName: 'Event Test Owner',
          email: ownerEmail,
          passwordHash: await bcrypt.hash('unused-test-password', 4),
          userRoles: {
            create: [
              { roleId: roleIds.get('OWNER')! },
              { roleId: roleIds.get('REVIEWER')! },
            ],
          },
        },
        select: { id: true },
      })
      const contributor = await prisma.user.create({
        data: {
          fullName: 'Event Test Contributor',
          email: contributorEmail,
          passwordHash: await bcrypt.hash('unused-test-password', 4),
          userRoles: { create: { roleId: roleIds.get('CONTRIBUTOR')! } },
          contributorProfile: {
            create: {
              organizationName: 'Temporary Event Test Center',
              contributorType: 'SERVICE_CENTER',
              applicationStatus: 'APPROVED',
              eventPermissions: ['MAINTENANCE'],
            },
          },
        },
        select: { id: true },
      })
      const reviewer = await prisma.user.create({
        data: {
          fullName: 'Event Test Reviewer',
          email: reviewerEmail,
          passwordHash: await bcrypt.hash('unused-test-password', 4),
          userRoles: { create: { roleId: roleIds.get('REVIEWER')! } },
        },
        select: { id: true },
      })
      const ownerToken = await createSessionToken(owner.id)
      const contributorToken = await createSessionToken(contributor.id)
      const reviewerToken = await createSessionToken(reviewer.id)
      const ownerCookie = `dvp_session=${ownerToken}`
      const contributorCookie = `dvp_session=${contributorToken}`
      const reviewerCookie = `dvp_session=${reviewerToken}`
      const originHeaders = { Origin: 'http://localhost:5173' }
      const vehicle = await prisma.vehicle.create({
        data: {
          vin,
          make: 'Test',
          model: 'Lifecycle',
          createdById: owner.id,
          owners: { create: { userId: owner.id, relationshipType: 'OWNER' } },
        },
        select: { id: true },
      })
      vehicleId = vehicle.id

      function eventForm(
        event: Record<string, unknown>,
        file: Blob = pdf,
        fileName = 'temporary-evidence.pdf',
      ) {
        const form = new FormData()
        form.append('event', JSON.stringify(event))
        form.append('evidence', file, fileName)
        return form
      }

      const unauthorizedCategory = await fetch(`${apiUrl}/events`, {
        method: 'POST',
        headers: { Cookie: contributorCookie, ...originHeaders },
        body: eventForm({
          vin,
          eventType: 'INSPECTION',
          eventDate: '2025-01-01',
          description: 'Inspection outside contributor permissions.',
        }),
      })
      assert.equal(unauthorizedCategory.status, 403)

      const deniedFileType = await fetch(`${apiUrl}/events`, {
        method: 'POST',
        headers: { Cookie: ownerCookie, ...originHeaders },
        body: eventForm(
          {
            vin,
            eventType: 'MAINTENANCE',
            eventDate: '2025-01-01',
            description: 'Invalid evidence content is rejected.',
          },
          new Blob(['not a PDF'], { type: 'application/pdf' }),
        ),
      })
      assert.equal(deniedFileType.status, 400)

      const contributorSubmission = await fetch(`${apiUrl}/events`, {
        method: 'POST',
        headers: { Cookie: contributorCookie, ...originHeaders },
        body: eventForm({
          vin,
          eventType: 'MAINTENANCE',
          eventDate: '2025-01-01',
          description: 'Routine scheduled service completed.',
        }),
      })
      assert.equal(contributorSubmission.status, 201)
      const contributorEvent = (await contributorSubmission.json()).data.event
      assert.equal(contributorEvent.status, 'PENDING_REVIEW')
      assert.equal(contributorEvent.evidenceFiles.length, 1)
      assert.equal('objectKey' in contributorEvent.evidenceFiles[0], false)

      const rejectWithoutReason = await fetch(
        `${apiUrl}/events/${contributorEvent.id}/review`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: reviewerCookie,
            ...originHeaders,
          },
          body: JSON.stringify({ status: 'REJECTED' }),
        },
      )
      assert.equal(rejectWithoutReason.status, 400)

      const rejectResponse = await fetch(
        `${apiUrl}/events/${contributorEvent.id}/review`,
        {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: reviewerCookie,
            ...originHeaders,
          },
          body: JSON.stringify({
            status: 'REJECTED',
            rejectionReason: 'The service document needs a clearer date.',
          }),
        },
      )
      assert.equal(rejectResponse.status, 200)
      assert.equal((await rejectResponse.json()).data.event.status, 'REJECTED')
      const reviewHistory = await fetch(
        `${apiUrl}/events/review/history?status=REJECTED`,
        { headers: { Cookie: reviewerCookie } },
      )
      assert.equal(reviewHistory.status, 200)
      assert.ok(
        (await reviewHistory.json()).data.events.some(
          (event: { id: string }) => event.id === contributorEvent.id,
        ),
      )

      async function submitMileage(eventDate: string, mileageKm: number, supersedesEventId?: string) {
        const submission = await fetch(`${apiUrl}/vehicles/${vehicle.id}/events`, {
          method: 'POST',
          headers: { Cookie: ownerCookie, ...originHeaders },
          body: eventForm({
            eventType: 'MILEAGE',
            eventDate,
            description: `Odometer reading recorded at ${mileageKm} kilometres.`,
            mileageKm,
            ...(supersedesEventId ? { supersedesEventId } : {}),
          }),
        })
        assert.equal(submission.status, 201)
        return (await submission.json()).data.event
      }

      async function approve(eventId: string, cookie = reviewerCookie) {
        return fetch(`${apiUrl}/events/${eventId}/review`, {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            Cookie: cookie,
            ...originHeaders,
          },
          body: JSON.stringify({ status: 'APPROVED' }),
        })
      }

      const firstReading = await submitMileage('2025-01-02', 50000)
      const selfReview = await approve(firstReading.id, ownerCookie)
      assert.equal(selfReview.status, 409)
      assert.equal((await prisma.vehicleEvent.findUnique({
        where: { id: firstReading.id },
        select: { status: true },
      }))?.status, 'PENDING_REVIEW')
      const firstApproval = await approve(firstReading.id)
      const firstApprovalBody = await firstApproval.json()
      assert.equal(firstApprovalBody.data.event.status, 'APPROVED')
      assert.equal(firstApprovalBody.data.event.canonicalSchemaVersion, 1)
      assert.match(firstApprovalBody.data.event.canonicalHash, /^[0-9a-f]{64}$/)
      if (
        !env.RPC_URL ||
        env.CHAIN_ID === undefined ||
        !env.CONTRACT_ADDRESS ||
        !env.BLOCKCHAIN_SIGNER_PRIVATE_KEY
      ) {
        const disabledAnchor = await fetch(
          `${apiUrl}/events/${firstReading.id}/anchor`,
          {
            method: 'POST',
            headers: { Cookie: reviewerCookie, ...originHeaders },
          },
        )
        assert.equal(disabledAnchor.status, 503)
      }
      const anchorQueue = await fetch(`${apiUrl}/events/anchor`, {
        headers: { Cookie: reviewerCookie },
      })
      assert.equal(anchorQueue.status, 200)
      assert.ok(
        (await anchorQueue.json()).data.events.some(
          (event: { id: string }) => event.id === firstReading.id,
        ),
      )

      const evidenceId = firstReading.evidenceFiles[0].id as string
      const privateDownload = await fetch(
        `${apiUrl}/events/${firstReading.id}/evidence/${evidenceId}/download`,
        { headers: { Cookie: reviewerCookie }, redirect: 'manual' },
      )
      assert.equal(privateDownload.status, 302)
      const signedUrl = privateDownload.headers.get('location')
      assert.ok(signedUrl)
      const downloadedEvidence = await fetch(signedUrl)
      assert.equal(downloadedEvidence.status, 200)
      assert.match(await downloadedEvidence.text(), /^%PDF-1\.4/)

      const unauthorizedDownload = await fetch(
        `${apiUrl}/events/${firstReading.id}/evidence/${evidenceId}/download`,
        { headers: { Cookie: contributorCookie }, redirect: 'manual' },
      )
      assert.equal(unauthorizedDownload.status, 403)

      const lowerReading = await submitMileage('2025-01-03', 40000)
      const lowerApproval = await approve(lowerReading.id)
      assert.equal(lowerApproval.status, 200)
      assert.equal((await lowerApproval.json()).data.mileageAnomaly, true)
      const openAlerts = await fetch(`${apiUrl}/events/anomalies`, {
        headers: { Cookie: reviewerCookie },
      })
      const alert = (await openAlerts.json()).data.anomalies.find(
        (entry: { event: { id: string } }) => entry.event.id === lowerReading.id,
      )
      assert.ok(alert)

      const resolveAlert = await fetch(`${apiUrl}/events/anomalies/${alert.id}`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          Cookie: reviewerCookie,
          ...originHeaders,
        },
        body: JSON.stringify({
          status: 'RESOLVED',
          resolutionNote: 'Confirmed this lower reading is an input error.',
        }),
      })
      assert.equal(resolveAlert.status, 200)

      const correction = await submitMileage('2025-01-03', 55000, lowerReading.id)
      const correctionApproval = await approve(correction.id)
      const correctionApprovalBody = await correctionApproval.json()
      assert.equal(
        correctionApproval.status,
        200,
        JSON.stringify(correctionApprovalBody),
      )
      const originalAfterCorrection = await prisma.vehicleEvent.findUnique({
        where: { id: lowerReading.id },
        select: { status: true, mileageKm: true },
      })
      assert.deepEqual(originalAfterCorrection, { status: 'SUPERSEDED', mileageKm: 40000 })

      const publicPassport = await fetch(`${apiUrl}/verify/vin/${vin}`)
      const publicBody = await publicPassport.json()
      assert.equal(publicPassport.status, 200)
      assert.deepEqual(
        publicBody.data.vehicle.events.map(
          (event: { eventType: string; mileageKm: number | null }) => [
            event.eventType,
            event.mileageKm,
          ],
        ),
        [
          ['MILEAGE', 55000],
          ['MILEAGE', 50000],
        ],
      )
      assert.equal('id' in publicBody.data.vehicle.events[0], false)
      assert.equal('description' in publicBody.data.vehicle.events[0], false)
      assert.equal('evidenceFiles' in publicBody.data.vehicle, false)
      assert.equal(
        publicBody.data.vehicle.events.some(
          (event: { mileageKm: number | null }) => event.mileageKm === 40000,
        ),
        false,
      )
      assert.ok(
        publicBody.data.vehicle.events.every(
          (event: { integrityStatus: string }) =>
            event.integrityStatus === 'NOT_ANCHORED',
        ),
      )
      assert.ok(
        publicBody.data.vehicle.events.every(
          (event: Record<string, unknown>) =>
            !('canonicalHash' in event) &&
            !('anchor' in event) &&
            !('evidenceFiles' in event),
        ),
      )

      const vehicleEvents = await fetch(`${apiUrl}/vehicles/${vehicle.id}/events`, {
        headers: { Cookie: ownerCookie },
      })
      assert.equal(vehicleEvents.status, 200)
      assert.ok(
        (await vehicleEvents.json()).data.events.some(
          (event: { id: string }) => event.id === correction.id,
        ),
      )
    } finally {
      if (vehicleId) {
        const testEvents = await prisma.vehicleEvent.findMany({
          where: { vehicleId },
          select: { id: true },
        })
        const eventIds = testEvents.map(({ id }) => id)
        const evidence = await prisma.evidenceFile.findMany({
          where: { eventId: { in: eventIds } },
          select: { objectKey: true },
        })
        const anomalies = await prisma.eventAnomaly.findMany({
          where: { eventId: { in: eventIds } },
          select: { id: true },
        })
        for (const { objectKey } of evidence) {
          await storage.deleteEvidence(objectKey)
        }
        await prisma.eventAnomaly.deleteMany({ where: { eventId: { in: eventIds } } })
        await prisma.blockchainAnchor.deleteMany({ where: { eventId: { in: eventIds } } })
        await prisma.evidenceFile.deleteMany({ where: { eventId: { in: eventIds } } })
        await prisma.auditLog.deleteMany({
          where: {
            OR: [
              { entityType: 'VEHICLE_EVENT', entityId: { in: eventIds } },
              {
                entityType: 'EVENT_ANOMALY',
                entityId: { in: anomalies.map(({ id }) => id) },
              },
            ],
          },
        })
        await prisma.vehicleEvent.deleteMany({ where: { id: { in: eventIds } } })
        await prisma.vehicleOwner.deleteMany({ where: { vehicleId } })
        await prisma.auditLog.deleteMany({
          where: { entityType: 'VEHICLE', entityId: vehicleId },
        })
        await prisma.vehicle.deleteMany({ where: { id: vehicleId } })
      }
      await prisma.user.deleteMany({
        where: { email: { in: [ownerEmail, contributorEmail, reviewerEmail] } },
      })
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
