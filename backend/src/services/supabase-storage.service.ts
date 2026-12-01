import { createHash, randomUUID } from 'node:crypto'
import { env } from '../config/env.ts'

const allowedMimeTypes = new Map([
  ['application/pdf', 'pdf'],
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
])

type StorageBucket = {
  id: string
  name: string
  public: boolean
}

type StoragePolicy = {
  table_name: string
  policy_name: string
  roles: string
  command: string
  using_expression: string
  check_expression: string
}

type PolicyInspection = {
  policies: StoragePolicy[]
  rowSecurityEnabled: boolean
}

type SignedUrlResponse = {
  signedURL: string
}

export type StorageStatus =
  | 'connected'
  | 'not_configured'
  | 'unavailable'
  | 'misconfigured'

export class SupabaseStorageService {
  private readonly baseUrl: string
  private readonly secretKey: string
  private readonly bucketName: string

  constructor(
    baseUrl = env.SUPABASE_URL,
    secretKey = env.SUPABASE_SECRET_KEY,
    bucketName = env.SUPABASE_STORAGE_BUCKET,
  ) {
    if (!baseUrl || !secretKey) {
      throw new Error('Supabase Storage requires SUPABASE_URL and SUPABASE_SECRET_KEY.')
    }

    this.baseUrl = baseUrl.replace(/\/+$/, '')
    this.secretKey = secretKey
    this.bucketName = bucketName
  }

  async listBuckets(): Promise<StorageBucket[]> {
    const response = await this.request('/bucket')
    return parseBuckets(await response.json())
  }

  async getStatus(): Promise<StorageStatus> {
    const bucket = (await this.listBuckets()).find(
      ({ id, name }) => id === this.bucketName || name === this.bucketName,
    )

    if (!bucket) {
      return 'misconfigured'
    }

    return bucket.public ? 'misconfigured' : 'connected'
  }

  async ensurePrivateBucket(
    fileSizeLimit = env.SUPABASE_STORAGE_FILE_SIZE_LIMIT,
  ): Promise<{ created: boolean }> {
    const existing = (await this.listBuckets()).find(
      ({ id, name }) => id === this.bucketName || name === this.bucketName,
    )

    if (existing) {
      if (existing.public) {
        throw new Error(
          `The existing ${this.bucketName} bucket is public; no changes were made.`,
        )
      }

      return { created: false }
    }

    const policies = await inspectStoragePolicies()
    const unsafePolicy = policies.policies.find(isBroadClientPolicy)
    if (unsafePolicy) {
      throw new Error(
        `Storage policy ${unsafePolicy.policy_name} allows client access; no bucket was created.`,
      )
    }

    if (!policies.rowSecurityEnabled) {
      throw new Error(
        'Row-level security is disabled for storage.objects; no bucket was created.',
      )
    }

    const createResponse = await this.request('/bucket', {
      method: 'POST',
      body: JSON.stringify({
        id: this.bucketName,
        name: this.bucketName,
        public: false,
        file_size_limit: fileSizeLimit,
        allowed_mime_types: [...allowedMimeTypes.keys()],
      }),
    })

    if (!createResponse.ok) {
      throw new SupabaseStorageRequestError('create the private evidence bucket', createResponse.status)
    }

    const created = (await this.listBuckets()).find(
      ({ id, name }) => id === this.bucketName || name === this.bucketName,
    )

    if (!created || created.public) {
      throw new Error('Supabase did not confirm the evidence bucket is private.')
    }

    return { created: true }
  }

