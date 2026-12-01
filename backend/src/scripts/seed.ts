import { prisma } from '../config/database.ts'

const roleNames = [
  'VISITOR',
  'OWNER',
  'CONTRIBUTOR',
  'REVIEWER',
  'ADMIN',
] as const

async function seedRoles(): Promise<void> {
  if (!prisma) {
    throw new Error('Set DATABASE_URL in backend/.env before seeding roles.')
  }

  try {
    for (const name of roleNames) {
      await prisma.role.upsert({
        where: { name },
        create: { name },
        update: {},
      })
    }

    console.log(`Seeded ${roleNames.length} system roles.`)
  } finally {
    await prisma.$disconnect()
  }
}

seedRoles().catch((error: unknown) => {
  const errorName = error instanceof Error ? error.name : 'UnknownError'
  console.error(
    `Role seeding failed (${errorName}). Check DATABASE_URL and database connectivity.`,
  )
  process.exitCode = 1
})
