// @pantry/data: the data layer both apps use. See docs/ARCHITECTURE.md, "Data layer".

// Setup
export { configurePantryData, isCloudConfigured, getSupabase, getSupabaseOrNull, DB_SCHEMA } from './config'
export type { PantryDataConfig, KeyValueStorage, PantrySupabaseClient } from './config'
export { newId, isUuid } from './ids'

// Stores
export { usePantryStore, DEMO_USER, DEMO_HOUSEHOLD, scaleServings } from './store/pantryStore'
export type { PantryState } from './store/pantryStore'
export { useAllergyStore, recordsForGtin, useRecordsForGtin, useSelectedProfiles } from './store/allergyStore'
export type { AllergyState } from './store/allergyStore'
export { snapshotStock, emptyProduct, discardProduct, markProductTouched, restoreStaple } from './store/stockActions'
export { useDataMode, getDataMode } from './store/mode'
export type { DataMode } from './store/mode'

// Mode switching and sync
export { whenPantryDataReady, enterDemoMode, enterCloudMode, syncNow, setAppActive } from './session'
export { useSyncStatus, getSyncStatus } from './sync/status'
export type { SyncState, SyncStatus } from './sync/status'

// Auth
export { PantryAuthProvider, useAuth } from './auth/AuthProvider'
export type { AuthContextValue, AuthUser, DemoUser } from './auth/AuthProvider'
export { refreshHousehold } from './auth/householdRefresh'

// Household
export {
  getCurrentHousehold,
  getHouseholdMembers,
  updateHousehold,
  regenerateInviteCode,
  joinHouseholdByInvite,
  leaveHousehold,
  removeHouseholdMember,
  updateMemberRole,
  subscribeToHouseholdMembers,
} from './household'
export type { HouseholdRow, HouseholdMemberRow, UserProfileRow, HouseholdMemberWithProfile } from './household'

// AI Edge Functions
export {
  processGroceryImage,
  processGroceryImageUrl,
  processReceipt,
  processReceiptUrl,
  lookupBarcode,
  importRecipeFromUrl,
  suggestRecipes,
} from './ai'
export type {
  DetectedItem,
  ReceiptItem,
  BarcodeProduct,
  ProcessImageResult,
  ProcessReceiptResult,
  BarcodeLookupResult,
  ImportRecipeResult,
  SuggestRecipesResult,
} from './ai'

// Import of data saved on this device before sync
export { useLocalImport, importLocalData, dismissLocalImport } from './localImport'
export type { LocalImportState, LocalImportCounts } from './localImport'

// Barcode lookup types. The lookup itself is in @pantry/data/allergyLookup, so it can load lazily.
export type { LookupResult } from './allergy/lookup'
