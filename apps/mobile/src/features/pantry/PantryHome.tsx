// The Pantry tab's first screen, ported from the web app's InventoryPage: search and
// food-type chips, the four summary tiles with the selected tile's list, "Haven't
// touched in a while", and every product grouped by place or food type. Searching or
// filtering shows one flat list instead.

import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { usePantryStore } from '@pantry/data'
import { getDaysUntilExpiration } from '@pantry/core/freshness'
import { groupByProduct, type StockInfo } from '@pantry/core/stock'
import {
  CATEGORY_GROUPS,
  buildGroups,
  countByCategory,
  getGroupStatus,
  getUseSoon,
  groupStateKey,
  type Grouping,
  type PantryGroup,
  type SpecialGroup,
} from '@pantry/core/pantryOverview'
import {
  countCookableRecipes,
  describeLimit,
  estimateDinners,
  getFlavorStatus,
  getStaplesSummary,
  isFlavor,
  ROLE_COLORS,
  selectForgotten,
} from '@pantry/core/pantryInsights'
import type { FoodCategory, StorageLocation } from '@pantry/core'
import {
  Badge,
  Card,
  Chip,
  EmptyState,
  FAB,
  IconButton,
  Screen,
  SearchField,
  Snackbar,
  Text,
  colors,
  screenPadding,
  spacing,
  useSyncRefresh,
} from '@/ui'
import { DinnersPanel } from './DinnersPanel'
import { FilterSheet, type ExpirationFilter, type SortOption } from './FilterSheet'
import { ForgottenCard } from './ForgottenCard'
import { GroupChips, GroupSection } from './GroupSection'
import { ProductActionsSheet } from './ProductActionsSheet'
import { ProductList, ProductRow } from './ProductRow'
import { RunningLowList } from './RunningLowList'
import { StaplesBoard } from './StaplesBoard'
import { adjustOne, markUsedUp, showMessage, stillHave, threwOut } from './stockActions'
import { SummaryTile, SummaryTileGrid, TilePanel, type SummaryTileProps } from './SummaryTile'
import { TonightBanner } from '@/features/plan'
import { useAddToList } from './useAddToList'
import { usePantryView } from './usePantryView'
import { useRunningLowRows } from './useRunningLowRows'

// Food-type chips, as on the web app: the food-type groups, without the ones that have no chip
const NO_CHIP = new Set<FoodCategory>(['seafood', 'prepared', 'other'])
const CATEGORY_CHIPS = CATEGORY_GROUPS.filter((group) => !NO_CHIP.has(group.key))

const GROUPING_OPTIONS: { key: Grouping; label: string }[] = [
  { key: 'place', label: 'Place' },
  { key: 'category', label: 'Food type' },
]

// Oils, spices and sauces last for months and rarely need a decision, so they fold
// into one group of name chips, closed by default
const FLAVOR_GROUP_KEY = 'flavor'
const SPECIAL_GROUPS: SpecialGroup[] = [
  { key: FLAVOR_GROUP_KEY, label: 'Oils, spices & sauces', color: ROLE_COLORS.flavor, display: 'chips', match: isFlavor },
]

// Space for the FAB under the last row, and for the message above the FAB
const FAB_SPACE = 96
// Distance from the default snackbar position (16 from the bottom) to just above the FAB
const SNACKBAR_ABOVE_FAB = 68

type TileKey = 'soon' | 'low' | 'staples' | 'dinners'

interface TileDefinition {
  key: TileKey
  tile: Omit<SummaryTileProps, 'selected' | 'onPress'>
  hint?: string
  panel: ReactNode
  /** Products the panel lists, so the groups below don't repeat them */
  shownKeys: Set<string>
}

// `items[0]` is a product's soonest-expiring row, so sorting goes by that one
function sortProducts(list: StockInfo[], sortBy: SortOption): StockInfo[] {
  return [...list].sort((a, b) => {
    const rowA = a.items[0]
    const rowB = b.items[0]
    switch (sortBy) {
      case 'expiration':
        return getDaysUntilExpiration(rowA.expirationDate) - getDaysUntilExpiration(rowB.expirationDate)
      case 'category':
        return rowA.category.localeCompare(rowB.category)
      case 'location':
        return rowA.storageLocation.localeCompare(rowB.storageLocation)
      case 'name':
        return a.name.localeCompare(b.name)
      default:
        return 0
    }
  })
}

