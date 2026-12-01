import type { RequestHandler } from 'express'
import { prisma } from '../config/database.ts'
import { AUTH_COOKIE_NAME, verifySessionToken } from '../auth/session-token.ts'
import { isAuthRole, type AuthenticatedUser, type AuthRole } from '../auth/auth.types.ts'
import { ApiError } from '../errors/api-error.ts'

export const requireAuthentication: RequestHandler = async (
  request,
  _response,
  next,
) => {
  const token = readCookie(request.headers.cookie, AUTH_COOKIE_NAME)
  const userId = token ? await verifySessionToken(token) : null

  if (!userId) {
    next(new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.'))
    return
  }

  if (!prisma) {
    next(new ApiError(503, 'DATABASE_UNAVAILABLE', 'The database is unavailable.'))
    return
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      isActive: true,
      createdAt: true,
      userRoles: { select: { role: { select: { name: true } } } },
    },
  })

  if (!user || !user.isActive) {
    next(new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.'))
    return
  }

  request.authUser = toAuthenticatedUser(user)
  next()
}

export function requireRoles(...allowedRoles: AuthRole[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.authUser) {
      next(new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.'))
      return
    }

    if (!request.authUser.roles.some((role) => allowedRoles.includes(role))) {
      next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to do this.'))
      return
    }

    next()
  }
}

function readCookie(
  cookieHeader: string | undefined,
  cookieName: string,
): string | undefined {
  const cookie = cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))

  if (!cookie) {
    return undefined
  }

  try {
    return decodeURIComponent(cookie.slice(cookieName.length + 1))
  } catch {
    return undefined
  }
}

function toAuthenticatedUser(user: {
  id: string
  fullName: string
  email: string
  phone: string | null
  createdAt: Date
  userRoles: { role: { name: string } }[]
}): AuthenticatedUser {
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
