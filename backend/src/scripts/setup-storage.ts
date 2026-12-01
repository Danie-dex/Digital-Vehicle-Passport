import { createSupabaseStorageService } from '../services/supabase-storage.service.ts'

async function setupStorage(): Promise<void> {
  const storage = createSupabaseStorageService()
  if (!storage) {
    throw new Error(
      'Set SUPABASE_URL and SUPABASE_SECRET_KEY before setting up Supabase Storage.',
    )
  }

  const result = await storage.ensurePrivateBucket()
  console.log(
    result.created
      ? 'Created and verified the private vehicle evidence bucket.'
      : 'The existing vehicle evidence bucket is already private; no changes were made.',
  )
}

setupStorage().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'Unknown Supabase Storage setup error.'
  console.error(message)
  process.exitCode = 1
})
