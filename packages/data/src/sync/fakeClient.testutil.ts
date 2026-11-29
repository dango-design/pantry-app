// An in-memory stand-in for the Supabase client, for the sync tests. It keeps
// rows per table, records every write, and can pretend the network is down,
// a table is missing, or a row is refused.

import type { SyncChannel, SyncClient, SyncResult, SyncSelect } from './client'

type Row = Record<string, unknown>
type Handler = (payload: { eventType: string; new: Row; old: Row }) => void

export interface FakeWrite {
  table: string
  op: 'insert' | 'update' | 'delete'
  id: string
  row?: Row
}

export class FakeSupabase implements SyncClient {
  tables = new Map<string, Map<string, Row>>()
  writes: FakeWrite[] = []
  offline = false
  missingTables = new Set<string>()
  missingColumns = new Map<string, Set<string>>()
  /** Return an error for writes of rows this matches */
  refuse: ((table: string, row: Row) => boolean) | null = null
  channels: Array<{ name: string; bindings: Array<{ event: string; table: string; filter?: string; handler: Handler }> }> = []

  rows(table: string): Row[] {
    return [...(this.tables.get(table)?.values() ?? [])]
  }

  seed(table: string, rows: Row[]): void {
    const map = this.tables.get(table) ?? new Map<string, Row>()
    for (const row of rows) map.set(row.id as string, { ...row })
    this.tables.set(table, map)
  }

  /** Sends a realtime event to the subscribed handlers, as if another device made the change */
  emit(table: string, eventType: 'INSERT' | 'UPDATE' | 'DELETE', row: Row): void {
    for (const channel of this.channels) {
      for (const b of channel.bindings) {
        if (b.table !== table || b.event !== eventType) continue
        b.handler({ eventType, new: eventType === 'DELETE' ? {} : row, old: eventType === 'DELETE' ? { id: row.id } : {} })
      }
    }
  }

  private failure(table: string, row?: Row): SyncResult | null {
    if (this.offline) return { data: null, error: { message: 'TypeError: Failed to fetch', code: '' }, status: 0 }
    if (this.missingTables.has(table)) {
      return { data: null, error: { message: `Could not find the table 'pantry.${table}' in the schema cache`, code: 'PGRST205' }, status: 404 }
    }
    if (row) {
      for (const column of this.missingColumns.get(table) ?? []) {
        if (column in row) {
          return { data: null, error: { message: `Could not find the '${column}' column of '${table}' in the schema cache`, code: 'PGRST204' }, status: 400 }
        }
      }
      if (this.refuse?.(table, row)) {
        return { data: null, error: { message: 'new row violates check constraint', code: '23514' }, status: 400 }
      }
    }
    return null
  }

  private table(table: string): Map<string, Row> {
    const map = this.tables.get(table) ?? new Map<string, Row>()
    this.tables.set(table, map)
    return map
  }

  from(table: string) {
    const doInsert = (row: Row): SyncResult => {
      const failed = this.failure(table, row)
      if (failed) return failed
      const map = this.table(table)
      if (map.has(row.id as string)) return { data: null, error: { message: 'duplicate key value', code: '23505' }, status: 409 }
      map.set(row.id as string, { ...row })
      this.writes.push({ table, op: 'insert', id: row.id as string, row })
      return { data: null, error: null, status: 201 }
    }

    return {
      select: (_columns: string) => this.select(table),
      insert: (row: object) => {
        const result = Promise.resolve().then(() => doInsert(row as Row))
        return Object.assign(result, { select: () => result.then((r) => ({ ...r, data: r.error ? null : [row as Row] })) })
      },
      update: (row: object) => ({
        eq: (_column: string, id: string) => ({
          select: async (_columns: string): Promise<SyncResult<Row[]>> => {
            const failed = this.failure(table, row as Row)
            if (failed) return failed as SyncResult<Row[]>
            const map = this.table(table)
            const existing = map.get(id)
            if (!existing) return { data: [], error: null, status: 200 }
            map.set(id, { ...existing, ...(row as Row) })
            this.writes.push({ table, op: 'update', id, row: row as Row })
            return { data: [{ id }], error: null, status: 200 }
          },
        }),
      }),
      delete: () => ({
        eq: async (_column: string, id: string): Promise<SyncResult> => {
          const failed = this.failure(table)
          if (failed) return failed
          this.table(table).delete(id)
          this.writes.push({ table, op: 'delete', id })
          return { data: null, error: null, status: 204 }
        },
      }),
    }
  }

  private select(table: string): SyncSelect {
    const filters: Array<[string, unknown]> = []
    const orders: Array<[string, boolean]> = []
    let range: [number, number] | null = null
    let limit: number | null = null
    const run = (): SyncResult<Row[]> => {
      const failed = this.failure(table)
      if (failed) return failed as SyncResult<Row[]>
      let rows = this.rows(table).filter((row) => filters.every(([c, v]) => row[c] === v))
      rows = rows.sort((a, b) => {
        for (const [column, ascending] of orders) {
          const x = String(a[column] ?? '')
          const y = String(b[column] ?? '')
          if (x !== y) return (x < y ? -1 : 1) * (ascending ? 1 : -1)
        }
        return 0
      })
      if (range) rows = rows.slice(range[0], range[1] + 1)
      if (limit !== null) rows = rows.slice(0, limit)
      const missing = this.missingColumns.get(table)
      if (missing) {
        rows = rows.map((row) => Object.fromEntries(Object.entries(row).filter(([k]) => !missing.has(k))))
      }
      return { data: rows, error: null, status: 200 }
    }
    const query: SyncSelect = {
      eq: (column, value) => {
        filters.push([column, value])
        return query
      },
      order: (column, options) => {
        orders.push([column, options.ascending])
        return query
      },
      range: (from, to) => {
        range = [from, to]
        return query
      },
      limit: (count) => {
        limit = count
        return query
      },
      then: (onfulfilled, onrejected) => Promise.resolve().then(run).then(onfulfilled, onrejected),
    }
    return query
  }

  channel(name: string): SyncChannel {
    const entry = { name, bindings: [] as Array<{ event: string; table: string; filter?: string; handler: Handler }> }
    this.channels.push(entry)
    const channel: SyncChannel = {
      on: (_type, filter, callback) => {
        entry.bindings.push({ event: filter.event, table: filter.table, filter: filter.filter, handler: callback })
        return channel
      },
      subscribe: (callback) => {
        callback?.('SUBSCRIBED')
        return channel
      },
    }
    return channel
  }

  removeChannel(): unknown {
    return undefined
  }
}
