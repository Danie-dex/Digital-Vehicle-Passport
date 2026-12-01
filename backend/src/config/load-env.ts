import { readFileSync } from 'node:fs'
import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'

const backendEnvPath = fileURLToPath(new URL('../../.env', import.meta.url))
const repositoryEnvPath = fileURLToPath(new URL('../../../.env', import.meta.url))

export function loadEnvironment(): void {
  for (const path of [backendEnvPath, repositoryEnvPath]) {
    let fileContents: string
    try {
      fileContents = readFileSync(path, 'utf8')
    } catch (error) {
      if (isMissingEnvFile(error)) {
        continue
      }

      throw error
    }

    for (const [name, value] of Object.entries(dotenv.parse(fileContents))) {
      if (!process.env[name] && value) {
        process.env[name] = value
      }
    }
  }
}

function isMissingEnvFile(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'ENOENT'
  )
}
