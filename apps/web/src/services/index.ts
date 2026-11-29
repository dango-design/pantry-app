// Supabase calls the pages use. They live in @pantry/data so the phone app
// shares them; the pantry, shopping and recipe data itself goes through the
// store (usePantryStore), which syncs with Supabase. Only fileToBase64 is
// web-only.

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
  processGroceryImage,
  processGroceryImageUrl,
  processReceipt,
  processReceiptUrl,
  lookupBarcode,
  importRecipeFromUrl,
  suggestRecipes,
} from '@pantry/data'
export type {
  HouseholdRow,
  HouseholdMemberRow,
  UserProfileRow,
  HouseholdMemberWithProfile,
  DetectedItem,
  ReceiptItem,
  BarcodeProduct,
  ProcessImageResult,
  ProcessReceiptResult,
  BarcodeLookupResult,
  ImportRecipeResult,
  SuggestRecipesResult,
} from '@pantry/data'
export { fileToBase64 } from './fileToBase64'
