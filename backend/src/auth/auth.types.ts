export const authRoles = [
  'VISITOR',
  'OWNER',
  'CONTRIBUTOR',
  'REVIEWER',
  'ADMIN',
] as const

export type AuthRole = (typeof authRoles)[number]

export function isAuthRole(value: string): value is AuthRole {
  return authRoles.some((role) => role === value)
}

export type AuthenticatedUser = {
  id: string
  fullName: string
  email: string
  phone: string | null
  roles: AuthRole[]
  createdAt: string
}