function matchesExpiry(stock: StockInfo, filter: ExpirationFilter): boolean {
  const days = getDaysUntilExpiration(stock.items[0].expirationDate)
  switch (filter) {
    case 'expired':
      return days < 0
    case 'today':
      return days === 0
    case 'week':
      return days >= 0 && days <= 7
    case 'month':
      return days >= 0 && days <= 30
    default:
      return true
  }
}

export function PantryHome() {
  const inventory = usePantryStore((state) => state.inventory)
  const staples = usePantryStore((state) => state.staples)
  const recipes = usePantryStore((state) => state.recipes)
  const householdSize = usePantryStore((state) => state.householdSize)
  const lowRows = useRunningLowRows()
  const { grouping, openGroups, setGrouping, setGroupOpen } = usePantryView()

  const { refreshing, onRefresh } = useSyncRefresh()

  const [search, setSearch] = useState('')
  const [categories, setCategories] = useState<Set<FoodCategory>>(new Set())
  const [locations, setLocations] = useState<Set<StorageLocation>>(new Set())
  const [expiration, setExpiration] = useState<ExpirationFilter>('all')
  const [sortBy, setSortBy] = useState<SortOption>('expiration')
  const [filterOpen, setFilterOpen] = useState(false)
  const [selectedTile, setSelectedTile] = useState<TileKey | null>('soon')
  const [actionStock, setActionStock] = useState<StockInfo | null>(null)

  const { requestAdd, sheet: addToListSheet } = useAddToList(({ message: text, undo }) => showMessage(text, undo))

  // One entry per product with something in the pantry. A staple that is out shows
  // in "Running low" only, including one whose estimate reached zero while its rows
  // still hold the last count.
  const allStocks = useMemo(() => groupByProduct(inventory, staples), [inventory, staples])
  const products = useMemo(
    () => allStocks.filter((stock) => stock.items.length > 0 && !(stock.staple && stock.status === 'out')),
    [allStocks]
  )

  const filterCount = categories.size + locations.size + (expiration === 'all' ? 0 : 1)
  const isBrowsing = search.trim() === '' && filterCount === 0

  const filteredProducts = useMemo(() => {
    if (isBrowsing) return []
    let list = products
    const query = search.trim().toLowerCase()
    if (query) {
      list = list.filter((stock) => stock.name.toLowerCase().includes(query) || stock.items.some((item) => item.name.toLowerCase().includes(query)))
    }
    if (categories.size > 0) list = list.filter((stock) => categories.has(stock.items[0].category))
    if (locations.size > 0) list = list.filter((stock) => stock.items.some((item) => locations.has(item.storageLocation)))
    if (expiration !== 'all') list = list.filter((stock) => matchesExpiry(stock, expiration))
    return sortProducts(list, sortBy)
  }, [isBrowsing, products, search, categories, locations, expiration, sortBy])

  const categoryCounts = useMemo(() => countByCategory(products), [products])
  const useSoon = useMemo(() => getUseSoon(products), [products])
  const groups = useMemo(() => buildGroups(sortProducts(products, sortBy), grouping, SPECIAL_GROUPS), [products, sortBy, grouping])
  const staplesSummary = useMemo(() => getStaplesSummary(allStocks), [allStocks])
  const dinners = useMemo(() => estimateDinners(products, householdSize), [products, householdSize])
  const cookable = useMemo(() => countCookableRecipes(recipes, inventory), [recipes, inventory])
  const forgotten = useMemo(() => selectForgotten(products), [products])

  const openItem = useCallback((stock: StockInfo) => {
    const row = stock.items[0]
    if (row) router.push(`/pantry/item/${row.id}`)
  }, [])
  const openActions = useCallback((stock: StockInfo) => setActionStock(stock), [])

  const toggleCategory = (key: FoodCategory) => {
    setCategories((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const resetFilters = () => {
    setCategories(new Set())
    setLocations(new Set())
    setExpiration('all')
  }

  const lowOnList = lowRows.filter((row) => row.onList).length
  const tiles: TileDefinition[] = [
    {
      key: 'soon',
      tile: {
        label: 'Use soon',
        value: useSoon.products.length,
        status:
          useSoon.products.length === 0
            ? { text: 'Nothing to use up', tone: 'green' }
            : useSoon.expired > 0
              ? { text: `${useSoon.expired} already expired`, tone: 'red' }
              : { text: 'None expired yet', tone: 'muted' },
      },
      hint: 'soonest first',
      panel:
        useSoon.products.length === 0 ? (
          <Text tone="secondary" style={styles.panelEmpty}>
            Nothing expires in the next week.
          </Text>
        ) : (
          <ProductList products={useSoon.products} onOpen={openItem} onActions={openActions} />
        ),
      shownKeys: new Set(useSoon.products.map((stock) => stock.key)),
    },
    {
      key: 'low',
      tile: {
        label: 'Running low',
        value: lowRows.length,
        status: lowRows.length === 0 ? { text: 'Nothing running low', tone: 'green' } : { text: `${lowOnList} on your list`, tone: 'muted' },
      },
      hint: 'out first',
      panel: <RunningLowList rows={lowRows} onNotify={showMessage} />,
      shownKeys: new Set(lowRows.map((row) => row.key)),
    },
    {
      key: 'staples',
      tile: {
        label: 'Staples',
        value: staplesSummary.stocked,
        valueSuffix: staplesSummary.total > 0 ? `/${staplesSummary.total}` : undefined,
        ...(staplesSummary.total === 0
          ? { status: { text: 'None set up yet', tone: 'muted' as const } }
          : staplesSummary.stocked === staplesSummary.total
            ? { status: { text: 'All stocked', tone: 'green' as const } }
            : {
                bar: [
                  { amount: staplesSummary.stocked, tone: 'green' as const },
                  { amount: staplesSummary.low, tone: 'orange' as const },
                  { amount: staplesSummary.out, tone: 'red' as const },
                ],
              }),
      },
      hint: 'days until each runs out',
      panel: <StaplesBoard summary={staplesSummary} />,
      // The gauges are not item rows, so the groups below still list every product
      shownKeys: new Set(),
    },
    {
      key: 'dinners',
      tile: {
        label: 'Dinners on hand',
        value: `~${dinners.dinners}`,
        status: {
          text: dinners.totalProducts === 0 ? 'Nothing to count yet' : describeLimit(dinners.limitedBy),
          tone: dinners.dinners === 0 && dinners.totalProducts > 0 ? 'orange' : 'muted',
        },
      },
      hint: `for ${dinners.householdSize} ${dinners.householdSize === 1 ? 'person' : 'people'}`,
      panel: <DinnersPanel estimate={dinners} recipes={cookable} />,
      shownKeys: new Set(),
    },
  ]
  const activeTile = tiles.find((tile) => tile.key === selectedTile)
  const shownAbove = activeTile?.shownKeys ?? new Set<string>()

  const renderGroup = ({ item: group }: { item: PantryGroup }) => {
    const open = openGroups.includes(groupStateKey(grouping, group.key))
    const rest = group.products.filter((stock) => !shownAbove.has(stock.key))
    const hidden = group.products.length - rest.length
    const isFlavorGroup = group.key === FLAVOR_GROUP_KEY
    return (
      <GroupSection
        label={group.label}
        color={group.color}
        count={group.products.length}
        status={isFlavorGroup ? getFlavorStatus(group.products) : getGroupStatus(group.products)}
        open={open}
        onToggle={() => setGroupOpen(grouping, group.key, !open)}
        shownAbove={activeTile ? { count: hidden, tileLabel: activeTile.tile.label } : undefined}
      >
        {rest.length > 0 ? (
          group.display === 'chips' ? (
            <GroupChips
              products={rest}
              lowKeys={new Set(rest.filter((stock) => stock.staple && stock.status !== 'ok').map((stock) => stock.key))}
              onOpen={openItem}
            />
          ) : (
            <ProductList products={rest} showLocation={grouping !== 'place'} onOpen={openItem} onActions={openActions} />
          )
        ) : null}
      </GroupSection>
    )
  }

  const renderResult = ({ item: stock, index }: { item: StockInfo; index: number }) => (
    <View style={[styles.resultCell, index === 0 && styles.resultFirst, index === filteredProducts.length - 1 && styles.resultLast]}>
      <ProductRow stock={stock} divider={index > 0} onOpen={openItem} onActions={openActions} />
    </View>
  )

  const browseHeader = (
    <View style={styles.header}>
      <TonightBanner />
      <SummaryTileGrid>
        {tiles.map((tile) => (
          <SummaryTile
            key={tile.key}
            {...tile.tile}
            selected={selectedTile === tile.key}
            onPress={() => setSelectedTile(selectedTile === tile.key ? null : tile.key)}
          />
        ))}
      </SummaryTileGrid>
      {activeTile ? (
        <TilePanel title={activeTile.tile.label} hint={activeTile.hint}>
          {activeTile.panel}
        </TilePanel>
      ) : null}
      <ForgottenCard
        products={forgotten}
        onStillHave={(stock) => stillHave(stock.name, showMessage)}
        onUsedUp={(stock) => markUsedUp(stock.name, showMessage)}
        onThrewOut={(stock) => threwOut(stock.name, showMessage)}
      />
      {products.length > 0 ? (
        <View style={styles.everything}>
          <Text variant="label" tone="secondary" style={styles.everythingTitle} accessibilityRole="header">
            {activeTile ? 'Everything else' : 'Everything'}
          </Text>
          {GROUPING_OPTIONS.map((option) => (
            <Chip key={option.key} label={option.label} selected={grouping === option.key} onPress={() => setGrouping(option.key)} />
          ))}
        </View>
      ) : null}
    </View>
  )

  const refreshControl = (
    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />
  )

  return (
    <Screen scroll={false} padded={false}>
      <View style={styles.top}>
        <View style={styles.searchRow}>
          <SearchField
            value={search}
            onChangeText={setSearch}
            placeholder={products.length > 0 ? `Search ${products.length} items` : 'Search pantry'}
            style={styles.search}
          />
          <View>
            <IconButton icon="options-outline" accessibilityLabel={filterCount > 0 ? `Filter and sort, ${filterCount} on` : 'Filter and sort'} onPress={() => setFilterOpen(true)} />
            {filterCount > 0 ? (
              <View style={styles.filterBadge} pointerEvents="none">
                <Badge label={String(filterCount)} tone="primary" />
              </View>
            ) : null}
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
          <Chip label={`All ${products.length}`} selected={categories.size === 0} onPress={() => setCategories(new Set())} />
          {CATEGORY_CHIPS.map((chip) => (
            <Chip
              key={chip.key}
              label={`${chip.label} ${categoryCounts.get(chip.key) ?? 0}`}
              dotColor={chip.color}
              selected={categories.has(chip.key)}
              onPress={() => toggleCategory(chip.key)}
            />
          ))}
        </ScrollView>
      </View>

      {isBrowsing ? (
        <FlatList
          data={groups}
          keyExtractor={(group) => group.key}
          renderItem={renderGroup}
          ListHeaderComponent={browseHeader}
          ListEmptyComponent={
            <Card>
              <EmptyState
                icon="file-tray-stacked-outline"
                title="Your pantry is empty"
                message="Add items to get started"
                action={{ label: 'Add an item', onPress: () => router.push('/pantry/add') }}
              />
            </Card>
          }
          ItemSeparatorComponent={GroupGap}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
        />
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(stock) => stock.key}
          renderItem={renderResult}
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title="No items found"
              message={search.trim() ? 'Try a different search' : 'Try fewer filters'}
              action={filterCount > 0 ? { label: 'Clear filters', onPress: resetFilters } : undefined}
            />
          }
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={refreshControl}
        />
      )}

      <FAB onPress={() => router.push('/pantry/add')} accessibilityLabel="Add an item" />
      <Snackbar bottomOffset={SNACKBAR_ABOVE_FAB} />

      <ProductActionsSheet
        stock={actionStock}
        onClose={() => setActionStock(null)}
        onAdjust={(stock, delta) => adjustOne(stock.name, delta, showMessage)}
        onAddToList={(stock) => requestAdd(stock.items[0])}
        onUsedUp={(stock) => markUsedUp(stock.name, showMessage)}
        onOpen={openItem}
      />
      <FilterSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        locations={locations}
        onLocationsChange={setLocations}
        expiration={expiration}
        onExpirationChange={setExpiration}
        sortBy={sortBy}
        onSortChange={setSortBy}
        onReset={resetFilters}
      />
      {addToListSheet}
    </Screen>
  )
}

function GroupGap() {
  return <View style={styles.gap} />
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: screenPadding, paddingTop: spacing[3], gap: spacing[2], backgroundColor: colors.background },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  search: { flex: 1 },
  filterBadge: { position: 'absolute', top: 2, right: 2 },
  chips: { gap: spacing[2], paddingVertical: spacing[1], paddingRight: screenPadding },
  list: { padding: screenPadding, paddingBottom: FAB_SPACE },
  header: { gap: spacing[3], paddingBottom: spacing[2] },
  panelEmpty: { paddingHorizontal: spacing[4], paddingVertical: spacing[4] },
  everything: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], paddingTop: spacing[1] },
  everythingTitle: { flex: 1 },
  gap: { height: spacing[2] },
  resultCell: {
    backgroundColor: colors.surface,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  resultFirst: { borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: 12, borderTopRightRadius: 12, overflow: 'hidden' },
  resultLast: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomLeftRadius: 12, borderBottomRightRadius: 12, overflow: 'hidden' },
})
