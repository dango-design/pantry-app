// The small part of the Supabase client the sync code uses, written as a
// plain interface so tests can pass a fake. The real client fits it.

export interface SyncError {
  message: string
  code?: string
}

export interface SyncResult<T = unknown> {
  data: T | null
  error: SyncError | null
  /** HTTP status. 0 when the request never reached the server. */
  status: number
}

export interface SyncSelect extends PromiseLike<SyncResult<Record<string, unknown>[]>> {
  eq(column: string, value: string | boolean): SyncSelect
  order(column: string, options: { ascending: boolean }): SyncSelect
  range(from: number, to: number): SyncSelect
  limit(count: number): SyncSelect
}

export interface SyncTableClient {
  select(columns: string): SyncSelect
  insert(row: object): PromiseLike<SyncResult> & { select(columns: string): PromiseLike<SyncResult<Record<string, unknown>[]>> }
  update(row: object): { eq(column: string, value: string): { select(columns: string): PromiseLike<SyncResult<Record<string, unknown>[]>> } }
  delete(): { eq(column: string, value: string): PromiseLike<SyncResult> }
}

export interface SyncChannel {
  on(
    type: 'postgres_changes',
    filter: { event: 'INSERT' | 'UPDATE' | 'DELETE'; schema: string; table: string; filter?: string },
    callback: (payload: { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> }) => void,
  ): SyncChannel
  subscribe(callback?: (status: string, error?: Error) => void): unknown
}

export interface SyncClient {
  from(table: string): SyncTableClient
  channel(name: string): SyncChannel
  removeChannel(channel: SyncChannel): unknown
}

/** What kind of failure an error is, which decides what the outbox does next */
export type FailureKind = 'transient' | 'missingTable' | 'missingColumn' | 'failed'

/**
 * transient     network down, server error, expired token: try again later
 * missingTable  the table is not in the database yet (migration not applied)
 * missingColumn a column is not in the database yet
 * failed        the server refused this row (a constraint or policy): keep it and report it
 */
export function classifyFailure(error: SyncError, status: number): FailureKind {
  const code = error.code ?? ''
  if (code === 'PGRST205' || code === '42P01') return 'missingTable'
  if (code === 'PGRST204' || code === '42703') return 'missingColumn'
  if (status === 0 || status >= 500 || status === 401 || status === 408 || status === 429) return 'transient'
  if (code === 'PGRST301' || code === 'PGRST303') return 'transient'
  if (!code && /fetch|network|timeout|offline/i.test(error.message)) return 'transient'
  return 'failed'
}

/** The column name in "Could not find the 'gtin' column of 'food_items' in the schema cache" */
export function missingColumnName(error: SyncError): string | null {
  const match = /'([a-z_]+)' column/i.exec(error.message) ?? /column "?(?:[a-z_]+\.)?([a-z_]+)"? does not exist/i.exec(error.message)
  return match ? match[1] : null
}
