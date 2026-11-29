// The sync engine for one signed-in user in one household.
//
// 1. Hydrate: load every synced table for the household and replace the
//    store's collections. Rows with a change still waiting in the outbox keep
//    the local version.
// 2. Write-through: watch the stores. After each local change, compare the
//    collections before and after (./diff.ts) and queue an insert, update or
//    delete per changed row in the outbox (./outbox.ts), then send the queue.
// 3. Realtime: listen for inserts, updates and deletes from other devices and
//    apply them to the store. Changes applied this way are marked as remote
//    so step 2 does not send them back.
//
// Conflicts: last write wins, per row. Whichever device's write reaches
// Supabase last decides the row. A remote change to a row that has a local
// change waiting is ignored, because the local change will overwrite it.

import type { KeyValueStorage } from '../config'
import { newId } from '../ids'
import { usePantryStore } from '../store/pantryStore'
import { useAllergyStore } from '../store/allergyStore'
import { clampHouseholdSize } from '@pantry/core/foodRoles'
import { classifyFailure, type SyncChannel, type SyncClient, type SyncError } from './client'
import { diffCollection } from './diff'
import type { RowContext } from './mappers'
import { Outbox, type FlushReport } from './outbox'
import { setSyncStatus } from './status'
import { TABLES, fromServerRow, type StoreName, type SyncTableName, type TableSpec } from './tables'

const PAGE_SIZE = 1000
const MAX_RETRY_MS = 60_000
const SLOW_RETRY_MS = 5 * 60_000
const REHYDRATE_DELAY_MS = 1000

export interface CloudMeta {
  householdId: string
  shoppingListId: string | null
}

export const outboxKey = (userId: string, householdId: string) => `pantry-outbox:${userId}:${householdId}`
export const metaKey = (userId: string) => `pantry-cloud-meta:${userId}`

export interface SyncEngineOptions {
  client: SyncClient
  storage: KeyValueStorage | null
  userId: string
  householdId: string
  /** The default list id from the last session, so shopping changes can be sent before the first load */
  shoppingListId?: string | null
  /** Called after each successful hydrate. serverEmpty is true when the household has no rows at all. */
  onHydrated?: (info: { serverEmpty: boolean }) => void
}

type StoreApi = { getState: () => object; setState: (patch: object) => void; subscribe: (listener: (state: object, prev: object) => void) => () => void }

function storeApi(name: StoreName): StoreApi {
  return (name === 'pantry' ? usePantryStore : useAllergyStore) as unknown as StoreApi
}

type FetchResult =
  | { kind: 'rows'; rows: Record<string, unknown>[] }
  | { kind: 'missing'; error: SyncError }
  | { kind: 'error'; error: SyncError; transient: boolean }

export class SyncEngine {
  readonly outbox: Outbox
  private readonly client: SyncClient
  private readonly ctx: RowContext
  private unsubscribers: Array<() => void> = []
  private channels: SyncChannel[] = []
  private subscribedTables = new Set<SyncTableName>()
  private applyingRemote = false
  private stopped = false
  private hydrating: Promise<void> | null = null
  private hydratedOnce = false
  private flushQueued = false
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private retryDelay = 1000
  private rehydrateTimer: ReturnType<typeof setTimeout> | null = null
  private missingTables = new Set<SyncTableName>()
  private warned = new Set<string>()

  constructor(private readonly options: SyncEngineOptions) {
    this.client = options.client
    this.ctx = { userId: options.userId, householdId: options.householdId, shoppingListId: options.shoppingListId ?? '' }
    this.outbox = new Outbox({
      storage: options.storage,
      storageKey: outboxKey(options.userId, options.householdId),
      onChange: () => setSyncStatus({ pending: this.outbox.size }),
    })
  }

  get householdId(): string {
    return this.ctx.householdId
  }

  get userId(): string {
    return this.ctx.userId
  }

  /** Starts watching the stores, loads the outbox, hydrates and sends what is waiting. */
  async start(): Promise<void> {
    for (const name of ['pantry', 'allergy'] as const) {
      this.unsubscribers.push(storeApi(name).subscribe((state, prev) => this.onStoreChange(name, state, prev)))
    }
    await this.outbox.load()
    setSyncStatus({ pending: this.outbox.size })
    void this.hydrate()
  }

  stop(): void {
    this.stopped = true
    for (const unsubscribe of this.unsubscribers) unsubscribe()
    this.unsubscribers = []
    for (const channel of this.channels) this.client.removeChannel(channel)
    this.channels = []
    if (this.retryTimer) clearTimeout(this.retryTimer)
    if (this.rehydrateTimer) clearTimeout(this.rehydrateTimer)
  }

