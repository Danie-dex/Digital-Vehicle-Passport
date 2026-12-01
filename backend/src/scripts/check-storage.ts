import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createSupabaseStorageService } from '../services/supabase-storage.service.ts'

async function checkStorage(): Promise<void> {
  const storage = createSupabaseStorageService()
  if (!storage) {
    throw new Error(
      'Set SUPABASE_URL and SUPABASE_SECRET_KEY before testing Supabase Storage.',
    )
  }

  assert.equal(await storage.getStatus(), 'connected')

  let objectKey: string | undefined
  try {
    const contents = Buffer.from('%PDF-1.7\n% Storage connection check\n')
    const uploaded = await storage.uploadEvidence({
      eventId: randomUUID(),
      contentType: 'application/pdf',
      contents,
    })
    objectKey = uploaded.objectKey

    const signedUrl = await storage.createSignedDownloadUrl(objectKey)
    const download = await fetch(signedUrl, {
      signal: AbortSignal.timeout(20_000),
    })
    assert.equal(download.status, 200)

    const downloadedContents = Buffer.from(await download.arrayBuffer())
    assert.deepEqual(downloadedContents, contents)
    console.log('Private upload and time-limited signed download verified.')
  } finally {
    if (objectKey) {
      await storage.deleteEvidence(objectKey)
      console.log('Temporary verification file removed.')
    }
  }
}

checkStorage().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'Unknown Supabase Storage check error.'
  console.error(message)
  process.exitCode = 1
})