  async uploadEvidence(input: {
    eventId: string
    contentType: string
    contents: Buffer
  }): Promise<{ objectKey: string; checksum: string }> {
    const extension = allowedMimeTypes.get(input.contentType)
    if (!extension) {
      throw new EvidenceValidationError('Evidence must be a PDF, JPEG, or PNG file.')
    }

    if (input.contents.byteLength === 0) {
      throw new EvidenceValidationError('Evidence files must not be empty.')
    }

    if (input.contents.byteLength > env.SUPABASE_STORAGE_FILE_SIZE_LIMIT) {
      throw new EvidenceValidationError('The evidence file exceeds the configured size limit.')
    }

    if (!matchesFileSignature(input.contentType, input.contents)) {
      throw new EvidenceValidationError('The evidence content does not match its declared file type.')
    }

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.eventId)) {
      throw new EvidenceValidationError('Evidence must be associated with a valid event ID.')
    }

    const objectKey = `events/${input.eventId}/${randomUUID()}.${extension}`
    const response = await this.request(
      `/object/${encodeURIComponent(this.bucketName)}/${encodeObjectKey(objectKey)}`,
      {
        method: 'POST',
        headers: {
          'content-type': input.contentType,
          'x-upsert': 'false',
        },
        body: input.contents,
      },
    )

    if (!response.ok) {
      throw new SupabaseStorageRequestError('upload evidence', response.status)
    }

    return {
      objectKey,
      checksum: createHash('sha256').update(input.contents).digest('hex'),
    }
  }

  async createSignedDownloadUrl(
    objectKey: string,
    expiresInSeconds = 60,
  ): Promise<string> {
    assertEvidenceObjectKey(objectKey)

    if (!Number.isInteger(expiresInSeconds) || expiresInSeconds < 1 || expiresInSeconds > 3600) {
      throw new Error('Signed URL expiry must be between 1 and 3600 seconds.')
    }

    const response = await this.request(
      `/object/sign/${encodeURIComponent(this.bucketName)}/${encodeObjectKey(objectKey)}`,
      {
        method: 'POST',
        body: JSON.stringify({ expiresIn: expiresInSeconds }),
      },
    )

    if (!response.ok) {
      throw new SupabaseStorageRequestError('create a signed evidence URL', response.status)
    }

    const result = parseSignedUrl(await response.json())
    return resolveSignedUrl(result.signedURL, this.baseUrl)
  }

  async deleteEvidence(objectKey: string): Promise<void> {
    assertEvidenceObjectKey(objectKey)

    const response = await this.request(`/object/${encodeURIComponent(this.bucketName)}`, {
      method: 'DELETE',
      body: JSON.stringify({ prefixes: [objectKey] }),
    })

    if (!response.ok) {
      throw new SupabaseStorageRequestError('delete evidence', response.status)
    }
  }

  private request(
    path: string,
    options: {
      method?: string
      headers?: Record<string, string>
      body?: BodyInit | Buffer
    } = {},
  ): Promise<Response> {
    const { body: requestBody, ...requestOptions } = options
    const body: BodyInit | undefined = Buffer.isBuffer(requestBody)
      ? Uint8Array.from(requestBody)
      : requestBody

    return fetch(`${this.baseUrl}/storage/v1${path}`, {
      ...requestOptions,
      ...(body === undefined ? {} : { body }),
      headers: {
        apikey: this.secretKey,
        authorization: `Bearer ${this.secretKey}`,
        ...(Buffer.isBuffer(requestBody) ? {} : { 'content-type': 'application/json' }),
        ...options.headers,
      },
      signal: AbortSignal.timeout(20_000),
    })
  }
}

export class EvidenceValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EvidenceValidationError'
  }
}

class SupabaseStorageRequestError extends Error {
  constructor(action: string, status: number) {
    super(`Could not ${action} (Supabase Storage returned HTTP ${status}).`)
    this.name = 'SupabaseStorageRequestError'
  }
}

function parseBuckets(value: unknown): StorageBucket[] {
  if (!Array.isArray(value)) {
    throw new Error('Supabase Storage returned an invalid bucket list.')
  }

  return value.map((bucket: unknown) => {
    if (
      typeof bucket !== 'object' ||
      bucket === null ||
      !('id' in bucket) ||
      typeof bucket.id !== 'string' ||
      !('name' in bucket) ||
      typeof bucket.name !== 'string' ||
      !('public' in bucket) ||
      typeof bucket.public !== 'boolean'
    ) {
      throw new Error('Supabase Storage returned an invalid bucket entry.')
    }

    return { id: bucket.id, name: bucket.name, public: bucket.public }
  })
}

