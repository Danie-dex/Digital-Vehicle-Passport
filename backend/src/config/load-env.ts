import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'

const backendEnvPath = fileURLToPath(new URL('../../.env', import.meta.url))
const repositoryEnvPath = fileURLToPath(new URL('../../../.env', import.meta.url))

export function loadEnvironment(): void {
  const result = dotenv.config({
    path: [backendEnvPath, repositoryEnvPath],
  })

  if (result.error && !isMissingEnvFile(result.error)) {
    throw result.error
  }
}

function isMissingEnvFile(error: NodeJS.ErrnoException): boolean {
  return error.code === 'ENOENT'
}
