import bcrypt from 'bcryptjs'
import { Router } from 'express'
import { prisma } from '../config/database.ts'
import {
  activationBodySchema,
  activationParamsSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../auth/auth.schemas.ts'
import { isAuthRole } from '../auth/auth.types.ts'
import {
  AUTH_COOKIE_MAX_AGE_MS,
  AUTH_COOKIE_NAME,
  createSessionToken,
} from '../auth/session-token.ts'
import { getSessionCookieOptions } from '../auth/session-cookie.ts'
import { ApiError } from '../errors/api-error.ts'
import {
  requireAuthentication,
  requireRoles,
} from '../middleware/authentication.ts'
import { requireTrustedOrigin } from '../middleware/trusted-origin.ts'
import { createApiRateLimiter } from '../middleware/rate-limit.ts'
import { validateRequest } from '../middleware/validate-request.ts'
import { env } from '../config/env.ts'

const router = Router()
const registerRateLimit = createApiRateLimiter({ limit: 5 })
const loginRateLimit = createApiRateLimiter({ limit: 5 })
const cookieOptions = getSessionCookieOptions(env.NODE_ENV === 'production')

router.post(
  '/register',
  registerRateLimit,
  requireTrustedOrigin,
  validateRequest({ body: registerSchema }),
  async (request, response) => {
    const input = registerSchema.parse(request.body)
    const database = requireDatabase()

    try {
      const passwordHash = await bcrypt.hash(input.password, 12)
      const user = await database.user.create({
        data: {
          fullName: input.fullName,
          email: input.email,
          passwordHash,
          userRoles: {
            create: { role: { connect: { name: 'OWNER' } } },
          },
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          createdAt: true,
          userRoles: { select: { role: { select: { name: true } } } },
        },
      })

      const token = await createSessionToken(user.id)
      response.cookie(AUTH_COOKIE_NAME, token, {
        ...cookieOptions,
        maxAge: AUTH_COOKIE_MAX_AGE_MS,
      })
      response.status(201).json({ success: true, data: { user: toPublicUser(user) } })
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ApiError(
          409,
          'EMAIL_ALREADY_REGISTERED',
          'An account with that email address already exists.',
        )
      }

      throw error
    }
  },
)

router.post(
  '/login',
  loginRateLimit,
  requireTrustedOrigin,
  validateRequest({ body: loginSchema }),
  async (request, response) => {
    const input = loginSchema.parse(request.body)
    const database = requireDatabase()
    const user = await database.user.findUnique({
      where: { email: input.email },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        passwordHash: true,
        isActive: true,
        createdAt: true,
        userRoles: { select: { role: { select: { name: true } } } },
      },
    })

    const passwordMatches =
      user !== null && (await bcrypt.compare(input.password, user.passwordHash))
    if (!user || !user.isActive || !passwordMatches) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
    }
    if (user.userRoles.some(({ role }) => role.name === 'ADMIN')) {
      throw new ApiError(
        403,
        'ADMIN_SIGN_IN_REQUIRED',
        'Administrator accounts must use the administrator sign-in.',
      )
    }

    const token = await createSessionToken(user.id)
    response.cookie(AUTH_COOKIE_NAME, token, {
      ...cookieOptions,
      maxAge: AUTH_COOKIE_MAX_AGE_MS,
    })
    response.json({ success: true, data: { user: toPublicUser(user) } })
  },
)

router.post(
  '/admin/login',
  loginRateLimit,
  requireTrustedOrigin,
  validateRequest({ body: loginSchema }),
  async (request, response) => {
    const input = loginSchema.parse(request.body)
    const database = requireDatabase()
    const user = await database.user.findUnique({
      where: { email: input.email },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        passwordHash: true,
        isActive: true,
        createdAt: true,
        userRoles: { select: { role: { select: { name: true } } } },
      },
    })

    const passwordMatches =
      user !== null && (await bcrypt.compare(input.password, user.passwordHash))
    if (!user || !user.isActive || !passwordMatches) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
    }
    if (!user.userRoles.some(({ role }) => role.name === 'ADMIN')) {
      throw new ApiError(
        403,
        'ADMIN_ACCESS_REQUIRED',
        'This sign-in is restricted to administrator accounts.',
      )
    }

    const token = await createSessionToken(user.id)
    response.cookie(AUTH_COOKIE_NAME, token, {
      ...cookieOptions,
      maxAge: AUTH_COOKIE_MAX_AGE_MS,
    })
    response.json({ success: true, data: { user: toPublicUser(user) } })
  },
)

