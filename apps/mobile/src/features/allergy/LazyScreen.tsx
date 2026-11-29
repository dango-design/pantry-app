// Shows a lazily loaded allergy screen with a spinner while its code loads. The allergy screens import
// the verdict engine and the allergen dictionary, so the route files load them only when first opened,
// like the web app's lazy routes. This keeps app start fast.

import { Suspense, type ComponentType, type LazyExoticComponent } from 'react'
import { LoadingView } from '@/ui'

export function LazyScreen({ screen: ScreenComponent }: { screen: LazyExoticComponent<ComponentType> }) {
  return (
    <Suspense fallback={<LoadingView />}>
      <ScreenComponent />
    </Suspense>
  )
}
