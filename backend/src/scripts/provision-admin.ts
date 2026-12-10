import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../config/database.ts'

const provisioningSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z.email().trim().toLowerCase().max(320),
  password: z
    .string()
    .min(12, 'ADMIN_PASSWORD must be at least 12 characters.')
    .refine(
      (password) => Buffer.byteLength(password, 'utf8') <= 72,
      'ADMIN_PASSWORD must be no more than 72 bytes.',
    ),
})

async function provisionAdministrator(): Promise<void> {
  if (!prisma) {
    throw new Error('Set DATABASE_URL before provisioning an administrator.')
  }

  const input = provisioningSchema.parse({
    fullName: process.env.ADMIN_FULL_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  })

  const passwordHash = await bcrypt.hash(input.password, 12)
  await prisma.$transaction(async (transaction) => {
    const existing = await transaction.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    })
    if (existing) {
      throw new Error(
        'An account already exists for ADMIN_EMAIL. The provisioning script never promotes existing accounts.',
      )
    }

    const administrator = await transaction.user.create({
      data: {
        fullName: input.fullName,
        email: input.email,
        passwordHash,
        userRoles: {
          create: {
            role: {
              connect: { name: 'ADMIN' },
            },
          },
        },
      },
      select: { id: true },
    })

    await transaction.auditLog.create({
      data: {
        actorUserId: null,
        action: 'ADMIN_ACCOUNT_PROVISIONED',
        entityType: 'USER',
        entityId: administrator.id,
        metadata: { method: 'secure-server-script' },
      },
    })
  })

  console.log('Administrator account provisioned.')
}

provisionAdministrator()
  .catch((error: unknown) => {
    const errorName = error instanceof Error ? error.name : 'UnknownError'
    console.error(`Administrator provisioning failed (${errorName}).`)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma?.$disconnect()
  })
