import { prisma } from '../config/database.ts'

async function grantAdministratorRole(): Promise<void> {
  const email = process.argv[2]?.trim().toLowerCase()
  if (!email) {
    throw new Error('Usage: npm run auth:grant-admin -- user@example.com')
  }
  if (!prisma) {
    throw new Error('Set DATABASE_URL before granting an administrator role.')
  }

  await prisma.$transaction(async (transaction) => {
    const user = await transaction.user.findUnique({
      where: { email },
      select: { id: true },
    })
    if (!user) {
      throw new Error('No account exists for the supplied email address.')
    }

    const role = await transaction.role.upsert({
      where: { name: 'ADMIN' },
      create: { name: 'ADMIN' },
      update: {},
      select: { id: true },
    })
    await transaction.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      create: { userId: user.id, roleId: role.id },
      update: {},
    })
  })

  console.log('Administrator role granted.')
}

grantAdministratorRole()
  .catch((error: unknown) => {
    const errorName = error instanceof Error ? error.name : 'UnknownError'
    console.error(`Administrator role grant failed (${errorName}).`)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma?.$disconnect()
  })
