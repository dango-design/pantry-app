// The outbox: local changes waiting to be written to Supabase.
//
// Each entry is one row: insert, update or delete. Entries are kept in the
// order they were queued and saved to storage after every change, so nothing
// is lost if the app closes or the network is down.
//
// Coalescing: a row has at most one entry. A later change to the same row
// replaces the entry's contents but keeps its place in the queue, so a recipe
// queued before a plan entry that uses it is still written first.
//
// Writing: a new row is inserted and a changed row is updated. Upsert is not
// used, because Postgres checks the INSERT policy even when the row exists,
// and the food_items INSERT policy only lets a person insert rows they added
// (see supabase/tests/rls.test.ts). The fallbacks cover the cases where the
// guess is wrong: an insert that finds the row already there becomes an
// update, and an update that finds no row becomes an insert.
//
// The row is built from the domain object when it is sent, not when it is
// queued, so it always uses the current household and shopping list.

import type { KeyValueStorage } from '../config'
import { classifyFailure, missingColumnName, type SyncClient, type SyncError, type SyncResult } from './client'
import type { RowContext } from './mappers'
import { tableSpec, type SyncTableName } from './tables'

export type OutboxOp = 'insert' | 'update' | 'delete'

export interface OutboxEntry {
  /** `${table}:${id}` */
  key: string
  table: SyncTableName
  id: string
  op: OutboxOp
  /** The domain object to write. Not set for a delete. */
  item?: { id: string }
  /** Goes up on every change, so a write that finishes after a newer change does not remove it */
  version: number
}

export interface FlushReport {
  sent: number
  /** Set when the flush stopped because the network or server failed. Everything not sent stays queued. */
  transientError?: SyncError
  /** Tables the database does not have yet. Their entries stay queued. */
  missingTables: SyncTableName[]
  /** Columns the database does not have yet, as `table.column`. Rows were written without them. */
  missingColumns: string[]
  /** Rows the server refused. They stay queued and are tried again on the next flush. */
  failures: Array<{ key: string; error: SyncError }>
}

const entryKey = (table: string, id: string) => `${table}:${id}`

export class Outbox {
  private entries: OutboxEntry[] = []
  private flushing: Promise<FlushReport> | null = null
  /** Columns found missing, per table. Rows are sent without them from then on. */
  private missingColumns = new Map<SyncTableName, Set<string>>()

  constructor(
    private readonly options: {
      storage?: KeyValueStorage | null
      storageKey?: string
      /** Called after every change to the queue */
      onChange?: () => void
    } = {},
  ) {}

  /** Loads the saved queue. Entries queued before loading finished are kept after the saved ones. */
  async load(): Promise<void> {
    const { storage, storageKey } = this.options
    if (!storage || !storageKey) return
    try {
      const raw = await storage.getItem(storageKey)
      if (!raw) return
      const saved = JSON.parse(raw) as OutboxEntry[]
      if (!Array.isArray(saved)) return
      const queuedMeanwhile = this.entries
      this.entries = saved.filter((e) => e && typeof e.key === 'string')
      for (const entry of queuedMeanwhile) this.enqueue(entry.table, entry.id, entry.op, entry.item)
      this.changed()
    } catch (error) {
      console.warn('Could not read the sync outbox:', error)
    }
  }

  get size(): number {
    return this.entries.length
  }

  list(): readonly OutboxEntry[] {
    return this.entries
  }

  has(table: SyncTableName, id: string): boolean {
    return this.entries.some((e) => e.key === entryKey(table, id))
  }

  /** Queues a write. See the top of this file for how repeated writes to one row combine. */
  enqueue(table: SyncTableName, id: string, op: OutboxOp, item?: { id: string }): void {
    const key = entryKey(table, id)
    const existing = this.entries.find((e) => e.key === key)
    if (!existing) {
      this.entries.push({ key, table, id, op, item: op === 'delete' ? undefined : item, version: 1 })
    } else {
      existing.op = combine(existing.op, op)
      existing.item = op === 'delete' ? undefined : item
      existing.version++
    }
    this.changed()
  }

  clear(): void {
    this.entries = []
    this.changed()
  }

  /**
   * Sends the queue in order. Stops at the first network or server failure.
   * Skips (and keeps) entries for a missing table and rows the server
   * refused. Only one flush runs at a time; a second call gets the running one.
   */
  flush(client: SyncClient, ctx: RowContext): Promise<FlushReport> {
    if (!this.flushing) {
      this.flushing = this.runFlush(client, ctx).finally(() => {
        this.flushing = null
      })
    }
    return this.flushing
  }

