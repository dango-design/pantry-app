import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import postgres from 'postgres'
import type { TestProject } from 'vitest/node'

// Runs once before the database tests. Reads the local stack's URLs and keys
// from `supabase status`, and stops with a clear message when the stack is
// not running or its database is missing a migration file.

export interface SupabaseEnv {
  apiUrl: string
  dbUrl: string
  functionsUrl: string
  publishableKey: string
  secretKey: string
  /** Legacy anon JWT. Only used to check that the functions refuse it. */
  anonKey: string
}

declare module 'vitest' {
  export interface ProvidedContext {
    supabase: SupabaseEnv
  }
}

export default async function setup(project: TestProject) {
  let status: Record<string, string>
  try {
    const out = execFileSync('scripts/supabase.sh', ['status', '-o', 'json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    status = JSON.parse(out.slice(out.indexOf('{')))
  } catch {
    throw new Error('The local Supabase stack is not running. Start it with: npm run db:start')
  }

  const env: SupabaseEnv = {
    apiUrl: status.API_URL,
    dbUrl: status.DB_URL,
    functionsUrl: status.FUNCTIONS_URL,
    publishableKey: status.PUBLISHABLE_KEY,
    secretKey: status.SECRET_KEY,
    anonKey: status.ANON_KEY,
  }
  const missing = Object.entries(env).filter(([, value]) => !value).map(([key]) => key)
  if (missing.length) {
    throw new Error(
      `supabase status did not report: ${missing.join(', ')}. A container has stopped. ` +
        'Restart the stack with: npm run db:stop && npm run db:start',
    )
  }

  // A stack started before a migration file was added does not have it.
  const sql = postgres(env.dbUrl, { max: 1, onnotice: () => {} })
  try {
    const applied = (await sql<{ version: string }[]>`select version from pantry_private.schema_migrations`).map((r) => r.version)
    const files = readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).map((f) => f.slice(0, 14))
    const notApplied = files.filter((v) => !applied.includes(v))
    if (notApplied.length) {
      throw new Error(
        `pantry_private.schema_migrations has no row for ${notApplied.join(', ')}. ` +
          'If you added or changed a migration, apply all of them again with: npm run db:reset. ' +
          'If that does not fix it, the file does not insert its own version (see supabase/README.md).',
      )
    }
  } finally {
    await sql.end()
  }

  await restartEdgeRuntime(env)

  project.provide('supabase', env)
}

// Under `supabase start` the edge runtime keeps serving the code it loaded
// first, so an edited function would be tested as it was before the edit.
// Restarting the container makes it load the current files.
async function restartEdgeRuntime(env: SupabaseEnv) {
  const ids = execFileSync('docker', ['ps', '-q', '--filter', 'name=supabase_edge_runtime_'], { encoding: 'utf8' }).trim()
  if (!ids) throw new Error('The edge runtime container is not running. Restart the stack with: npm run db:stop && npm run db:start')
  execFileSync('docker', ['restart', ...ids.split(/\s+/)], { stdio: 'ignore' })

  // Wait until it answers again
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${env.functionsUrl}/pantry-barcode-lookup`, {
        method: 'OPTIONS',
        headers: { apikey: env.publishableKey },
      })
      if (res.status < 500) return
    } catch {
      // Not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error('The edge runtime did not come back within 60 seconds after a restart.')
}
