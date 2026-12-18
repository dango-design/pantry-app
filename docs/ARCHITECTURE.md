# Architecture

pantry-app is an npm workspaces monorepo. Apps live in `apps/`, shared code lives in `packages/`.
The root `package.json` lists both folders as workspaces, so one `npm install` at the root sets up
everything and links the packages into `node_modules`.

## Layout

```
apps/
  web/              @pantry/web: the Vite + React web app
  mobile/           @pantry/mobile: the Expo phone app (Expo Go, expo-router)
packages/
  core/             @pantry/core: domain types and pure logic
  tokens/           @pantry/tokens: design tokens
  verdict-engine/   @allergy/verdict-engine: allergen verdicts
  food-data/        @allergy/food-data: parsers and fetchers for food databases
  data/             @pantry/data: stores, sign-in, sync with Supabase, shared Supabase calls
supabase/           database migrations and Edge Functions
scripts/            repo scripts (sync-shared, gen-dictionary, db-apply)
docs/               plans, decisions and this file
fixtures/           saved API responses and label photos used by tests
```

## What goes where

**apps/web.** Everything that runs only in the browser: React components, pages, hooks, view-only
zustand stores, Tailwind, MUI, Storybook stories, and browser APIs such as `localStorage` and the
barcode detector. The data stores and the Supabase client are in `@pantry/data`. The `@/` import alias points at `apps/web/src` and works
only inside the web app.

**packages/core.** Types and logic both apps need: food items, stock, staples, meal plans, recipe
matching, quick add, the food table, and the allergy helpers that wrap the verdict engine. It has
no React, no DOM, no React Native and no Supabase client. It may depend on `date-fns`, the
`@allergy/*` packages and `@pantry/tokens`, and nothing else. Its tsconfig has no DOM or Node types, so code that uses
`window`, `document` or `localStorage` does not compile there. ESLint also blocks imports of React,
React Native, Supabase and zustand in this package.

Import from a subpath, for example `@pantry/core/stock` or `@pantry/core/allergy/display`. The bare
`@pantry/core` gives the domain types plus the small common helpers (constants, dates, units,
freshness). The full list is the `exports` field in `packages/core/package.json`. The heavy allergy
modules (`allergy/dictionary`, `allergy/verdict`) have their own subpaths so the web app can keep
loading them lazily.

**packages/tokens.** Colors, radii, spacing, font sizes and font weights as plain objects with no
imports. The web app's `tailwind.config.js` reads its colors and font from here, so change colors
here. Radii, spacing and font sizes copy the Tailwind defaults the web app uses most, so the phone
app can match the web look.

**Colors: one source.** Every color value lives in `@pantry/tokens`. Nothing else writes a hex value
for a color tokens already has.
- `@pantry/core` may import `@pantry/tokens` (it is plain data with no imports of its own). Core's
  constants that carry a color (`CATEGORIES`, `CATEGORY_TONES`, `STORAGE_LOCATIONS`,
  `CATEGORY_GROUPS`, `ROLE_COLORS`, `FRESHNESS_COLORS`, `PROFILE_COLORS`) take their values from
  tokens. They stay in core because they pair a color with a label, an icon or a rule both apps
  use.
- The phone app reads colors through `apps/mobile/src/ui/theme.ts` (`colors` from `@/ui`), or from
  `@pantry/tokens` for a group the theme does not repeat (the allergy `verdict` and `allergy`
  colors).
- The web app reads them through Tailwind classes (`bg-category-produce`) or core's constants.
- A new color goes into tokens first, with a comment saying where it is used. A phone-only shade
  that copies a Tailwind class the web app uses may stay in `theme.ts` or a feature's style file,
  with the Tailwind name next to it.

**packages/verdict-engine and packages/food-data.** The allergy engine and food database code.
`npm run sync:shared` copies them into `supabase/functions/_shared/` for the Edge Functions. Edit
them only in `packages/`.

Each package points `main` and `exports` at its `.ts` source. There is no build step: Vite, Vitest
and Metro compile the source directly.

## Dependency rules

- Apps import from packages. Packages never import from apps.
- `@pantry/core` has no React, DOM, React Native or Supabase code. Of the other packages it may
  import only `@allergy/*` and `@pantry/tokens`.
- `@pantry/data` has no DOM, React Native or Node code. ESLint blocks `window`, `document`,
  `localStorage`, `navigator`, `crypto`, `process`, `import.meta.env`, `node:*`, `react-dom` and
  `react-native` there; its tsconfig has no DOM types (`src/platform.d.ts` declares the timers,
  `console` and `fetch` that every platform has).
