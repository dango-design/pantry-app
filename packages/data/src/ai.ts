// Calls to the pantry Edge Functions (AI photo and receipt reading, barcode
// lookup, recipe import and suggestions). Images go in as base64 strings: each
// app turns its own file or camera result into base64 first.

import { getSupabaseOrNull } from './config'

interface DetectedItem {
  name: string
  category: string
  quantity: number
  quantityUnit: string
  brand?: string
  confidence: number
}

interface ReceiptItem {
  name: string
  category: string
  quantity: number
  quantityUnit: string
  price?: number
  confidence: number
}

interface BarcodeProduct {
  name: string
  brand: string | null
  category: string
  quantity: string | null
  imageUrl: string | null
  barcode: string
}

interface ProcessImageResult {
  success: boolean
  items: DetectedItem[]
  error?: string
}

interface ProcessReceiptResult {
  success: boolean
  storeName?: string
  date?: string
  items: ReceiptItem[]
  total?: number
  error?: string
}

interface BarcodeLookupResult {
  success: boolean
  product?: BarcodeProduct
  error?: string
}

const DEMO_MODE_ERROR = 'AI features need Supabase. Pass supabaseUrl and supabaseKey to configurePantryData and deploy the Edge Functions.'

/**
 * Process a grocery photo to detect food items
 */
export async function processGroceryImage(
  imageBase64: string
): Promise<ProcessImageResult> {
  const supabase = getSupabaseOrNull()
  if (!supabase) {
    return { success: false, items: [], error: DEMO_MODE_ERROR }
  }

  const { data, error } = await supabase.functions.invoke('pantry-process-image', {
    body: { imageBase64 },
  })

  if (error) {
    console.error('Process image error:', error)
    return { success: false, items: [], error: error.message }
  }

  return data as ProcessImageResult
}

/**
 * Process a grocery photo from URL to detect food items
 */
export async function processGroceryImageUrl(
  imageUrl: string
): Promise<ProcessImageResult> {
  const supabase = getSupabaseOrNull()
  if (!supabase) {
    return { success: false, items: [], error: DEMO_MODE_ERROR }
  }

  const { data, error } = await supabase.functions.invoke('pantry-process-image', {
    body: { imageUrl },
  })

  if (error) {
    console.error('Process image error:', error)
    return { success: false, items: [], error: error.message }
  }

  return data as ProcessImageResult
}

/**
 * Process a receipt image to extract purchased items
 */
export async function processReceipt(
  imageBase64: string
): Promise<ProcessReceiptResult> {
  const supabase = getSupabaseOrNull()
  if (!supabase) {
    return { success: false, items: [], error: DEMO_MODE_ERROR }
  }

  const { data, error } = await supabase.functions.invoke('pantry-process-receipt', {
    body: { imageBase64 },
  })

  if (error) {
    console.error('Process receipt error:', error)
    return { success: false, items: [], error: error.message }
  }

  return data as ProcessReceiptResult
}

/**
 * Process a receipt image from URL
 */
export async function processReceiptUrl(
  imageUrl: string
): Promise<ProcessReceiptResult> {
  const supabase = getSupabaseOrNull()
  if (!supabase) {
    return { success: false, items: [], error: DEMO_MODE_ERROR }
  }

  const { data, error } = await supabase.functions.invoke('pantry-process-receipt', {
    body: { imageUrl },
  })

  if (error) {
    console.error('Process receipt error:', error)
    return { success: false, items: [], error: error.message }
  }

  return data as ProcessReceiptResult
}

/**
 * Look up a product by barcode
 */
export async function lookupBarcode(barcode: string): Promise<BarcodeLookupResult> {
  const supabase = getSupabaseOrNull()
  if (!supabase) {
    return { success: false, error: DEMO_MODE_ERROR }
  }

  const { data, error } = await supabase.functions.invoke('pantry-barcode-lookup', {
    body: { barcode },
  })

  if (error) {
    console.error('Barcode lookup error:', error)
    return { success: false, error: error.message }
  }

  return data as BarcodeLookupResult
}

/**
 * Import a recipe from a URL
 */
interface ImportRecipeResult {
  success: boolean
  recipe?: {
    name: string
    description?: string
    ingredients: Array<{
      name: string
      quantity: number
      unit: string
      preparation?: string
      isOptional: boolean
    }>
    instructions: string[]
    prepTimeMinutes?: number
    cookTimeMinutes?: number
    servings?: number
    cuisine?: string
    imageUrl?: string
  }
  error?: string
}

export async function importRecipeFromUrl(url: string): Promise<ImportRecipeResult> {
  const supabase = getSupabaseOrNull()
  if (!supabase) {
    return { success: false, error: DEMO_MODE_ERROR }
  }

  const { data, error } = await supabase.functions.invoke('pantry-import-recipe', {
    body: { url },
  })

  if (error) {
    console.error('Import recipe error:', error)
    return { success: false, error: error.message }
  }

  return data as ImportRecipeResult
}

/**
 * Get AI-suggested recipes based on available ingredients
 */
interface SuggestRecipesResult {
  success: boolean
  recipes?: Array<{
    name: string
    description: string
    ingredients: Array<{
      name: string
      quantity: number
      unit: string
      preparation?: string
      isOptional: boolean
    }>
    instructions: string[]
    prepTimeMinutes?: number
    cookTimeMinutes?: number
    servings?: number
    difficulty?: string
    cuisine?: string
  }>
  error?: string
}

export async function suggestRecipes(ingredients: string[]): Promise<SuggestRecipesResult> {
  const supabase = getSupabaseOrNull()
  if (!supabase) {
    return { success: false, error: DEMO_MODE_ERROR }
  }

  const { data, error } = await supabase.functions.invoke('pantry-suggest-recipes', {
    body: { ingredients },
  })

  if (error) {
    console.error('Suggest recipes error:', error)
    return { success: false, error: error.message }
  }

  return data as SuggestRecipesResult
}

export type {
  DetectedItem,
  ReceiptItem,
  BarcodeProduct,
  ProcessImageResult,
  ProcessReceiptResult,
  BarcodeLookupResult,
  ImportRecipeResult,
  SuggestRecipesResult,
}
