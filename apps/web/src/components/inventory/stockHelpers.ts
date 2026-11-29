// The pantry screens' product-level helpers. The ones that change the store
// live in @pantry/data, so the phone app can use them too; the pure display
// helpers live in @pantry/core. Re-exported here so existing imports keep working.
export { describeDailyUse, shownCount } from '@pantry/core/stockDisplay'
export { snapshotStock, emptyProduct, discardProduct, markProductTouched, restoreStaple } from '@pantry/data'
