import { z } from 'zod'

const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters.')
  .refine(
    (password) => Buffer.byteLength(password, 'utf8') <= 72,
    'Password must be no more than 72 bytes.',
  )

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z.email().trim().toLowerCase().max(320),
  password: passwordSchema,
})

export const loginSchema = z.object({
  email: z.email().trim().toLowerCase().max(320),
  password: z
    .string()
    .min(1)
    .refine(
      (password) => Buffer.byteLength(password, 'utf8') <= 72,
      'Password must be no more than 72 bytes.',
    ),
})

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(160).optional(),
    phone: z
      .union([z.string().trim().max(32), z.null()])
      .optional(),
  })
  .refine((profile) => Object.keys(profile).length > 0)

export const activationParamsSchema = z.object({
  userId: z.uuid(),
})

export const activationBodySchema = z.object({
  isActive: z.boolean(),
})
