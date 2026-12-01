import { SignJWT, jwtVerify } from 'jose'
import { env } from '../config/env.ts'

export const AUTH_COOKIE_NAME = 'dvp_session'
export const AUTH_COOKIE_MAX_AGE_MS = 15 * 60 * 1000

const signingKey = new TextEncoder().encode(env.JWT_SECRET)

export async function createSessionToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(signingKey)
}

export async function verifySessionToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, signingKey, {
      algorithms: ['HS256'],
    })
    return typeof payload.sub === 'string' ? payload.sub : null
  } catch {
    return null
  }
}