router.get('/me', requireAuthentication, (request, response) => {
  response.json({ success: true, data: { user: request.authUser } })
})

router.patch(
  '/me',
  requireTrustedOrigin,
  requireAuthentication,
  validateRequest({ body: updateProfileSchema }),
  async (request, response) => {
    const profile = updateProfileSchema.parse(request.body)
    const user = request.authUser
    const database = requireDatabase()

    if (!user) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')
    }

    const updatedUser = await database.user.update({
      where: { id: user.id },
      data: {
        ...(profile.fullName !== undefined ? { fullName: profile.fullName } : {}),
        ...(profile.phone !== undefined ? { phone: profile.phone } : {}),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        createdAt: true,
      },
    })

    response.json({
      success: true,
      data: {
        user: {
          ...updatedUser,
          roles: user.roles,
          createdAt: updatedUser.createdAt.toISOString(),
        },
      },
    })
  },
)

router.post(
  '/logout',
  requireTrustedOrigin,
  requireAuthentication,
  (_request, response) => {
    response.clearCookie(AUTH_COOKIE_NAME, cookieOptions)
    response.json({ success: true, data: { loggedOut: true } })
  },
)

router.patch(
  '/users/:userId/activation',
  requireTrustedOrigin,
  requireAuthentication,
  requireRoles('ADMIN'),
  validateRequest({
    params: activationParamsSchema,
    body: activationBodySchema,
  }),
  async (request, response) => {
    const { userId } = activationParamsSchema.parse(request.params)
    const { isActive } = activationBodySchema.parse(request.body)
    const actor = request.authUser
    const database = requireDatabase()

    if (!actor) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')
    }
    if (actor.id === userId && !isActive) {
      throw new ApiError(
        409,
        'CANNOT_DEACTIVATE_SELF',
        'You cannot deactivate your own account.',
      )
    }

    const user = await database.$transaction(async (transaction) => {
      const existingUser = await transaction.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          isActive: true,
          userRoles: { select: { role: { select: { name: true } } } },
        },
      })
      if (!existingUser) {
        throw new ApiError(404, 'USER_NOT_FOUND', 'The user was not found.')
      }

      if (!isActive && existingUser.isActive) {
        const isAdministrator = existingUser.userRoles.some(
          ({ role }) => role.name === 'ADMIN',
        )
        if (isAdministrator) {
          const activeAdministratorCount = await transaction.user.count({
            where: {
              isActive: true,
              userRoles: { some: { role: { name: 'ADMIN' } } },
            },
          })
          if (activeAdministratorCount <= 1) {
            throw new ApiError(
              409,
              'LAST_ACTIVE_ADMINISTRATOR',
              'The last active administrator account cannot be deactivated.',
            )
          }
        }
      }

      const updatedUser = await transaction.user.update({
        where: { id: userId },
        data: { isActive },
        select: { id: true, isActive: true },
      })
      await transaction.auditLog.create({
        data: {
          actorUserId: actor.id,
          action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
          entityType: 'USER',
          entityId: userId,
          metadata: { isActive },
        },
      })
      return updatedUser
    })

    response.json({ success: true, data: { user } })
  },
)

export default router

function requireDatabase() {
  if (!prisma) {
    throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'The database is unavailable.')
  }
  return prisma
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  )
}

function toPublicUser(user: {
  id: string
  fullName: string
  email: string
  phone: string | null
  createdAt: Date
  userRoles: { role: { name: string } }[]
}) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    roles: user.userRoles
      .map(({ role }) => role.name)
      .filter(isAuthRole),
    createdAt: user.createdAt.toISOString(),
  }
}