  /** Loads the household again and sends what is waiting. Call it when the app comes back online or to the foreground. */
  syncNow(): Promise<void> {
    return this.hydrate()
  }

  // --- write-through -------------------------------------------------------

  /** Queues the rows that changed between two states of a store. Exported for tests through the engine. */
  onStoreChange(name: StoreName, state: object, prev: object): void {
    if (this.applyingRemote || this.stopped) return
    let queued = false
    for (const spec of TABLES) {
      if (spec.store !== name) continue
      const next = (state as Record<string, { id: string }[]>)[spec.key] ?? []
      const before = (prev as Record<string, { id: string }[]>)[spec.key] ?? []
      if (next === before) continue
      const { upserts, deletes } = diffCollection(before, next)
      // Deletes first: saving a product again replaces its old row, and the old one should go before the new one arrives
      for (const id of deletes) {
        this.outbox.enqueue(spec.table, id, 'delete')
        queued = true
      }
      for (const { item, isNew } of upserts) {
        this.outbox.enqueue(spec.table, item.id, isNew ? 'insert' : 'update', item)
        queued = true
      }
    }
    if (queued) this.scheduleFlush()
  }

  /** Sends the queue soon. Several changes from one action go out in one flush. */
  private scheduleFlush(): void {
    if (this.flushQueued) return
    this.flushQueued = true
    setTimeout(() => {
      this.flushQueued = false
      void this.flush()
    }, 0)
  }

  async flush(): Promise<void> {
    if (this.stopped) return
    // Shopping list rows need the list id, which the first hydrate finds
    if (!this.ctx.shoppingListId) return
    if (this.outbox.size === 0) {
      setSyncStatus({ status: this.missingTables.size > 0 ? 'error' : 'idle', pending: 0 })
      return
    }
    setSyncStatus({ status: 'syncing' })
    const report = await this.outbox.flush(this.client, this.ctx)
    if (this.stopped) return
    this.afterFlush(report)
  }

  private afterFlush(report: FlushReport): void {
    for (const table of report.missingTables) this.noteMissingTable(table)
    for (const column of report.missingColumns) {
      this.warnOnce(`column:${column}`, `The database has no column ${column} yet. That field is kept on this device until the migration is applied.`)
    }

    if (report.transientError) {
      setSyncStatus({ status: 'offline', pending: this.outbox.size, lastError: describe(report.transientError) })
      this.scheduleRetry(this.retryDelay)
      this.retryDelay = Math.min(this.retryDelay * 2, MAX_RETRY_MS)
      return
    }
    this.retryDelay = 1000

    if (report.failures.length > 0) {
      const first = report.failures[0]
      this.warnOnce(`row:${first.error.code ?? ''}:${first.error.message}`, `Supabase refused a change (${first.key}): ${first.error.message}`)
      setSyncStatus({ status: 'error', pending: this.outbox.size, lastError: describe(first.error) })
      this.scheduleRetry(SLOW_RETRY_MS)
      return
    }
    if (this.missingTables.size > 0) {
      setSyncStatus({ status: 'error', pending: this.outbox.size })
      if (this.outbox.size > 0) this.scheduleRetry(SLOW_RETRY_MS)
      return
    }
    setSyncStatus({ status: 'idle', pending: this.outbox.size, lastError: null })
  }