- A shared package that imports React must list `react` as a peerDependency, not a dependency.
- The whole repo uses one React version, pinned by `overrides` in the root `package.json`.
  It is 19.3.0 because Expo SDK 58 needs exactly that version.

## Running things

Run every command from the repo root.

| Command | What it does |
|---------|--------------|
| `npm install` | Installs all workspaces |
| `npm run dev` | Starts the web app's Vite dev server |
| `npm run build` | Type-checks the web app and builds it into `apps/web/dist` |
| `npm run storybook` | Starts Storybook for the web app |
| `npm run build-storybook` | Builds Storybook into `apps/web/storybook-static` |
| `npm test` | Runs every Vitest test: packages, the web app's store tests, and any tests in `supabase/tests` |
| `npm run lint` | Lints the whole repo with the root `eslint.config.js` |
| `npm run typecheck:packages` | Type-checks each package on its own |
| `npm run check:shared` | Fails if `supabase/functions/_shared` is out of date |
| `npm run mobile` | Starts Expo for the phone app (scan the QR code with Expo Go) |
| `npm run typecheck:mobile` | Type-checks the phone app |
| `npm run test:mobile` | Phone app component tests (Jest). Its logic tests run with `npm test`. |

The web app reads `.env.local` from the repo root (`envDir` in `apps/web/vite.config.ts`).

Vercel builds from the repo root with `vercel.json`: it runs `npm run build -w @pantry/web` and
serves `apps/web/dist`.

## Data layer (packages/data)

`@pantry/data` holds everything both apps need to read and write pantry data: the zustand stores,
sign-in, sync with Supabase, and the Supabase calls for households and the AI functions. It has no
DOM and no React Native code. Storage, uuid generation and redirect URLs are passed in. It depends
on `@pantry/core`, the `@allergy/*` packages, `zustand` and `@supabase/supabase-js`; `react` is a
peer dependency.

### Setup

Call `configurePantryData` once, before the first render. The web app does this in
`apps/web/src/data.ts`.

```ts
configurePantryData({
  supabaseUrl,                 // empty or missing: demo mode only
  supabaseKey,                 // the publishable key (sb_publishable_...)
  storage,                     // key/value storage, sync or async: localStorage wrapper, AsyncStorage
  authStorage,                 // where Supabase keeps the session; defaults to storage
  newId: () => uuid,           // uuid v4: crypto.randomUUID on web, expo-crypto on mobile
  emailRedirectTo,             // sign-up confirmation link target, e.g. `${origin}/`
  passwordResetRedirectTo,     // password reset link target, e.g. `${origin}/reset-password`
  detectSessionInUrl,          // true on web, false (default) on mobile
  useProcessLock,              // true on React Native (it has no navigator.locks)
  offContactEmail,             // contact sent to Open Food Facts with barcode lookups
})
```

With a synchronous storage the stores load before `configurePantryData` returns. With an async
storage, wait for `whenPantryDataReady()` (the auth provider already does).

### What it exports

- **Setup:** `configurePantryData`, `isCloudConfigured`, `getSupabase`, `getSupabaseOrNull`,
  `newId`, `isUuid`.
- **Stores (React hooks):** `usePantryStore` (inventory, shopping list, recipes, meal plan,
  staples, household size, and every action the screens use), `useAllergyStore`,
  `useRecordsForGtin`, `useSelectedProfiles`, `useDataMode`. Plain functions: `recordsForGtin`,
  `snapshotStock`, `emptyProduct`, `discardProduct`, `markProductTouched`, `restoreStaple`,
  `getDataMode`, and the demo constants `DEMO_USER` and `DEMO_HOUSEHOLD`.
- **Auth:** `PantryAuthProvider` and the hook `useAuth()` (user, session, loading, setupError,
  isDemoMode, householdId, signUp, signIn, signInDemo, signOut, resetPassword, retrySetup,
  refreshHousehold).
- **Sync:** the hook `useSyncStatus()` (`status`, `pending`, `lastError`, `missingTables`,
  `lastHydratedAt`), `getSyncStatus`, `syncNow`, `setAppActive`, `enterDemoMode`, `enterCloudMode`.
