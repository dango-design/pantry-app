// Create a recipe, or edit one when opened with ?id=. Ingredients and steps can be added, removed and
// moved up or down. Signed in, "Import from URL" fills the form from a recipe page.
// Like the web recipe form. Leaving with unsaved changes asks first.

import { useMemo, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Stack, router, useLocalSearchParams, usePreventRemove } from 'expo-router'
import { DEMO_HOUSEHOLD, DEMO_USER, importRecipeFromUrl, useDataMode, usePantryStore } from '@pantry/data'
import { QUANTITY_UNITS } from '@pantry/core/constants'
import { formatUnit, parseUnit } from '@pantry/core/units'
import type { DietaryRestriction, QuantityUnit, Recipe } from '@pantry/core'
import { UNIT_OPTIONS } from '@/foodOptions'
import {
  Button,
  Card,
  Chip,
  ChoiceChips,
  IconButton,
  Notice,
  OptionSheet,
  Screen,
  SectionHeader,
  Text,
  TextField,
  colors,
  confirmDialog,
  radii,
  spacing,
  type SelectOption,
} from '@/ui'

const DIFFICULTY_OPTIONS: SelectOption<'' | 'easy' | 'medium' | 'hard'>[] = [
  { value: '', label: 'Not set' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
]

const DIETARY_OPTIONS: { key: DietaryRestriction; label: string }[] = [
  { key: 'vegetarian', label: 'Vegetarian' },
  { key: 'vegan', label: 'Vegan' },
  { key: 'gluten_free', label: 'Gluten-free' },
  { key: 'dairy_free', label: 'Dairy-free' },
  { key: 'nut_free', label: 'Nut-free' },
  { key: 'low_carb', label: 'Low carb' },
  { key: 'keto', label: 'Keto' },
]

// The unit sheet shows each unit's abbreviation on the right
const UNIT_SHEET_OPTIONS: SelectOption<QuantityUnit>[] = UNIT_OPTIONS.map((option) => ({ ...option, detail: formatUnit(option.value) }))

interface IngredientRow {
  key: number
  name: string
  quantity: string
  unit: QuantityUnit
  preparation: string
  isOptional: boolean
}

interface StepRow {
  key: number
  text: string
}

interface FormState {
  name: string
  description: string
  ingredients: IngredientRow[]
  steps: StepRow[]
  prepTime: string
  cookTime: string
  servings: string
  difficulty: '' | 'easy' | 'medium' | 'hard'
  cuisine: string
  tags: string
  dietary: DietaryRestriction[]
  imageUrl: string
  sourceUrl: string
  notes: string
}

// Row keys keep each text field attached to its row when rows move
let nextRowKey = 1
const rowKey = () => nextRowKey++

const emptyIngredient = (): IngredientRow => ({
  key: rowKey(),
  name: '',
  quantity: '1',
  unit: 'count',
  preparation: '',
  isOptional: false,
})

function formFromRecipe(recipe: Recipe | undefined): FormState {
  if (!recipe) {
    return {
      name: '',
      description: '',
      ingredients: [emptyIngredient()],
      steps: [{ key: rowKey(), text: '' }],
      prepTime: '',
      cookTime: '',
      servings: '',
      difficulty: '',
      cuisine: '',
      tags: '',
      dietary: [],
      imageUrl: '',
      sourceUrl: '',
      notes: '',
    }
  }
  return {
    name: recipe.name,
    description: recipe.description ?? '',
    ingredients:
      recipe.ingredients.length > 0
        ? recipe.ingredients.map((ing) => ({
            key: rowKey(),
            name: ing.name,
            quantity: String(ing.quantity),
            unit: ing.unit,
            preparation: ing.preparation ?? '',
            isOptional: ing.isOptional,
          }))
        : [emptyIngredient()],
    steps: (recipe.instructions.length > 0 ? recipe.instructions : ['']).map((text) => ({ key: rowKey(), text })),
    prepTime: recipe.prepTimeMinutes?.toString() ?? '',
    cookTime: recipe.cookTimeMinutes?.toString() ?? '',
    servings: recipe.servings?.toString() ?? '',
    difficulty: recipe.difficulty ?? '',
    cuisine: recipe.cuisine ?? '',
    tags: recipe.tags.join(', '),
    dietary: [...recipe.dietaryInfo],
    imageUrl: recipe.imageUrl ?? '',
    sourceUrl: recipe.sourceUrl ?? '',
    notes: recipe.notes ?? '',
  }
}

// The form without row keys, to tell whether anything changed
function comparable(form: FormState): string {
  return JSON.stringify({
    ...form,
    ingredients: form.ingredients.map(({ key: _key, ...rest }) => rest),
    steps: form.steps.map((s) => s.text),
  })
}

function parseNumber(text: string): number {
  return Number(text.replace(',', '.'))
}

function moveItem<T>(list: T[], index: number, delta: number): T[] {
  const target = index + delta
  if (target < 0 || target >= list.length) return list
  const next = [...list]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

export default function EditRecipeScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const existing = usePantryStore((s) => (id ? s.recipes.find((r) => r.id === id) : undefined))
  const addRecipe = usePantryStore((s) => s.addRecipe)
  const updateRecipe = usePantryStore((s) => s.updateRecipe)
  const isCloud = useDataMode() === 'cloud'
  const isEditing = Boolean(id && existing)

  const [form, setForm] = useState<FormState>(() => formFromRecipe(existing))
  const initial = useRef(comparable(form))
  const [nameError, setNameError] = useState<string | null>(null)
  const [unitPickerFor, setUnitPickerFor] = useState<number | null>(null)

  // Import from URL
  const [showImport, setShowImport] = useState(false)
  const [importUrl, setImportUrl] = useState('')
  const [importing, setImporting] = useState(false)
  const [importMessage, setImportMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const dirty = useMemo(() => comparable(form) !== initial.current, [form])

  // Ask before leaving with unsaved changes (back button, back gesture, Cancel)
  const [leaving, setLeaving] = useState(false)
  const allowLeave = usePreventRemove(dirty && !leaving, ({ repeat }) => {
    void confirmDialog({
      title: 'Discard changes?',
      message: 'Your changes to this recipe will be lost.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep editing',
      destructive: true,
    }).then((ok) => {
      if (!ok) return
      setLeaving(true)
      repeat()
    })
  })

  const set = <K extends keyof FormState>(field: K, value: FormState[K]) => setForm((f) => ({ ...f, [field]: value }))

  const updateIngredient = <K extends keyof IngredientRow>(key: number, field: K, value: IngredientRow[K]) =>
    setForm((f) => ({ ...f, ingredients: f.ingredients.map((ing) => (ing.key === key ? { ...ing, [field]: value } : ing)) }))

  const updateStep = (key: number, text: string) =>
    setForm((f) => ({ ...f, steps: f.steps.map((s) => (s.key === key ? { ...s, text } : s)) }))

  const handleImport = async () => {
    const url = importUrl.trim()
    if (!url) return
    if (!/^https?:\/\//i.test(url)) {
      setImportMessage({ tone: 'error', text: 'Paste a full link that starts with https://' })
      return
    }
    setImporting(true)
    setImportMessage(null)
    try {
      const result = await importRecipeFromUrl(url)
      if (result.success && result.recipe) {
        const r = result.recipe
        setForm((f) => ({
          ...f,
          name: r.name || f.name,
          description: r.description || f.description,
          ingredients: r.ingredients?.length
            ? r.ingredients.map((ing) => ({
                key: rowKey(),
                name: ing.name,
                quantity: String(ing.quantity ?? 1),
                unit: parseUnit(ing.unit),
                preparation: ing.preparation ?? '',
                isOptional: Boolean(ing.isOptional),
              }))
            : f.ingredients,
          steps: r.instructions?.length ? r.instructions.map((text) => ({ key: rowKey(), text })) : f.steps,
          prepTime: r.prepTimeMinutes ? String(r.prepTimeMinutes) : f.prepTime,
          cookTime: r.cookTimeMinutes ? String(r.cookTimeMinutes) : f.cookTime,
          servings: r.servings ? String(r.servings) : f.servings,
          cuisine: r.cuisine || f.cuisine,
          imageUrl: r.imageUrl || f.imageUrl,
          sourceUrl: url,
        }))
        setNameError(null)
        setShowImport(false)
        setImportMessage({ tone: 'success', text: 'Recipe imported. Check it, then save.' })
      } else {
        setImportMessage({ tone: 'error', text: result.error || 'Failed to import recipe' })
      }
    } catch {
      setImportMessage({ tone: 'error', text: 'Failed to import recipe' })
    } finally {
      setImporting(false)
    }
  }

  const handleSave = () => {
    if (!form.name.trim()) {
      setNameError('Give the recipe a name')
      return
    }

    const ingredients = form.ingredients
      .filter((ing) => ing.name.trim())
      .map((ing) => {
        const quantity = parseNumber(ing.quantity)
        return {
          name: ing.name.trim(),
          quantity: quantity > 0 ? quantity : 1,
          unit: ing.unit,
          preparation: ing.preparation.trim() || undefined,
          isOptional: ing.isOptional,
        }
      })
    const minutes = (text: string) => (text.trim() && parseInt(text, 10) > 0 ? parseInt(text, 10) : undefined)

    const fields = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      ingredients,
      instructions: form.steps.map((s) => s.text.trim()).filter(Boolean),
      prepTimeMinutes: minutes(form.prepTime),
      cookTimeMinutes: minutes(form.cookTime),
      servings: minutes(form.servings),
      difficulty: form.difficulty || undefined,
      cuisine: form.cuisine.trim() || undefined,
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      dietaryInfo: form.dietary,
      imageUrl: form.imageUrl.trim() || undefined,
      sourceUrl: form.sourceUrl.trim() || undefined,
      notes: form.notes.trim() || undefined,
    }

    if (isEditing && id) {
      // Only the form's fields: favorite and cooked counts stay as they were
      updateRecipe(id, fields)
    } else {
      addRecipe({
        ...fields,
        householdId: DEMO_HOUSEHOLD.id,
        isFavorite: false,
        timesCooked: 0,
        source: fields.sourceUrl ? 'imported' : 'user',
        createdBy: DEMO_USER.id,
      })
    }
    setLeaving(true)
    allowLeave()
    router.back()
  }

  const pickerIngredient = form.ingredients.find((ing) => ing.key === unitPickerFor)

  return (
    <View style={styles.fill}>
      <Stack.Screen options={{ title: isEditing ? 'Edit recipe' : 'New recipe' }} />
      <Screen
        refreshable={false}
        footer={
          <View style={styles.footer}>
            <Button title="Cancel" variant="secondary" onPress={() => router.back()} style={styles.fill} fullWidth />
            <Button title={isEditing ? 'Save changes' : 'Create recipe'} onPress={handleSave} style={styles.fill} fullWidth />
          </View>
        }
      >
        {id && !existing ? <Notice tone="warning" message="This recipe was not found. Saving creates a new one." /> : null}

        {/* Import from URL: needs the cloud, where the import runs */}
        {isCloud ? (
          showImport ? (
            <Card>
              <View style={styles.group}>
                <Text variant="subheading">Import recipe from URL</Text>
                <Text variant="body" tone="secondary">
                  Paste a recipe URL and we&apos;ll extract the details automatically.
                </Text>
                <TextField
                  value={importUrl}
                  onChangeText={setImportUrl}
                  placeholder="https://example.com/recipe"
                  keyboardType="url"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus
                  returnKeyType="go"
                  onSubmitEditing={handleImport}
                  accessibilityLabel="Recipe URL"
                />
                <View style={styles.footer}>
                  <Button title="Cancel" variant="ghost" onPress={() => setShowImport(false)} style={styles.fill} fullWidth />
                  <Button
                    title={importing ? 'Importing...' : 'Import'}
                    onPress={handleImport}
                    loading={importing}
                    disabled={!importUrl.trim()}
                    style={styles.fill}
                    fullWidth
                  />
                </View>
              </View>
            </Card>
          ) : (
            <Button title="Import from URL" icon="link-outline" variant="secondary" onPress={() => setShowImport(true)} fullWidth />
          )
        ) : (
          <Text variant="caption" tone="secondary">
            Sign in to import a recipe from a link.
          </Text>
        )}
        {importMessage ? <Notice tone={importMessage.tone} message={importMessage.text} /> : null}

        <TextField
          label="Recipe name *"
          value={form.name}
          onChangeText={(text) => {
            set('name', text)
            if (text.trim()) setNameError(null)
          }}
          placeholder="e.g. Chicken Stir-Fry"
          error={nameError}
        />
        <TextField
          label="Description"
          value={form.description}
          onChangeText={(text) => set('description', text)}
          placeholder="Brief description..."
          multiline
        />

        <SectionHeader title="Ingredients" />
        {form.ingredients.map((ing, index) => (
          <Card key={ing.key}>
            <View style={styles.group}>
              <RowHeader
                title={`Ingredient ${index + 1}`}
                index={index}
                count={form.ingredients.length}
                onMove={(delta) => set('ingredients', moveItem(form.ingredients, index, delta))}
                onRemove={() => set('ingredients', form.ingredients.filter((i) => i.key !== ing.key))}
              />
              <View style={styles.ingredientLine}>
                <View style={styles.quantity}>
                  <TextField
                    value={ing.quantity}
                    onChangeText={(text) => updateIngredient(ing.key, 'quantity', text)}
                    keyboardType="decimal-pad"
                    accessibilityLabel={`Amount for ingredient ${index + 1}`}
                    style={styles.center}
                  />
                </View>
                <View style={styles.unitClip}>
                  <Button
                    title={formatUnit(ing.unit)}
                    variant="secondary"
                    onPress={() => setUnitPickerFor(ing.key)}
                    accessibilityLabel={`Unit for ingredient ${index + 1}: ${QUANTITY_UNITS[ing.unit]?.label ?? ing.unit}`}
                    fullWidth
                  />
                </View>
                <View style={styles.fill}>
                  <TextField
                    value={ing.name}
                    onChangeText={(text) => updateIngredient(ing.key, 'name', text)}
                    placeholder="Ingredient name"
                    accessibilityLabel={`Name of ingredient ${index + 1}`}
                  />
                </View>
              </View>
              <View style={styles.ingredientLine}>
                <View style={styles.fill}>
                  <TextField
                    value={ing.preparation}
                    onChangeText={(text) => updateIngredient(ing.key, 'preparation', text)}
                    placeholder="Prep (e.g. diced)"
                    accessibilityLabel={`Preparation for ingredient ${index + 1}`}
                  />
                </View>
                <Chip
                  label="Optional"
                  icon={ing.isOptional ? 'checkbox' : 'square-outline'}
                  selected={ing.isOptional}
                  onPress={() => updateIngredient(ing.key, 'isOptional', !ing.isOptional)}
                />
              </View>
            </View>
          </Card>
        ))}
        <Button
          title="Add ingredient"
          icon="add"
          variant="ghost"
          onPress={() => set('ingredients', [...form.ingredients, emptyIngredient()])}
        />

        <SectionHeader title="Instructions" />
        {form.steps.map((step, index) => (
          <Card key={step.key}>
            <View style={styles.group}>
              <RowHeader
                title={`Step ${index + 1}`}
                index={index}
                count={form.steps.length}
                onMove={(delta) => set('steps', moveItem(form.steps, index, delta))}
                onRemove={() => set('steps', form.steps.filter((s) => s.key !== step.key))}
              />
              <TextField
                value={step.text}
                onChangeText={(text) => updateStep(step.key, text)}
                placeholder={`Step ${index + 1}...`}
                accessibilityLabel={`Step ${index + 1}`}
                multiline
              />
            </View>
          </Card>
        ))}
        <Button
          title="Add step"
          icon="add"
          variant="ghost"
          onPress={() => set('steps', [...form.steps, { key: rowKey(), text: '' }])}
        />

        <SectionHeader title="Details" />
        <View style={styles.threeUp}>
          <View style={styles.fill}>
            <TextField label="Prep (min)" value={form.prepTime} onChangeText={(t) => set('prepTime', t)} keyboardType="number-pad" />
          </View>
          <View style={styles.fill}>
            <TextField label="Cook (min)" value={form.cookTime} onChangeText={(t) => set('cookTime', t)} keyboardType="number-pad" />
          </View>
          <View style={styles.fill}>
            <TextField label="Servings" value={form.servings} onChangeText={(t) => set('servings', t)} keyboardType="number-pad" />
          </View>
        </View>

        <ChoiceChips label="Difficulty" options={DIFFICULTY_OPTIONS} value={form.difficulty} onChange={(value) => set('difficulty', value)} />

        <TextField label="Cuisine" value={form.cuisine} onChangeText={(t) => set('cuisine', t)} placeholder="e.g. Italian" />
        <TextField
          label="Tags"
          value={form.tags}
          onChangeText={(t) => set('tags', t)}
          placeholder="dinner, quick, comfort food"
          hint="Comma-separated"
          autoCapitalize="none"
        />

        <View style={styles.group}>
          <Text variant="bodyStrong">Dietary info</Text>
          <View style={styles.chips}>
            {DIETARY_OPTIONS.map((o) => (
              <Chip
                key={o.key}
                label={o.label}
                selected={form.dietary.includes(o.key)}
                onPress={() =>
                  set('dietary', form.dietary.includes(o.key) ? form.dietary.filter((d) => d !== o.key) : [...form.dietary, o.key])
                }
              />
            ))}
          </View>
        </View>

        <TextField
          label="Image URL"
          value={form.imageUrl}
          onChangeText={(t) => set('imageUrl', t)}
          placeholder="https://..."
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TextField
          label="Source URL"
          value={form.sourceUrl}
          onChangeText={(t) => set('sourceUrl', t)}
          placeholder="https://..."
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TextField
          label="Notes"
          value={form.notes}
          onChangeText={(t) => set('notes', t)}
          placeholder="Personal notes about this recipe..."
          multiline
        />
      </Screen>

      <OptionSheet
        visible={unitPickerFor !== null}
        title="Unit"
        options={UNIT_SHEET_OPTIONS}
        value={pickerIngredient?.unit}
        onSelect={(unit) => {
          if (unitPickerFor !== null) updateIngredient(unitPickerFor, 'unit', unit)
        }}
        onClose={() => setUnitPickerFor(null)}
      />
    </View>
  )
}

function RowHeader({
  title,
  index,
  count,
  onMove,
  onRemove,
}: {
  title: string
  index: number
  count: number
  onMove: (delta: number) => void
  onRemove: () => void
}) {
  return (
    <View style={styles.rowHeader}>
      <Text variant="label" tone="secondary" style={styles.fill}>
        {title}
      </Text>
      <IconButton icon="arrow-up" size={20} accessibilityLabel={`Move ${title} up`} onPress={() => onMove(-1)} disabled={index === 0} />
      <IconButton
        icon="arrow-down"
        size={20}
        accessibilityLabel={`Move ${title} down`}
        onPress={() => onMove(1)}
        disabled={index === count - 1}
      />
      <IconButton
        icon="trash-outline"
        size={20}
        color={colors.danger}
        accessibilityLabel={`Remove ${title}`}
        onPress={onRemove}
        disabled={count <= 1}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  footer: { flexDirection: 'row', gap: spacing[3] },
  group: { gap: spacing[2] },
  rowHeader: { flexDirection: 'row', alignItems: 'center', marginVertical: -spacing[2], marginRight: -spacing[3] },
  ingredientLine: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[2] },
  quantity: { width: 64 },
  unitClip: { width: 72, borderRadius: radii.lg },
  center: { textAlign: 'center' },
  threeUp: { flexDirection: 'row', gap: spacing[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
})