  private scheduleRetry(ms: number): void {
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      // Before the first load succeeded, retry the load; it flushes afterwards
      void (this.hydratedOnce ? this.flush() : this.hydrate())
    }, ms)
  }

  // --- hydrate -------------------------------------------------------------

  hydrate(): Promise<void> {
    if (!this.hydrating) {
      this.hydrating = this.runHydrate().finally(() => {
        this.hydrating = null
      })
    }
    return this.hydrating
  }

  private async runHydrate(): Promise<void> {
    if (this.stopped) return
    setSyncStatus({ status: 'syncing' })

    const list = await this.loadDefaultListId()
    if (this.stopped) return
    if ('error' in list) {
      this.hydrateFailed(list.error, list.transient)
      return
    }
    this.ctx.shoppingListId = list.id
    this.saveMeta()

    const [household, ...results] = await Promise.all([
      this.client.from('households').select('size').eq('id', this.ctx.householdId).limit(1),
      ...TABLES.map((spec) => this.fetchAll(spec)),
    ])
    if (this.stopped) return

    const transient = results.find((r): r is Extract<FetchResult, { kind: 'error' }> => r.kind === 'error' && r.transient)
    if (transient) {
      this.hydrateFailed(transient.error, true)
      return
    }

    const patches: Record<StoreName, Record<string, unknown>> = { pantry: {}, allergy: {} }
    let serverEmpty = true
    TABLES.forEach((spec, index) => {
      const result = results[index]
      if (result.kind === 'missing') {
        this.noteMissingTable(spec.table)
        return
      }
      if (result.kind === 'error') {
        this.warnOnce(`load:${spec.table}`, `Could not load ${spec.table}: ${result.error.message}`)
        setSyncStatus({ lastError: describe(result.error) })
        return
      }
      this.missingTables.delete(spec.table)
      if (result.rows.length > 0) serverEmpty = false
      patches[spec.store][spec.key] = this.mergeWithPending(spec, result.rows)
    })

    const size = household.data?.[0]?.size
    if (typeof size === 'number') patches.pantry.householdSize = clampHouseholdSize(size)

    this.applyRemote('pantry', patches.pantry)
    this.applyRemote('allergy', patches.allergy)
    this.hydratedOnce = true
    setSyncStatus({ lastHydratedAt: new Date().toISOString(), missingTables: [...this.missingTables] })
    this.subscribeRealtime()
    this.options.onHydrated?.({ serverEmpty })
    await this.flush()
    if (this.outbox.size === 0 && !this.stopped) {
      setSyncStatus({ status: this.missingTables.size > 0 ? 'error' : 'idle' })
    }
  }

  private hydrateFailed(error: SyncError, transient: boolean): void {
    setSyncStatus({ status: transient ? 'offline' : 'error', lastError: describe(error) })
    if (!transient) this.warnOnce(`hydrate:${error.message}`, `Could not load the household: ${error.message}`)
    this.scheduleRetry(transient ? this.retryDelay : SLOW_RETRY_MS)
    if (transient) this.retryDelay = Math.min(this.retryDelay * 2, MAX_RETRY_MS)
  }

  private async loadDefaultListId(): Promise<{ id: string } | { error: SyncError; transient: boolean }> {
    const found = await this.client
      .from('shopping_lists')
      .select('id')
      .eq('household_id', this.ctx.householdId)
      .eq('is_default', true)
      .order('created_at', { ascending: true })
      .limit(1)
    if (found.error) return { error: found.error, transient: classifyFailure(found.error, found.status) === 'transient' }
    const existing = found.data?.[0]?.id
    if (typeof existing === 'string') return { id: existing }

    // ensure_user_setup makes the default list, so this only runs if someone deleted it
    const id = newId()
    const created = await this.client.from('shopping_lists').insert({ id, household_id: this.ctx.householdId, name: 'Grocery List', is_default: true })
    if (created.error) return { error: created.error, transient: classifyFailure(created.error, created.status) === 'transient' }
    return { id }
  }

  private async fetchAll(spec: TableSpec): Promise<FetchResult> {
    const scopeValue = spec.scopeColumn === 'household_id' ? this.ctx.householdId : this.ctx.shoppingListId
    const rows: Record<string, unknown>[] = []
    for (let from = 0; ; from += PAGE_SIZE) {
      const result = await this.client
        .from(spec.table)
        .select('*')
        .eq(spec.scopeColumn, scopeValue)
        .order(spec.order.column, { ascending: spec.order.ascending })
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1)
      if (result.error) {
        const kind = classifyFailure(result.error, result.status)
        if (kind === 'missingTable') return { kind: 'missing', error: result.error }
        return { kind: 'error', error: result.error, transient: kind === 'transient' }
      }
      const page = result.data ?? []
      rows.push(...page)
      if (page.length < PAGE_SIZE) return { kind: 'rows', rows }
    }
  }

  /** Server rows, with local versions for rows that have a change waiting */
  private mergeWithPending(spec: TableSpec, rows: Record<string, unknown>[]): { id: string }[] {
    const local = ((storeApi(spec.store).getState() as Record<string, { id: string }[]>)[spec.key] ?? [])
    const localById = new Map(local.map((item) => [item.id, item]))
    const merged = new Map<string, { id: string }>()
    for (const row of rows) {
      const id = row.id as string
      merged.set(id, fromServerRow(spec, row, localById.get(id)))
    }
    for (const entry of this.outbox.list()) {
      if (entry.table !== spec.table) continue
      if (entry.op === 'delete') {
        merged.delete(entry.id)
        continue
      }
      const item = localById.get(entry.id) ?? entry.item
      if (item) merged.set(entry.id, item)
    }
    return [...merged.values()]
  }

  // --- realtime ------------------------------------------------------------

  private subscribeRealtime(): void {
    for (const spec of TABLES) {
      if (this.missingTables.has(spec.table) || this.subscribedTables.has(spec.table)) continue
      this.subscribedTables.add(spec.table)
      const scopeValue = spec.scopeColumn === 'household_id' ? this.ctx.householdId : this.ctx.shoppingListId
      const filter = `${spec.scopeColumn}=eq.${scopeValue}`
      const handler = (payload: { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> }) =>
        this.handleRemote(spec, payload)
      let joinedBefore = false
      const channel = this.client
        .channel(`pantry-sync:${spec.table}:${scopeValue}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'pantry', table: spec.table, filter }, handler)
        .on('postgres_changes', { event: 'UPDATE', schema: 'pantry', table: spec.table, filter }, handler)
        // Realtime cannot filter deletes by household (see the migration). The event carries only the id.
        .on('postgres_changes', { event: 'DELETE', schema: 'pantry', table: spec.table }, handler)
      channel.subscribe((status) => {
        if (status !== 'SUBSCRIBED') return
        // Joined again after a drop: changes made meanwhile were missed, so load again
        if (joinedBefore) this.requestRehydrate()
        joinedBefore = true
      })
      this.channels.push(channel)
    }
  }

  private requestRehydrate(): void {
    if (this.rehydrateTimer || this.stopped) return
    this.rehydrateTimer = setTimeout(() => {
      this.rehydrateTimer = null
      void this.hydrate()
    }, REHYDRATE_DELAY_MS)
  }

  /** Applies one change from another device. Exported for tests through the engine. */
  handleRemote(spec: TableSpec, payload: { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> }): void {
    if (this.stopped) return
    const api = storeApi(spec.store)
    const current = ((api.getState() as Record<string, { id: string }[]>)[spec.key] ?? [])

    if (payload.eventType === 'DELETE') {
      const id = payload.old?.id
      if (typeof id !== 'string' || this.outbox.has(spec.table, id)) return
      if (!current.some((item) => item.id === id)) return
      this.applyRemote(spec.store, { [spec.key]: current.filter((item) => item.id !== id) })
      return
    }

    const row = payload.new
    const id = row?.id
    if (typeof id !== 'string') return
    const expected = spec.scopeColumn === 'household_id' ? this.ctx.householdId : this.ctx.shoppingListId
    if (row[spec.scopeColumn] !== expected) return
    if (this.outbox.has(spec.table, id)) return

    const index = current.findIndex((item) => item.id === id)
    const item = fromServerRow(spec, row, current[index])
    let next: { id: string }[]
    if (index >= 0) {
      next = current.slice()
      next[index] = item
    } else {
      next = spec.order.ascending ? [...current, item] : [item, ...current]
    }
    this.applyRemote(spec.store, { [spec.key]: next })
  }

  /** Sets store state without queueing it for Supabase */
  private applyRemote(name: StoreName, patch: Record<string, unknown>): void {
    if (Object.keys(patch).length === 0) return
    this.applyingRemote = true
    try {
      storeApi(name).setState(patch)
    } finally {
      this.applyingRemote = false
    }
  }

  // --- reporting -----------------------------------------------------------

  private noteMissingTable(table: SyncTableName): void {
    if (!this.missingTables.has(table)) {
      this.missingTables.add(table)
      setSyncStatus({
        missingTables: [...this.missingTables],
        lastError: `Some data is saved on this device only, because the database does not have these tables yet: ${[...this.missingTables].join(', ')}.`,
      })
    }
    this.warnOnce(
      `table:${table}`,
      `pantry.${table} does not exist in the database yet. Its data stays on this device until the migration 20261128000200_sync_tables.sql is applied.`,
    )
  }

  private warnOnce(key: string, message: string): void {
    if (this.warned.has(key)) return
    this.warned.add(key)
    console.warn(`[pantry sync] ${message}`)
  }

  private saveMeta(): void {
    const { storage, userId } = this.options
    if (!storage) return
    const meta: CloudMeta = { householdId: this.ctx.householdId, shoppingListId: this.ctx.shoppingListId || null }
    try {
      void Promise.resolve(storage.setItem(metaKey(userId), JSON.stringify(meta))).catch(() => {})
    } catch {
      // Saving the cache is best effort
    }
  }
}

function describe(error: SyncError): string {
  return error.code ? `${error.message} (${error.code})` : error.message
}

export async function readCloudMeta(storage: KeyValueStorage | null, userId: string): Promise<CloudMeta | null> {
  if (!storage) return null
  try {
    const raw = await storage.getItem(metaKey(userId))
    if (!raw) return null
    const meta = JSON.parse(raw) as CloudMeta
    return typeof meta?.householdId === 'string' ? meta : null
  } catch {
    return null
  }
}