- **Household:** `getCurrentHousehold`, `getHouseholdMembers`, `updateHousehold`,
  `regenerateInviteCode`, `joinHouseholdByInvite`, `leaveHousehold`, `removeHouseholdMember`,
  `updateMemberRole`, `subscribeToHouseholdMembers`.
- **AI Edge Functions:** `processGroceryImage`, `processReceipt` (base64 strings),
  `processGroceryImageUrl`, `processReceiptUrl`, `lookupBarcode`, `importRecipeFromUrl`,
  `suggestRecipes`.
- **Import of old local data:** the hook `useLocalImport()`, `importLocalData`,
  `dismissLocalImport`.
- **Barcode lookup:** `lookupProduct` and `offUserAgent` from `@pantry/data/allergyLookup`, a
  separate entry point so the web app can load it lazily.

### Two modes

- **demo:** no account. The stores are saved on the device under the keys the web app always used
  (`pantry-demo-store`, `pantry-allergy-store`). Nothing talks to Supabase.
- **cloud:** signed in. The stores hold the household's data from Supabase, and every change goes
  back to it. A copy is saved on the device per user (`pantry-cloud:<userId>`,
  `pantry-allergy-cloud:<userId>`), so the app opens with the data at once and works offline.

The auth provider switches modes: after sign-in it calls `pantry.ensure_user_setup()` (which
returns the household id) and then `enterCloudMode`; after sign-out it calls `enterDemoMode`. Demo
data and cloud data are saved under different keys and never mixed. If the setup call fails
because the device is offline, the provider opens the household this device used last.

### How sync works

1. **Hydrate.** When the household is known, the engine loads every synced table for it (the
   default shopping list's items for `shopping_list_items`) and replaces the store's collections.
   A row with a change still waiting in the outbox keeps its local version. Hydrate runs again
   when a realtime connection comes back and when the app calls `syncNow()` (web: on `online` and
   when the tab becomes visible; mobile: from `setAppActive(true)`).
2. **Write-through by diffing.** The store's actions are plain local changes. The engine
   subscribes to the stores. After each change it compares the collections by id and by object
   (actions always make a new object for a changed row). A new row is queued as an insert, a
   changed row as an update, a missing row as a delete.
3. **Outbox.** The queue is saved to storage (`pantry-outbox:<userId>:<householdId>`) and sent in
   order. A row has at most one entry: later changes replace its contents but keep its place, so
   a recipe is still written before the plan entry that uses it. A network or server failure
   stops the flush and retries with backoff (1 s doubling to 60 s). A row Supabase refuses stays
   queued, is reported in `lastError`, and is tried again every 5 minutes or with the next change.
4. **Realtime.** One channel per table, subscribed to inserts and updates filtered by
   `household_id` (or `shopping_list_id`), and to deletes without a filter. Supabase Realtime
   cannot filter deletes or check row-level security on them, so a delete event carries only the
   row id; the engine removes that id if it has it. Incoming changes are applied with a "remote"
   flag, so the diff does not send them back.
5. **Conflicts: last write wins, per row.** Whichever device's write reaches Supabase last sets
   the row. A remote change to a row that has a local change waiting is ignored, because the local
   change will overwrite it. An update that finds the row deleted on the server writes it again.

The engine writes new rows with `insert` and changed rows with `update`, never `upsert`. Postgres
checks the INSERT policy on an upsert even when the row exists, and the `food_items` INSERT policy
only lets a person insert rows they added, so one member could not upsert another member's item.
`supabase/tests/rls.test.ts` shows this.

### What stays on the device

- The allergy store's `selectedProfileIds` (who this device checks for) and `products` (the
  barcode lookup cache).
- The web app's `pantryViewStore` (list density and other view choices).
- `householdSize` is read from `households.size` on hydrate. Only the owner can change that
  column, so the Household page writes it itself; for other members the value is local.

### Missing tables

The app may be released before a new table's migration is applied. Requests to that table then
fail with PGRST205. The engine keeps its rows on the device and in the outbox, skips its realtime
channel, reports it in `useSyncStatus().missingTables` and in one console warning, and keeps
syncing the other tables. A new column listed in `optionalColumns` works the same way: rows are
written without it and the local value is kept.

### Adding a synced table

1. Write a migration: `household_id` foreign key, uuid primary key, `created_at` and `updated_at`
   with the `update_updated_at_column` trigger, an index on `household_id`, row-level security
   with `pantry_private.is_household_member(household_id)` for each command, explicit grants, and
   the table in the `supabase_realtime` publication. Add RLS tests in `supabase/tests/rls.test.ts`.