  private async runFlush(client: SyncClient, ctx: RowContext): Promise<FlushReport> {
    const report: FlushReport = { sent: 0, missingTables: [], missingColumns: [], failures: [] }
    const skipped = new Set<string>()
    const blocked = new Set<SyncTableName>()

    for (;;) {
      const entry = this.entries.find((e) => !skipped.has(e.key) && !blocked.has(e.table))
      if (!entry) break
      const version = entry.version
      const snapshot = { ...entry }

      let result: { error: SyncError | null; status: number }
      try {
        result = await this.send(client, ctx, snapshot, report)
      } catch (error) {
        // A thrown error (not a returned one) means the request did not complete
        result = { error: { message: (error as Error)?.message ?? String(error) }, status: 0 }
      }

      if (!result.error) {
        report.sent++
        // Remove it unless it changed while the write was on its way
        const current = this.entries.find((e) => e.key === snapshot.key)
        if (current && current.version === version) {
          this.entries = this.entries.filter((e) => e !== current)
          this.changed()
        }
        continue
      }

      const kind = classifyFailure(result.error, result.status)
      if (kind === 'transient') {
        report.transientError = result.error
        break
      }
      if (kind === 'missingTable') {
        blocked.add(entry.table)
        report.missingTables.push(entry.table)
        continue
      }
      skipped.add(entry.key)
      report.failures.push({ key: entry.key, error: result.error })
    }
    return report
  }

  private async send(client: SyncClient, ctx: RowContext, entry: OutboxEntry, report: FlushReport): Promise<{ error: SyncError | null; status: number }> {
    const spec = tableSpec(entry.table)
    const table = client.from(entry.table)

    if (entry.op === 'delete') {
      return table.delete().eq('id', entry.id)
    }

    // A missing optional column is dropped from the row and the write is tried again
    for (let attempt = 0; attempt < 5; attempt++) {
      const row = this.buildRow(entry, ctx)
      const result = entry.op === 'insert'
        ? await this.insertThenUpdate(client, entry, row, ctx)
        : await this.updateThenInsert(client, entry, row, ctx)
      if (!result.error) return result
      if (classifyFailure(result.error, result.status) !== 'missingColumn') return result
      const column = missingColumnName(result.error)
      if (!column || !spec.optionalColumns?.[column] || this.missingColumns.get(entry.table)?.has(column)) return result
      const set = this.missingColumns.get(entry.table) ?? new Set<string>()
      set.add(column)
      this.missingColumns.set(entry.table, set)
      report.missingColumns.push(`${entry.table}.${column}`)
    }
    return { error: { message: 'Too many missing columns' }, status: 400 }
  }

  private buildRow(entry: OutboxEntry, ctx: RowContext): Record<string, unknown> {
    const spec = tableSpec(entry.table)
    const row = spec.toRow(entry.item as never, ctx)
    for (const column of this.missingColumns.get(entry.table) ?? []) delete row[column]
    return row
  }

  private async insertThenUpdate(client: SyncClient, entry: OutboxEntry, row: Record<string, unknown>, ctx: RowContext): Promise<SyncResult> {
    const result = await this.insert(client, entry, row, ctx)
    // The row is already there: an earlier attempt reached the server, or it is being re-added after undo
    if (result.error?.code === '23505') return this.update(client, entry, row)
    return result
  }

  private async updateThenInsert(client: SyncClient, entry: OutboxEntry, row: Record<string, unknown>, ctx: RowContext): Promise<SyncResult> {
    const result = await this.update(client, entry, row)
    if (result.error) return result
    // No row matched: another device deleted it. Last write wins, so it is written again.
    if (Array.isArray(result.data) && result.data.length === 0) return this.insert(client, entry, row, ctx)
    return result
  }

  private insert(client: SyncClient, entry: OutboxEntry, row: Record<string, unknown>, ctx: RowContext): PromiseLike<SyncResult> {
    const owner = tableSpec(entry.table).insertOwnerColumn
    const values = owner ? { ...row, [owner]: ctx.userId } : row
    return client.from(entry.table).insert(values)
  }

  private update(client: SyncClient, entry: OutboxEntry, row: Record<string, unknown>): PromiseLike<SyncResult<Record<string, unknown>[]>> {
    const values = { ...row }
    delete values.id
    return client.from(entry.table).update(values).eq('id', entry.id).select('id')
  }

  private changed(): void {
    const { storage, storageKey, onChange } = this.options
    if (storage && storageKey) {
      try {
        const done = storage.setItem(storageKey, JSON.stringify(this.entries))
        if (done && typeof (done as Promise<void>).catch === 'function') {
          ;(done as Promise<void>).catch((error) => console.warn('Could not save the sync outbox:', error))
        }
      } catch (error) {
        console.warn('Could not save the sync outbox:', error)
      }
    }
    onChange?.()
  }
}

// What one entry becomes when a row already queued changes again
function combine(queued: OutboxOp, next: OutboxOp): OutboxOp {
  if (next === 'delete') return 'delete'
  // A row deleted and then put back (undo) may still be on the server: insert, and update if it is
  if (queued === 'delete') return 'insert'
  // Not on the server yet: it still needs inserting, with the newest contents
  if (queued === 'insert') return 'insert'
  return 'update'
}