function parseSignedUrl(value: unknown): SignedUrlResponse {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('signedURL' in value) ||
    typeof value.signedURL !== 'string'
  ) {
    throw new Error('Supabase Storage returned an invalid signed URL.')
  }

  return { signedURL: value.signedURL }
}

function resolveSignedUrl(signedURL: string, baseUrl: string): string {
  const projectUrl = new URL(baseUrl)
  let resolved: URL

  if (/^https?:\/\//i.test(signedURL)) {
    resolved = new URL(signedURL)
  } else if (signedURL.startsWith('/storage/v1/')) {
    resolved = new URL(signedURL, projectUrl)
  } else if (signedURL.startsWith('/')) {
    resolved = new URL(`/storage/v1${signedURL}`, projectUrl)
  } else {
    resolved = new URL(signedURL, `${baseUrl}/storage/v1/`)
  }

  if (resolved.origin !== projectUrl.origin) {
    throw new Error('Supabase Storage returned a signed URL for an unexpected host.')
  }

  return resolved.toString()
}

function encodeObjectKey(objectKey: string): string {
  return objectKey.split('/').map(encodeURIComponent).join('/')
}

function assertEvidenceObjectKey(objectKey: string): void {
  const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}'
  if (!new RegExp(`^events/${uuid}/${uuid}\\.(pdf|jpg|png)$`, 'i').test(objectKey)) {
    throw new Error('Evidence object key is invalid.')
  }
}

function matchesFileSignature(contentType: string, contents: Buffer): boolean {
  switch (contentType) {
    case 'application/pdf':
      return contents.subarray(0, 5).toString('ascii') === '%PDF-'
    case 'image/jpeg':
      return (
        contents.length >= 3 &&
        contents[0] === 0xff &&
        contents[1] === 0xd8 &&
        contents[2] === 0xff
      )
    case 'image/png':
      return contents.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      )
    default:
      return false
  }
}

function isBroadClientPolicy(policy: StoragePolicy): boolean {
  const roles = policy.roles.toLowerCase()
  if (!roles.includes('anon') && !roles.includes('authenticated') && !roles.includes('public')) {
    return false
  }

  const expressions = `${policy.using_expression} ${policy.check_expression}`.toLowerCase()
  return (
    expressions.trim() === '' ||
    expressions.includes('true') ||
    expressions.includes(env.SUPABASE_STORAGE_BUCKET.toLowerCase())
  )
}

async function inspectStoragePolicies(): Promise<PolicyInspection> {
  const { prisma } = await import('../config/database.ts')
  if (!prisma) {
    throw new Error('DATABASE_URL is required to inspect Supabase Storage policies.')
  }

  const [policies, security] = await Promise.all([
    prisma.$queryRaw<StoragePolicy[]>`
      SELECT
        tablename::text AS table_name,
        policyname::text AS policy_name,
        roles::text AS roles,
        cmd::text AS command,
        COALESCE(qual::text, '') AS using_expression,
        COALESCE(with_check::text, '') AS check_expression
      FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename IN ('objects', 'buckets')
      ORDER BY tablename, policyname
    `,
    prisma.$queryRaw<{ row_security_enabled: boolean }[]>`
      SELECT COALESCE(
        (SELECT relrowsecurity FROM pg_class WHERE oid = 'storage.objects'::regclass),
        false
      ) AS row_security_enabled
    `,
  ])

  return {
    policies,
    rowSecurityEnabled: security[0]?.row_security_enabled ?? false,
  }
}

export function createSupabaseStorageService():
  | SupabaseStorageService
  | undefined {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    return undefined
  }

  return new SupabaseStorageService()
}