2. Add the table to the `Database` type in `packages/core/src/database.ts`.
3. Add the domain type to `@pantry/core` and a collection plus actions to a store. Every action
   must replace changed rows with new objects and give new rows `newId()`.
4. Write `xToRow` and `xFromRow` in `packages/data/src/sync/mappers.ts`, with a round-trip test.
5. Add an entry to `TABLES` in `packages/data/src/sync/tables.ts`, after any table it references.
   Add a row of the new kind to `addOneOfEach` in `supabase/tests/sync.test.ts`, with every
   optional field set, so the test checks it against the real database.
6. Apply the migration to the hosted project (see `supabase/README.md`). Until then the table's
   rows stay on each device, as described in "Missing tables".

### Known limits

- Last write wins per row, not per field. Two people editing the same item at once: one edit is
  lost.
- Staples can be put on the shopping list automatically by two devices at once, which gives two
  list rows for one staple.
- Each client receives delete events (the id only) for these tables from every household.
- The local copy of a signed-in user's data stays on the device after sign-out, so it can open
  offline next time. Changes not yet sent stay in the outbox and go out on the next sign-in.
- Hydrate loads every row of the household each time (1,000 per request). Fine for a household's
  pantry; a large history would want incremental loading by `updated_at`.
- Joining or leaving a household starts the new household empty on the device. Changes still
  queued for the old household stay in its outbox and are not sent.

## Mobile app (apps/mobile)

`apps/mobile/README.md` has the details: env, folder owners, routes and the UI kit.

**Stack.** Expo SDK 58 (React Native 0.88, React 19.3) with expo-router for navigation. It runs in
Expo Go, so it uses only modules that ship inside Expo Go and has no `ios/` or `android/` folder.
Styling is plain `StyleSheet` with values from `@pantry/tokens`, through the small UI kit in
`apps/mobile/src/ui`. Icons are Ionicons from `@expo/vector-icons`. Pieces more than one tab uses
(snackbar, menus, select and date fields, keyboard handling) live in the UI kit, not in a
feature folder.

**Keyboard.** Android draws the app edge-to-edge (always on in Expo SDK 58), so the window does
not shrink when the keyboard opens. The UI kit's `Screen` and `BottomSheet` add the covered height
as bottom padding on both platforms, measured from where the view sits on screen. Screens need no
keyboard code. Known gap: React Native sends no keyboard events inside a `Modal` on Android, so a
text field in a bottom sheet may still be covered there; this is not tested on a device yet.

**Screens.** `app/(auth)` holds sign in, sign up and forgot password (with "Try the demo").
`app/(tabs)` holds four tabs, Pantry, Plan, Shopping and Check (allergy check), each with its own
Stack for detail screens. Settings (`app/settings`) opens from the gear in each tab's header. The
root layout uses `Stack.Protected`: signed out, only the auth screens exist; signed in or in demo
mode, the tabs and Settings exist.

**Data.** `apps/mobile/src/data.ts` runs before anything renders. It loads
`react-native-url-polyfill`, then calls `configurePantryData` with AsyncStorage (stores, outbox
and session), `expo-crypto`'s `randomUUID`, `detectSessionInUrl: false` and
`useProcessLock: true`. An AppState listener calls `setAppActive()`, which pauses token refresh in
the background and syncs on return; NetInfo calls `syncNow()` when the network comes back. Screens
read and write data only through `@pantry/data`; ESLint blocks `@supabase/*` imports in the app.

**Env.** `apps/mobile/app.config.ts` reads `EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and falls back to `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` in the repo-root `.env.local`. It passes them to the app through
`extra`. With neither, the app runs in demo mode only. `EXPO_PUBLIC_WEB_URL` (optional) is where
sign-up and password reset emails send people; without it Supabase uses the project's default
Site URL.

**Metro.** No `metro.config.js`: Expo's default config finds the workspace packages, their `.ts`
sources and the verdict engine's JSON dictionary. CI proves this with
`npx expo export --platform android`.

**Run it on an Android phone.**

1. Install Expo Go (SDK 58) from the Play Store.
2. From the repo root: `npm install`, then `npm run mobile`.
3. Scan the QR code with Expo Go. The phone and the Mac must be on the same Wi-Fi. If the network
   blocks that, use `npm run mobile -- --tunnel`.

A standalone APK, installed without Expo Go, needs an EAS build later.
